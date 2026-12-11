"use strict";
/* Rough It Out – offline scanner for PRINTED sums (digits and + − × ÷ = ( ) . , / %). Runs entirely on the device: no internet, no AI.
   Pipeline: grey → adaptive black/white → straighten → find ink blobs → group them into symbols and text lines → small neural network reads each symbol.
   Limits: one printed line at a time, upright-ish text (±8° is straightened), no handwriting, no fractions or exponents written above/below the line. */
const RIOScan = (() => {
  let M = null;
  const dq = o => { const u8 = Uint8Array.from(atob(o.d), c => c.charCodeAt(0)), i16 = new Int16Array(u8.buffer), f = new Float32Array(i16.length); for (let i = 0; i < i16.length; i++) f[i] = i16[i] * o.s; return f; };
  function setModel(m) { M = { classes: m.classes, side: m.side, nfeat: m.nfeat, W1: dq(m.W1), b1: dq(m.b1), W2: dq(m.W2), b2: dq(m.b2), H: m.b1.shape[0] }; }
  function ready() {
    if (M) return Promise.resolve(true);
    if (typeof window !== "undefined" && window.RIO_SCAN_MODEL) { setModel(window.RIO_SCAN_MODEL); return Promise.resolve(true); }
    return new Promise(ok => { const s = document.createElement("script"); s.src = "scan-model.js"; s.onload = () => { try { setModel(window.RIO_SCAN_MODEL); ok(true); } catch (e) { ok(false); } }; s.onerror = () => ok(false); document.head.append(s); });
  }
  const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  function areaWeights(nIn, nOut) { const W = new Float64Array(nOut * nIn), step = nIn / nOut; for (let o = 0; o < nOut; o++) { const a = o * step, b = (o + 1) * step; for (let i = Math.floor(a); i < Math.min(nIn, Math.ceil(b)); i++) W[o * nIn + i] = Math.max(0, Math.min(b, i + 1) - Math.max(a, i)) / step; } return W; }
  function squareCrop(mask, w, h, side) {   // identical to scanner/common.py
    const s = Math.max(w, h), oy = Math.floor((s - h) / 2), ox = Math.floor((s - w) / 2), sq = new Float64Array(s * s);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sq[(y + oy) * s + x + ox] = mask[y * w + x];
    const Wt = areaWeights(s, side), tmp = new Float64Array(side * s), out = new Float32Array(side * side);
    for (let o = 0; o < side; o++) for (let x = 0; x < s; x++) { let v = 0; for (let y = 0; y < s; y++) v += Wt[o * s + y] * sq[y * s + x]; tmp[o * s + x] = v; }
    for (let o = 0; o < side; o++) for (let p = 0; p < side; p++) { let v = 0; for (let x = 0; x < s; x++) v += tmp[o * s + x] * Wt[p * s + x]; out[o * side + p] = v; }
    return out;
  }
  function lineBand(boxes) {   // identical to scanner/common.py
    const hs = boxes.map(b => b[3] - b[1]).sort((a, b) => b - a), hm = median(hs.slice(0, Math.max(1, Math.floor((hs.length + 1) / 2))));
    const tall = boxes.filter(b => b[3] - b[1] >= 0.75 * hm), use = tall.length ? tall : boxes; return [median(use.map(b => b[1])), median(use.map(b => b[3]))];
  }
  function features(mask, box, band) {
    const [top, bot] = band, lh = Math.max(1, bot - top), w = Math.max(1, box[2] - box[0]), h = Math.max(1, box[3] - box[1]), clip = (v, a, b) => Math.min(b, Math.max(a, v)); let ink = 0; for (let i = 0; i < mask.length; i++) ink += mask[i];
    const geo = [Math.min(w / h, 4) / 4, Math.min(h / lh, 2) / 2, Math.min(w / lh, 2) / 2, clip((box[1] - top) / lh, -1, 2) / 2 + .5, clip((box[3] - bot) / lh, -1, 2) / 2 + .5, ink / mask.length];
    const f = new Float32Array(M.nfeat); f.set(squareCrop(mask, w, h, M.side)); geo.forEach((g, i) => { f[M.side * M.side + i] = g; }); return f;
  }
  function classify(f) {
    const H = M.H, C = M.classes.length, h = new Float32Array(H);
    for (let j = 0; j < H; j++) { let v = M.b1[j]; for (let i = 0; i < M.nfeat; i++) v += f[i] * M.W1[i * H + j]; h[j] = v > 0 ? v : 0; }
    const z = new Float32Array(C); let mx = -1e9; for (let k = 0; k < C; k++) { let v = M.b2[k]; for (let j = 0; j < H; j++) v += h[j] * M.W2[j * C + k]; z[k] = v; if (v > mx) mx = v; }
    let sum = 0; for (let k = 0; k < C; k++) { z[k] = Math.exp(z[k] - mx); sum += z[k]; } let best = 0; for (let k = 1; k < C; k++) if (z[k] > z[best]) best = k;
    // In a sum, wrongly throwing away a digit is worse than keeping a doubtful symbol (you can see it and edit it), so "junk" must be very sure to win.
    const J = M.classes.indexOf("junk"); if (best === J && z[J] / sum < 0.92) { let b2 = -1; for (let k = 0; k < C; k++) if (k !== J && (b2 < 0 || z[k] > z[b2])) b2 = k; if (z[b2] / sum >= 0.04) best = b2; }
    return { ch: M.classes[best], p: z[best] / sum };
  }
  function downscale(g, maxSide) {
    const f = Math.max(1, Math.ceil(Math.max(g.width, g.height) / maxSide)); if (f === 1) return { width: g.width, height: g.height, data: g.data, scale: 1 };
    const w = Math.floor(g.width / f), h = Math.floor(g.height / f), d = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let yy = 0; yy < f; yy++) for (let xx = 0; xx < f; xx++) s += g.data[(y * f + yy) * g.width + x * f + xx]; d[y * w + x] = s / (f * f); }
    return { width: w, height: h, data: d, scale: f };
  }
  function binarize(g0) {   // ink = pixels clearly darker than their neighbourhood; works with shadows and uneven light
    const hist = new Uint32Array(256); for (let i = 0; i < g0.data.length; i++) hist[g0.data[i]]++; let acc = 0, med = 128; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= g0.data.length / 2) { med = v; break; } }
    const g = med < 110 ? { width: g0.width, height: g0.height, data: g0.data.map(v => 255 - v) } : g0;   // dark page, light text
    const { width: w, height: h, data } = g, win = Math.max(15, (Math.round(Math.min(w, h) / 10) | 1)), r = win >> 1, I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += data[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
    const bin = new Uint8Array(w * h); let ink = 0;
    for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1); for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), n = (x1 - x0) * (y1 - y0), mean = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / n; if (data[y * w + x] < mean - Math.max(14, mean * 0.12)) { bin[y * w + x] = 1; ink++; } } }
    if (ink > w * h * 0.5) for (let i = 0; i < bin.length; i++) bin[i] ^= 1;   // safety net for very unusual lighting
    return bin;
  }
  function skewAngle(bin, w, h) {   // tilt up to ±8°: at the right angle the ink piles up into sharp horizontal rows
    const pts = []; const step = Math.max(1, Math.floor(Math.sqrt(bin.reduce((a, b) => a + b, 0) / 15000)));
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (bin[y * w + x]) pts.push(x, y); if (pts.length < 40) return 0;
    const score = a => { const c = Math.cos(a), s = Math.sin(a), hist = new Map(); for (let i = 0; i < pts.length; i += 2) { const k = Math.round(pts[i + 1] * c - pts[i] * s); hist.set(k, (hist.get(k) || 0) + 1); } let t = 0; hist.forEach(v => { t += v * v; }); return t; };
    let best = 0, bs = score(0); for (let d = -8; d <= 8; d += 1) { const a = d * Math.PI / 180, sc = score(a); if (sc > bs * 1.02) { bs = sc; best = a; } }
    for (let d = -0.75; d <= 0.75; d += 0.25) { const a = best + d * Math.PI / 180, sc = score(a); if (sc > bs) { bs = sc; best = a; } }
    return best;
  }
  function deskew(bin, w, h, info) {
    const best = skewAngle(bin, w, h); if (Math.abs(best) < 0.4 * Math.PI / 180) return bin; info.angle = best;
    const out = new Uint8Array(w * h), c = Math.cos(best), s = Math.sin(best), cx = w / 2, cy = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = x - cx, dy = y - cy, sx = Math.round(cx + dx * c - dy * s), sy = Math.round(cy + dx * s + dy * c); if (sx >= 0 && sx < w && sy >= 0 && sy < h && bin[sy * w + sx]) out[y * w + x] = 1; }
    return out;
  }
  function components(bin, w, h) {
    const lab = new Int32Array(w * h), comps = [], stack = new Int32Array(w * h);
    for (let i = 0; i < bin.length; i++) { if (!bin[i] || lab[i]) continue; const id = comps.length + 1; let sp = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, area = 0; stack[sp++] = i; lab[i] = id;
      while (sp) { const p = stack[--sp], px = p % w, py = (p - px) / w; area++; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        for (let dy = -1; dy <= 1; dy++) { const ny = py + dy; if (ny < 0 || ny >= h) continue; for (let dx = -1; dx <= 1; dx++) { const nx = px + dx; if (nx < 0 || nx >= w) continue; const q = ny * w + nx; if (bin[q] && !lab[q]) { lab[q] = id; stack[sp++] = q; } } } }
      comps.push({ id, x0, y0, x1: x1 + 1, y1: y1 + 1, area }); }
    return { lab, comps };
  }
  function tidy(glyphs) {   // a doubtful comma is almost always a decimal point; "3,14" is a decimal, "1,000" is a thousands separator
    let t = glyphs.map(q => (q.ch === "," && q.p < 0.9 ? "." : q.ch)).join("");
    for (let i = 0; i < 3; i++) t = t.replace(/(\d),(\d{3})(?!\d)/g, "$1$2");
    return t.replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2");
  }
  function scanGray(g, opts = {}) {
    if (!M) throw Error("The scanner is still loading. Try again in a moment.");
    const d = downscale(g, opts.maxSide || 1100), w = d.width, h = d.height; const skew = { angle: 0 }; let bin = binarize(d); bin = deskew(bin, w, h, skew);
    const { lab, comps: all } = components(bin, w, h), comps = all.filter(c => c.area >= 5 && (c.x1 - c.x0) < w * 0.9 && (c.y1 - c.y0) < h * 0.9);
    if (!comps.length) return { lines: [], width: g.width, height: g.height, scale: d.scale, angle: skew.angle };
    const hs = comps.map(c => c.y1 - c.y0).sort((a, b) => b - a), Hm = median(hs.slice(0, Math.max(1, Math.ceil(hs.length * 0.4)))), tall = comps.filter(c => c.y1 - c.y0 >= 0.6 * Hm).sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1)), lines = [];
    tall.forEach(c => { const cy = (c.y0 + c.y1) / 2, L = lines[lines.length - 1]; if (L && cy - L.cy < 0.8 * Hm) { L.n++; L.cy += (cy - L.cy) / L.n; } else lines.push({ cy, n: 1, members: [] }); });
    comps.forEach(c => { const cy = (c.y0 + c.y1) / 2; let best = null, bd = 1e9; lines.forEach(L => { const dd = Math.abs(cy - L.cy); if (dd < bd) { bd = dd; best = L; } }); if (best && bd < 0.9 * Hm && Math.max(c.x1 - c.x0, c.y1 - c.y0) >= 0.06 * Hm) best.members.push(c); });
    const out = [], res = { lines: out, width: g.width, height: g.height, scale: d.scale, angle: skew.angle };
    lines.forEach(L => {
      const mem = L.members.sort((a, b) => a.x0 - b.x0), groups = []; let cur = null;
      mem.forEach(c => { if (cur) { const ov = Math.min(cur.x1, c.x1) - Math.max(cur.x0, c.x0), mw = Math.min(cur.x1 - cur.x0, c.x1 - c.x0), mh = Math.min(cur.y1 - cur.y0, c.y1 - c.y0); if (ov >= 0.4 * mw && ov > 0 && mh < 0.6 * Hm) { cur.x0 = Math.min(cur.x0, c.x0); cur.x1 = Math.max(cur.x1, c.x1); cur.y0 = Math.min(cur.y0, c.y0); cur.y1 = Math.max(cur.y1, c.y1); cur.ids.add(c.id); return; } groups.push(cur); } cur = { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, ids: new Set([c.id]) }; });
      if (cur) groups.push(cur); if (!groups.length) return;
      const boxes = groups.map(q => [q.x0, q.y0, q.x1, q.y1]), band = lineBand(boxes), glyphs = [];
      groups.forEach(q => { const gw = q.x1 - q.x0, gh = q.y1 - q.y0, mask = new Uint8Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (q.ids.has(lab[(q.y0 + y) * w + q.x0 + x])) mask[y * gw + x] = 1; const r = classify(features(mask, [q.x0, q.y0, q.x1, q.y1], band)); if (opts.debug) (res.debug = res.debug || []).push({ ch: r.ch, p: +r.p.toFixed(2), box: [q.x0, q.y0, q.x1, q.y1] }); if (r.ch !== "junk") glyphs.push({ ch: r.ch, p: r.p, box: [q.x0 * d.scale, q.y0 * d.scale, q.x1 * d.scale, q.y1 * d.scale] }); });
      if (glyphs.length) out.push({ text: tidy(glyphs), glyphs, y: L.cy * d.scale });
    });
    out.sort((a, b) => a.y - b.y); return res;
  }
  function toGray(rgba, width, height) { const d = new Uint8Array(width * height); for (let i = 0; i < d.length; i++) d[i] = (rgba[i * 4] * 299 + rgba[i * 4 + 1] * 587 + rgba[i * 4 + 2] * 114) / 1000; return { width, height, data: d }; }
  return { ready, setModel, scanGray, toGray, _internals: { tidy, skewAngle, binarize, downscale, squareCrop, lineBand, areaWeights, median } };
})();
if (typeof module !== "undefined") module.exports = RIOScan;
