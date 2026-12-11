"use strict";
/* Rough It Out – more Casio-style modes (needs engine.js + tools.js) */
const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
const sup = n => String(n).split("").map(c => SUP[c]).join("");
function rref(A) {
  const M = A.map(r => [...r]), rows = M.length, cols = M[0].length; let rank = 0;
  for (let c = 0; c < cols && rank < rows; c++) {
    let p = rank; for (let r = rank + 1; r < rows; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) continue; [M[rank], M[p]] = [M[p], M[rank]]; const pv = M[rank][c]; M[rank] = M[rank].map(x => x / pv);
    for (let r = 0; r < rows; r++) if (r !== rank) { const f = M[r][c]; M[r] = M[r].map((x, k) => x - f * M[rank][k]); } rank++;
  }
  return { M: M.map(r => r.map(x => (Math.abs(x) < 1e-12 ? 0 : x))), rank };
}
function expand(data, freq) {
  let x = list(data, "Data"); const fs = (freq || "").trim(); if (!fs) return x;
  const fr = list(fs, "Frequencies"); if (fr.length !== x.length || fr.some(k => k < 0 || k !== Math.floor(k))) throw Error("Frequencies must be whole numbers, one for each data value");
  const tot = fr.reduce((s, k) => s + k, 0); if (tot < 1 || tot > 100000) throw Error("Total frequency must be between 1 and 100,000");
  return x.flatMap((val, i) => Array(fr[i]).fill(val));
}
const REG = [
  { u: x => x, w: y => y, A: (a, b) => a, B: (a, b) => b, pred: (A, B, x) => A + B * x, inv: (A, B, y) => (y - A) / B },
  { u: Math.log, w: y => y, A: (a, b) => a, B: (a, b) => b, pred: (A, B, x) => A + B * Math.log(x), inv: (A, B, y) => Math.exp((y - A) / B), px: 1 },
  { u: x => x, w: Math.log, A: (a, b) => Math.exp(a), B: (a, b) => b, pred: (A, B, x) => A * Math.exp(B * x), inv: (A, B, y) => Math.log(y / A) / B, py: 1 },
  { u: Math.log, w: Math.log, A: (a, b) => Math.exp(a), B: (a, b) => b, pred: (A, B, x) => A * Math.pow(x, B), inv: (A, B, y) => Math.pow(y / A, 1 / B), px: 1, py: 1 },
  null,
  { u: x => x, w: Math.log, A: (a, b) => Math.exp(a), B: (a, b) => Math.exp(b), pred: (A, B, x) => A * Math.pow(B, x), inv: (A, B, y) => Math.log(y / A) / Math.log(B), py: 1 },
  { u: x => (x === 0 ? NaN : 1 / x), w: y => y, A: (a, b) => a, B: (a, b) => b, pred: (A, B, x) => A + B / x, inv: (A, B, y) => B / (y - A) }
];
const ineqText = (roots, c, op) => {
  const p = x => c.reduce((s, k) => s * x + k, 0), strict = op === 0 || op === 2, wantPos = op === 0 || op === 1;
  const r = []; roots.forEach(x => { if (!r.length || Math.abs(x - r[r.length - 1]) > 1e-4) r.push(x); });
  const pts = r.length ? [r[0] - 1, ...r.slice(1).map((x, i) => (x + r[i]) / 2), r[r.length - 1] + 1] : [0];
  const inc = pts.map(x => { const v = p(x); return wantPos ? v > 0 : v < 0; }), segs = [], F = x => fmt(x, 6);
  const piece = (lo, hi) => { const L = strict ? "<" : "≤"; if (lo === null && hi === null) return "All real numbers"; if (lo === null) return "x " + L + " " + F(hi); if (hi === null) return "x " + (strict ? ">" : "≥") + " " + F(lo); return F(lo) + " " + L + " x " + L + " " + F(hi); };
  for (let j = 0; j < inc.length; j++) { if (!inc[j]) continue; if (strict) { segs.push(piece(j === 0 ? null : r[j - 1], j === r.length ? null : r[j])); continue; } let k = j; while (k + 1 < inc.length && inc[k + 1]) k++; segs.push(piece(j === 0 ? null : r[j - 1], k === r.length ? null : r[k])); j = k; }
  if (!strict) r.forEach((x, i) => { if (!inc[i] && !inc[i + 1]) segs.push("x = " + F(x)); });
  return segs.length ? segs.join("   or   ") : "No real solution";
};
const npv = (rate, cf) => cf.reduce((s, c, t) => s + c / Math.pow(1 + rate, t), 0);
function sheetCompute(raw) {
  const memo = {}, stack = new Set(), key = (c, r) => (c + r).toUpperCase();
  const cell = k => {
    k = k.toUpperCase(); if (memo[k]) { if (memo[k].err) throw Error(memo[k].err); return memo[k]; } if (stack.has(k)) throw Error("Circular reference at " + k);
    const s = (raw[k] || "").trim(); if (!s) return (memo[k] = { v: 0, empty: true });
    stack.add(k); try { let out; if (s[0] === "=") out = { v: evalF(s.slice(1)) }; else { const n = Number(s); if (!isFinite(n)) throw Error(k + " contains text, not a number"); out = { v: n }; } return (memo[k] = out); } finally { stack.delete(k); }
  };
  const evalF = f => {
    let e = f.replace(/\b(sum|avg|min|max|count)\(([a-e])(\d{1,2}):([a-e])(\d{1,2})\)/gi, (m, fn, c1, r1, c2, r2) => {
      const vals = []; for (let c = Math.min(c1.toUpperCase().charCodeAt(0), c2.toUpperCase().charCodeAt(0)); c <= Math.max(c1.toUpperCase().charCodeAt(0), c2.toUpperCase().charCodeAt(0)); c++) for (let r = Math.min(+r1, +r2); r <= Math.max(+r1, +r2); r++) { const k = key(String.fromCharCode(c), r); if (!(raw[k] || "").trim()) continue; vals.push(cell(k).v); }
      fn = fn.toLowerCase(); if (fn === "count") return "(" + vals.length + ")"; if (!vals.length) throw Error(fn + " of an empty range"); return "(" + (fn === "sum" ? vals.reduce((s, x) => s + x, 0) : fn === "avg" ? vals.reduce((s, x) => s + x, 0) / vals.length : fn === "min" ? Math.min(...vals) : Math.max(...vals)) + ")";
    });
    e = e.replace(/\b([a-e])(\d{1,2})\b/gi, (m, c, r) => "(" + cell(key(c, r)).v + ")"); return evaluate(e);
  };
  const out = {}; for (const k in raw) { if (!(raw[k] || "").trim()) continue; try { out[k] = { v: cell(k).v }; } catch (e) { out[k] = { err: e.message }; memo[k] = { err: e.message }; } } return out;
}
const UC = {
  "Length": [["mm", .001], ["cm", .01], ["m", 1], ["km", 1000], ["inch", .0254], ["foot", .3048], ["yard", .9144], ["mile", 1609.344], ["nautical mile", 1852], ["µm", 1e-6], ["light-year", 9.4607304725808e15]],
  "Area": [["cm²", 1e-4], ["m²", 1], ["hectare", 1e4], ["km²", 1e6], ["in²", 6.4516e-4], ["ft²", .09290304], ["yd²", .83612736], ["acre", 4046.8564224], ["mi²", 2589988.110336]],
  "Volume": [["mL", .001], ["litre", 1], ["m³", 1000], ["tsp (US)", .00492892159375], ["tbsp (US)", .01478676478125], ["fl oz (US)", .0295735295625], ["cup (US)", .2365882365], ["pint (US)", .473176473], ["quart (US)", .946352946], ["gallon (US)", 3.785411784], ["gallon (UK)", 4.54609]],
  "Mass": [["mg", 1e-6], ["g", .001], ["kg", 1], ["tonne", 1000], ["ounce", .028349523125], ["pound", .45359237], ["stone", 6.35029318], ["grain", 6.479891e-5], ["carat", 2e-4]],
  "Time": [["ms", .001], ["second", 1], ["minute", 60], ["hour", 3600], ["day", 86400], ["week", 604800], ["year (365 d)", 31536000]],
  "Speed": [["m/s", 1], ["km/h", 1 / 3.6], ["mph", .44704], ["knot", 1852 / 3600], ["ft/s", .3048]],
  "Pressure": [["Pa", 1], ["kPa", 1000], ["bar", 1e5], ["atm", 101325], ["psi", 6894.757293168], ["mmHg", 133.322387415], ["torr", 101325 / 760]],
  "Energy": [["joule", 1], ["kJ", 1000], ["calorie", 4.184], ["kcal", 4184], ["Wh", 3600], ["kWh", 3.6e6], ["BTU", 1055.05585262], ["eV", 1.602176634e-19], ["MJ", 1e6]],
  "Power": [["watt", 1], ["kW", 1000], ["hp (mechanical)", 745.699871582], ["hp (metric)", 735.49875], ["BTU/h", 0.29307107]],
  "Force": [["newton", 1], ["kN", 1000], ["kgf", 9.80665], ["lbf", 4.4482216152605], ["dyne", 1e-5]],
  "Data": [["byte", 1], ["KB", 1000], ["MB", 1e6], ["GB", 1e9], ["TB", 1e12], ["KiB", 1024], ["MiB", 1048576], ["GiB", 1073741824]],
  "Angle": [["degree", 1], ["radian", 180 / Math.PI], ["gradian", .9], ["turn", 360]],
  "Temperature": [["°C", x => x, x => x], ["°F", x => (x - 32) * 5 / 9, x => x * 9 / 5 + 32], ["kelvin", x => x - 273.15, x => x + 273.15]]
};
const UFLAT = []; for (const c in UC) UC[c].forEach(u => UFLAT.push({ c, n: u[0], u }));
const UGROUPS = {}; for (const c in UC) UGROUPS[c] = UC[c].map(u => u[0]);
const toBase = (u, x) => (u.length === 2 ? x * u[1] : u[1](x)), fromBase = (u, b) => (u.length === 2 ? b / u[1] : u[2](b));

TOOLS.push(
  { id: "stat", t: "Statistics (1 variable)", d: "Mean, SD, median, quartiles, with optional frequencies.", f: [["d", "Data (commas, spaces or new lines)", "2, 4, 4, 4, 5, 5, 7, 9", "area"], ["f", "Frequencies (optional, one per data value)", "", "area"]],
    run: v => { const x = expand(v.d, v.f), n = x.length, sum = sx(x, 1), mean = sum / n, ss = x.reduce((s, y) => s + (y - mean) ** 2, 0), s = [...x].sort((p, q) => p - q), h = n >> 1, lo = s.slice(0, h), hi = s.slice(n % 2 ? h + 1 : h);
      return [["Count n", String(n)], ["Sum Σx", fmt(sum, 8)], ["Sum of squares Σx²", fmt(sx(x, 2), 8)], ["Mean x̄", fmt(mean, 8)], ["Population SD σx", fmt(Math.sqrt(ss / n), 8)], ["Sample SD sx", n > 1 ? fmt(Math.sqrt(ss / (n - 1)), 8) : "needs 2+ values"], ["Minimum", fmt(s[0], 8)], ["Q1", lo.length ? fmt(median(lo), 8) : "–"], ["Median", fmt(median(s), 8)], ["Q3", hi.length ? fmt(median(hi), 8) : "–"], ["Maximum", fmt(s[n - 1], 8)]]; } },
  { id: "reg", t: "Regression (2 variables)", d: "9 models, prediction both ways, plus x̄, ȳ, Σxy.", f: [["x", "x values", "1, 2, 3, 4, 5", "area"], ["y", "y values", "2.1, 3.9, 6.2, 7.8, 10.1", "area"], ["t", "Model", 0, "select", ["Linear  y = a + bx", "Logarithmic  y = a + b·ln x", "Exponential  y = a·e^(bx)", "Power  y = a·x^b", "Quadratic  y = a + bx + cx²", "Exponential  y = a·b^x", "Inverse  y = a + b/x", "Cubic  y = a + bx + cx² + dx³", "Quartic  y = a + bx + … + ex⁴"]], ["p", "Predict y for x =", 6], ["q", "Estimate x for y = (optional)", ""]],
    run: v => { const X = list(v.x, "x values"), Y = list(v.y, "y values"); need(v, "p"); if (X.length !== Y.length) throw Error("x and y need the same number of values"); const n = X.length, T = v.t, q = parseFloat(v.q);
      const stats = [["x̄ · ȳ", fmt(sx(X, 1) / n, 6) + " · " + fmt(sx(Y, 1) / n, 6)], ["Σx · Σy", fmt(sx(X, 1), 6) + " · " + fmt(sx(Y, 1), 6)], ["Σxy", fmt(X.reduce((s, x, i) => s + x * Y[i], 0), 6)]];
      const DEG = { 4: 2, 7: 3, 8: 4 }[T];
      if (n < (DEG ? DEG + 1 : 2)) throw Error("Add more data points (this model needs at least " + (DEG ? DEG + 1 : 2) + ")");
      if (DEG) { const A = Array.from({ length: DEG + 1 }, (_, i) => Array.from({ length: DEG + 1 }, (_, j) => sx(X, i + j))), B = Array.from({ length: DEG + 1 }, (_, i) => X.reduce((s, x, k) => s + Math.pow(x, i) * Y[k], 0)), c = gauss(A, B); if (!c) throw Error("These points cannot fit this curve (use more, and more varied, x values)");
        const sc = Math.max(...Y.map(Math.abs), 1), z = k => (Math.abs(k) < 1e-9 * sc ? 0 : k), pol = x => c.reduce((s, k, i) => s + k * Math.pow(x, i), 0), my = sx(Y, 1) / n, sst = Y.reduce((s, y) => s + (y - my) ** 2, 0), ssr = X.reduce((s, x, i) => s + (Y[i] - pol(x)) ** 2, 0);
        const rows = c.map((k, i) => ["abcde"[i], fmt(z(k), 8)]); rows.push(["R²", fmt(sst ? Math.min(1, 1 - ssr / sst) : 1, 8)], ["Predicted y", fmt(z(pol(v.p)), 8)]);
        if (isFinite(q)) { if (DEG === 2) { const D = c[1] * c[1] - 4 * c[2] * (c[0] - q); rows.push(["Estimated x", D < 0 ? "no real x" : fmt((-c[1] + Math.sqrt(D)) / (2 * c[2]), 8) + "  or  " + fmt((-c[1] - Math.sqrt(D)) / (2 * c[2]), 8)]); } else rows.push(["Estimated x", "use “Solve any equation” with this curve"]); }
        return [...rows, ...stats]; }
      if (T < 0 || T > 8) throw Error("Unknown model");
      const M = REG[T]; if (M.px && X.some(x => x <= 0)) throw Error("This model needs every x above 0"); if (M.py && Y.some(y => y <= 0)) throw Error("This model needs every y above 0"); if (T === 6 && X.some(x => x === 0)) throw Error("This model cannot use x = 0");
      const U2 = X.map(M.u), V = Y.map(M.w), su = sx(U2, 1), sv = sx(V, 1), suv = U2.reduce((s, u, i) => s + u * V[i], 0), suu = sx(U2, 2), svv = sx(V, 2), den = n * suu - su * su; if (Math.abs(den) < 1e-14) throw Error("All x values are the same, so no line can be fitted");
      const b = (n * suv - su * sv) / den, a = (sv - b * su) / n, rd = Math.sqrt((n * suu - su * su) * (n * svv - sv * sv)), r = rd ? (n * suv - su * sv) / rd : 1, A = M.A(a, b), B = M.B(a, b), p = v.p;
      if (M.px && p <= 0) throw Error("Predict x must be above 0"); if (T === 6 && p === 0) throw Error("Predict x cannot be 0");
      const rows = [["a", fmt(A, 8)], ["b", fmt(B, 8)], ["r", fmt(r, 8)], ["r²", fmt(r * r, 8)], ["Predicted y", fmt(M.pred(A, B, p), 8)]];
      if (isFinite(q)) { const xe = M.inv(A, B, q); rows.push(["Estimated x", isFinite(xe) ? fmt(xe, 8) : "not possible for this y"]); } return [...rows, ...stats]; } },
  { id: "matrix", t: "Matrix", d: "Det, inverse, rank, power, RREF, eigenvalues, A×B.", f: [["a", "Matrix A (rows on separate lines)", "1 2\n3 4", "area"], ["b", "Matrix B (for A×B, A+B, A−B)", "5 6\n7 8", "area"], ["o", "Operation", 0, "select", ["Determinant of A", "Inverse of A", "Transpose of A", "Trace of A", "A × B", "A + B", "A − B", "k × A", "A to the power n", "Rank of A", "Row-reduced form (RREF)", "Eigenvalues of A (2×2, 3×3)"]], ["k", "Scalar k, or power n (whole number)", 2]],
    run: v => { const A = matrixOf(v.a, "Matrix A"), sq = A.length === A[0].length;
      if ([0, 1, 3, 8, 11].includes(v.o)) { if (!sq) throw Error("This needs a square matrix"); if (A.length > 4 && v.o !== 8) throw Error("Up to 4×4 is supported"); }
      if (v.o === 0) return [["Determinant", fmt(det(A), 8)]]; if (v.o === 1) { const I = inverse(A); if (!I) throw Error("This matrix has no inverse (its determinant is 0)"); return matRows(I); }
      if (v.o === 2) return matRows(A[0].map((_, j) => A.map(r => r[j]))); if (v.o === 3) return [["Trace", fmt(A.reduce((s, r, i) => s + r[i], 0), 8)]];
      if (v.o === 7) { need(v, "k"); return matRows(A.map(r => r.map(x => x * v.k))); }
      if (v.o === 8) { need(v, "k"); if (!Number.isInteger(v.k) || v.k < 0 || v.k > 30) throw Error("Power n must be a whole number from 0 to 30"); let R = A.map((r, i) => r.map((_, j) => (i === j ? 1 : 0))); for (let i = 0; i < v.k; i++) R = matMul(R, A); return matRows(R); }
      if (v.o === 9) return [["Rank", String(rref(A).rank)]]; if (v.o === 10) return matRows(rref(A).M);
      if (v.o === 11) { if (!sq || A.length < 2 || A.length > 3) throw Error("Eigenvalues are supported for 2×2 and 3×3 matrices"); const tr = A.reduce((s, r, i) => s + r[i], 0), d = det(A); let c; if (A.length === 2) c = [1, -tr, d]; else { const m2 = A[0][0] * A[1][1] - A[0][1] * A[1][0] + A[0][0] * A[2][2] - A[0][2] * A[2][0] + A[1][1] * A[2][2] - A[1][2] * A[2][1]; c = [1, -tr, m2, -d]; } return polyRoots(c).map(([re, im], i) => ["λ" + (i + 1), cf(re, im, 6)]); }
      const B = matrixOf(v.b, "Matrix B"); if (v.o === 4) { if (A[0].length !== B.length) throw Error("Columns of A must equal rows of B"); return matRows(matMul(A, B)); }
      if (A.length !== B.length || A[0].length !== B[0].length) throw Error("A and B must be the same size"); return matRows(A.map((r, i) => r.map((x, j) => (v.o === 5 ? x + B[i][j] : x - B[i][j])))); } },
  { id: "vec", t: "Vectors", d: "Dot, cross, length, angle, unit vector, projection.", f: [["a", "Vector A", "1, 2, 3", "text"], ["b", "Vector B", "4, 5, 6", "text"], ["o", "Operation", 0, "select", ["All results", "A + B", "A − B", "k × A", "Unit vector of A", "Projection of A onto B"]], ["k", "Scalar k (for k × A)", 2]],
    run: v => { const A = list(v.a, "Vector A"), B = list(v.b, "Vector B"), o = v.o || 0, vs = x => "(" + x.map(y => fmt(y, 6)).join(", ") + ")"; if (A.length !== B.length) throw Error("Both vectors need the same number of values");
      const dot = A.reduce((s, x, i) => s + x * B[i], 0), la = Math.hypot(...A), lb = Math.hypot(...B);
      if (o === 1) return [["A + B", vs(A.map((x, i) => x + B[i]))]]; if (o === 2) return [["A − B", vs(A.map((x, i) => x - B[i]))]]; if (o === 3) { need(v, "k"); return [["k × A", vs(A.map(x => x * v.k))]]; }
      if (o === 4) { if (!la) throw Error("The zero vector has no direction"); return [["Unit vector of A", vs(A.map(x => x / la))]]; } if (o === 5) { if (!lb) throw Error("B must not be the zero vector"); return [["Projection of A onto B", vs(B.map(x => x * dot / (lb * lb)))], ["Length of projection", fmt(dot / lb, 8)]]; }
      const rows = [["|A|", fmt(la, 8)], ["|B|", fmt(lb, 8)], ["A · B", fmt(dot, 8)]];
      if (la && lb) rows.push(["Angle between", fmt(Math.acos(Math.max(-1, Math.min(1, dot / (la * lb)))) * 180 / Math.PI, 6) + "°"]); if (A.length === 3) rows.push(["A × B", "(" + [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]].map(x => fmt(x, 6)).join(", ") + ")"]); if (A.length === 2) rows.push(["A × B (z part)", fmt(A[0] * B[1] - A[1] * B[0], 8)]); return rows; } },
  { id: "cplx", t: "Complex numbers", d: "Arithmetic, polar form, powers and roots.", f: [["a", "z₁ real part", 3], ["b", "z₁ imaginary part", 4], ["c", "z₂ real part", 1], ["d", "z₂ imaginary part", -2], ["n", "n for z₁ⁿ and nth roots (1 to 8)", 3]],
    run: v => { need(v, "a", "b", "c", "d"); const { a, b, c, d } = v, m = Math.hypot(a, b), th = Math.atan2(b, a), den = c * c + d * d;
      const rows = [["z₁ + z₂", cf(a + c, b + d)], ["z₁ − z₂", cf(a - c, b - d)], ["z₁ × z₂", cf(a * c - b * d, a * d + b * c)], ["z₁ ÷ z₂", den ? cf((a * c + b * d) / den, (b * c - a * d) / den) : "undefined (z₂ = 0)"], ["z₁²", cf(a * a - b * b, 2 * a * b)], ["|z₁|", fmt(m, 8)], ["arg z₁", fmt(th * 180 / Math.PI, 6) + "°"], ["Conjugate of z₁", cf(a, -b)], ["Polar form of z₁", fmt(m, 6) + " ∠ " + fmt(th * 180 / Math.PI, 4) + "°"], ["√z₁", cf(Math.sqrt(m) * Math.cos(th / 2), Math.sqrt(m) * Math.sin(th / 2))]];
      if (isFinite(v.n)) { if (!Number.isInteger(v.n) || v.n < 1 || v.n > 8) throw Error("n must be a whole number from 1 to 8"); const n = v.n; rows.push(["z₁ to the power " + n, cf(Math.pow(m, n) * Math.cos(n * th), Math.pow(m, n) * Math.sin(n * th))]); for (let k = 0; k < n; k++) { const ang = (th + 2 * Math.PI * k) / n, r = Math.pow(m, 1 / n); rows.push(["Root " + (k + 1) + " of " + n, cf(r * Math.cos(ang), r * Math.sin(ang))]); } } return rows; } },
  { id: "ineq", t: "Inequality", d: "Solve polynomial inequalities up to degree 4.", f: [["c", "Coefficients, highest power first", "1, -3, 2", "text"], ["o", "Solve", 0, "select", ["polynomial > 0", "polynomial ≥ 0", "polynomial < 0", "polynomial ≤ 0"]]],
    run: v => { const c = list(v.c, "Coefficients"); while (c.length && c[0] === 0) c.shift(); if (c.length < 2) throw Error("Enter an equation of degree 1 to 4"); let roots = polyRoots(c.slice()).filter(([re, im]) => im === 0).map(r => r[0]);
      if (c.length > 2) { const n = c.length - 1, dc = c.slice(0, -1).map((k, i) => k * (n - i)), sc = Math.max(...c.map(Math.abs)); polyRoots(dc.slice()).filter(([re, im]) => im === 0).forEach(([re]) => { if (Math.abs(c.reduce((s, k) => s * re + k, 0)) < 1e-7 * sc * Math.pow(1 + Math.abs(re), n)) roots.push(re); }); }
      roots = roots.sort((p, q) => p - q); return [["Real roots", roots.length ? roots.map(x => fmt(x, 6)).join(", ") : "none"], ["Solution", ineqText(roots, c, v.o)]]; } },
  { id: "solve", t: "Solve any equation", d: "Find where f(x) = g(x), like Casio SOLVE.", f: [["e", "Equation in x", "x^3-2x=5", "text"], ["a", "Search from x =", -100], ["b", "to x =", 100]], note: "Finds every place the curve crosses zero in the range, up to 6 answers. Angles follow DEG/RAD/GRA.",
    run: v => { need(v, "a", "b"); if (!(v.b > v.a)) throw Error("'to' must be larger than 'from'"); const parts = (v.e || "").split("="); if (parts.length > 2 || !parts[0].trim()) throw Error("Write one equation, for example x^2 = 2"); const f = x => evaluate(parts[0], x) - (parts[1] && parts[1].trim() ? evaluate(parts[1], x) : 0);
      const N = 8000, h = (v.b - v.a) / N, roots = []; let px = v.a, py; try { py = f(px); } catch (e) { py = NaN; }
      for (let i = 1; i <= N && roots.length < 6; i++) { const x = v.a + i * h; let y; try { y = f(x); } catch (e) { y = NaN; } if (isFinite(py) && isFinite(y)) { if (y === 0) roots.push(x); else if (py * y < 0) { let lo = px, hi = x, flo = py; for (let k = 0; k < 100; k++) { const mid = (lo + hi) / 2, fm = f(mid); if (fm === 0) { lo = hi = mid; break; } if (flo * fm < 0) hi = mid; else { lo = mid; flo = fm; } } const r = (lo + hi) / 2; if (Math.abs(f(r)) < 1e-6 * Math.max(1, Math.abs(py), Math.abs(y))) roots.push(r); } } px = x; py = y; }
      const u = roots.filter((r, i) => !i || Math.abs(r - roots[i - 1]) > 1e-9); if (!u.length) return [["Result", "No solution found between " + fmt(v.a, 4) + " and " + fmt(v.b, 4)]]; return u.map((r, i) => ["x" + (u.length > 1 ? i + 1 : ""), fmt(r, 9)]); } },
  { id: "ratio", t: "Ratio", d: "Solve A : B = C : D for the missing number.", f: [["u", "Find", 3, "select", ["A", "B", "C", "D"]], ["a", "A", 3], ["b", "B", 4], ["c", "C", 9], ["d", "D", 0]],
    run: v => { need(v, "a", "b", "c", "d"); const { a, b, c, d } = v, k = [b * c / d, a * d / c, a * d / b, b * c / a][v.u]; if (!isFinite(k)) throw Error("Cannot divide by zero: fill in the other three numbers"); const w = [a, b, c, d]; w[v.u] = k; return [["A : B = C : D", fmt(w[0], 6) + " : " + fmt(w[1], 6) + "  =  " + fmt(w[2], 6) + " : " + fmt(w[3], 6)], ["Missing " + "ABCD"[v.u], fmt(k, 8)], ["A : B simplified", Number.isInteger(w[0]) && Number.isInteger(w[1]) && (w[0] || w[1]) ? w[0] / gcd2(w[0], w[1]) + " : " + w[1] / gcd2(w[0], w[1]) : fmt(w[0] / w[1], 6) + " : 1"]]; } },
  { id: "integer", t: "Prime factors & integers", d: "Factorise, divisors, quotient and remainder, GCD, LCM.", f: [["n", "Whole number to factorise", 360], ["a", "Dividend", 17], ["b", "Divisor", 5]],
    run: v => { need(v, "n", "a", "b"); if (!Number.isInteger(v.n) || v.n < 2 || v.n > 1e12) throw Error("Enter a whole number from 2 to 1,000,000,000,000"); let m = v.n; const f = []; for (let p = 2; p * p <= m; p += p === 2 ? 1 : 2) { let e = 0; while (m % p === 0) { m /= p; e++; } if (e) f.push([p, e]); } if (m > 1) f.push([m, 1]);
      const nd = f.reduce((s, [, e]) => s * (e + 1), 1), sd = f.reduce((s, [p, e]) => s * (Math.pow(p, e + 1) - 1) / (p - 1), 1), phi = f.reduce((s, [p]) => s / p * (p - 1), v.n), rows = [["Prime?", f.length === 1 && f[0][1] === 1 ? "Yes" : "No"], ["Prime factors", f.map(([p, e]) => p + (e > 1 ? sup(e) : "")).join(" × ")], ["Number of divisors", String(nd)], ["Sum of divisors", String(Math.round(sd))], ["Euler φ(n)", String(Math.round(phi))]];
      if (Number.isInteger(v.a) && Number.isInteger(v.b)) { if (v.b === 0) throw Error("Divisor cannot be 0"); rows.push(["" + v.a + " ÷ " + v.b, Math.trunc(v.a / v.b) + " remainder " + (v.a % v.b)], ["GCD(" + v.a + ", " + v.b + ")", String(gcd2(v.a, v.b))], ["LCM(" + v.a + ", " + v.b + ")", String(v.a && v.b ? Math.abs(v.a / gcd2(v.a, v.b) * v.b) : 0)]); } else throw Error("Dividend and divisor must be whole numbers"); return rows; } },
  { id: "formula", t: "Formula & Verify (CALC)", d: "Plug values into a formula, or check if a statement is true.", f: [["e", "Formula or statement, e.g. a*x^2+b or 2^10 = 1024", "a*x^2+b", "text"], ["a", "A", 2], ["b", "B", 1], ["c", "C", 0], ["d", "D", 0], ["x", "X", 3], ["y", "Y", 0]], note: "Letters a b c d x y are your values. Like Casio CALC and VERIFY.",
    run: v => { need(v, "a", "b", "c", "d", "x", "y"); const saved = { ...variables }; try { Object.assign(variables, { a: v.a, b: v.b, c: v.c, d: v.d, x: v.x, y: v.y }); const e = (v.e || "").trim(); if (!e) throw Error("Type a formula first"); const m = e.match(/^(.*?)(<=|>=|!=|≤|≥|≠|=|<|>)(.*)$/s);
      if (!m) return [["Result", fmt(evaluate(e), 10)]]; const L = evaluate(m[1]), R = evaluate(m[3]), op = m[2], eq = Math.abs(L - R) <= 1e-9 * Math.max(1, Math.abs(L), Math.abs(R)); const truth = { "=": eq, "!=": !eq, "≠": !eq, "<": L < R && !eq, ">": L > R && !eq, "<=": L < R || eq, "≤": L < R || eq, ">=": L > R || eq, "≥": L > R || eq }[op];
      return [["Statement", truth ? "TRUE" : "FALSE"], ["Left side", fmt(L, 10)], ["Right side", fmt(R, 10)]]; } finally { Object.assign(variables, saved); } } },
  { id: "simple", t: "Simple interest", d: "Interest and total on a fixed rate.", f: [["P", "Amount", 100000], ["r", "Yearly rate (%)", 10], ["t", "Years", 2]], run: v => { chk(v, "P", "Amount", 0, 1e15); chk(v, "r", "Yearly rate (%)", 0, 1000); chk(v, "t", "Years", 0, 200); const I = v.P * v.r * v.t / 100; return [["Interest", money(I)], ["Total", money(v.P + I)]]; } },
  { id: "cashflow", t: "Cash flow: NPV & IRR", d: "Is a project worth it? NPV, IRR and payback.", f: [["r", "Discount rate (%)", 10], ["c", "Cash flows: start with the money you put in (negative), then each period", "-1000, 300, 400, 500, 200", "text"]],
    run: v => { need(v, "r"); const cfs = list(v.c, "Cash flows"); if (cfs.length < 2) throw Error("Enter at least two cash flows"); const rate = v.r / 100; if (rate <= -1) throw Error("Rate must be above −100%");
      let irr = "none found"; if (cfs.some(x => x < 0) && cfs.some(x => x > 0)) { let lo = -0.99, hi = 10; if (npv(lo, cfs) * npv(hi, cfs) < 0) { for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; npv(lo, cfs) * npv(mid, cfs) <= 0 ? hi = mid : lo = mid; } irr = fmt((lo + hi) / 2 * 100, 4) + "%"; } }
      let cum = 0, pb = "not within these periods"; for (let t = 0; t < cfs.length; t++) { const prev = cum; cum += cfs[t]; if (t > 0 && cum >= 0 && prev < 0) { pb = fmt(t - 1 + (-prev) / cfs[t], 2) + " periods"; break; } }
      const n = npv(rate, cfs); return [["NPV", money(n)], ["Verdict", n > 0 ? "Worth it at this rate" : n < 0 ? "Not worth it at this rate" : "Break-even"], ["IRR", irr], ["Payback", pb], ["Total in − total out", money(cfs.reduce((s, x) => s + x, 0))]]; } },
  { id: "amort", t: "Loan schedule (by year)", d: "Interest, principal and balance each year.", f: [["P", "Loan amount", 1000000], ["r", "Yearly rate (%)", 18], ["y", "Years (up to 40)", 5]],
    run: v => { chk(v, "P", "Loan amount", 0.01, 1e15); chk(v, "r", "Yearly rate (%)", 0, 1000); chk(v, "y", "Years (up to 40)", 1 / 12, 40, { hint: "The loan must last from one month (0.09 years) to 40 years" }); const n = Math.round(v.y * 12), r = v.r / 1200, m = pmt(v.P, r, n); let bal = v.P; const rows = []; let yi = 0, yp = 0;
      for (let k = 1; k <= n; k++) { const i = bal * r, p = m - i; bal -= p; yi += i; yp += p; if (k % 12 === 0 || k === n) { rows.push(["Year " + Math.ceil(k / 12), "Interest " + money(yi) + " · Principal " + money(yp) + " · Balance " + money(Math.abs(bal) < 0.005 ? 0 : bal)]); yi = yp = 0; } } return [["Monthly payment", money(m)], ...rows]; } },
  { id: "deprec", t: "Depreciation", d: "Straight-line or double-declining balance.", f: [["c", "Cost", 10000], ["s", "Salvage value", 1000], ["l", "Life (years, up to 30)", 3], ["m", "Method", 0, "select", ["Straight-line", "Double-declining balance"]]],
    run: v => { need(v, "c", "s", "l"); if (!Number.isInteger(v.l) || v.l < 1 || v.l > 30) throw Error("Life must be a whole number from 1 to 30"); if (v.s > v.c || v.s < 0) throw Error("Salvage must be between 0 and the cost"); let bv = v.c; const rows = []; for (let y = 1; y <= v.l; y++) { const dep = v.m === 0 ? (v.c - v.s) / v.l : Math.min(bv * 2 / v.l, bv - v.s); bv -= dep; rows.push(["Year " + y, "Depreciation " + money(dep) + " · Book value " + money(bv)]); } return rows; } },
  { id: "convert", t: "Unit converter (all)", d: "90+ units: length, area, volume, mass, time, speed, pressure, energy…", f: [["x", "Value", 1], ["f", "From", 7, "select", UGROUPS], ["t", "To", 3, "select", UGROUPS]],
    run: v => { need(v, "x"); const A = UFLAT[v.f], B = UFLAT[v.t]; if (A.c !== B.c) throw Error("Pick two units of the same kind (" + A.c + " cannot convert to " + B.c + ")"); const out = fromBase(B.u, toBase(A.u, v.x)); return [[fmt(v.x, 8) + " " + A.n, fmt(out, 10) + " " + B.n]]; } },
  { id: "sheet", t: "Spreadsheet", d: "A 5 × 15 grid with formulas like =A1*2 and =SUM(A1:A5).", custom: p => {
    const COLS = "ABCDE", ROWS = 15; const sr = load("sheet", {}); let raw = {}; if (sr && typeof sr === "object") for (const k in sr) if (/^[A-E]\d{1,2}$/.test(k) && typeof sr[k] === "string") raw[k] = sr[k].slice(0, 200); const wrap = document.createElement("div"); wrap.className = "sheetwrap"; const tb = document.createElement("table"); tb.className = "sheet"; wrap.append(tb); p.append(wrap);
    const note = document.createElement("p"); note.className = "note"; note.textContent = "Type numbers, or formulas starting with =. Functions: SUM, AVG, MIN, MAX, COUNT on ranges (A1:A5), plus every calculator function. Saved on this device."; const clr = document.createElement("button"); clr.className = "copy"; clr.textContent = "Clear sheet"; clr.onclick = () => { raw = {}; save("sheet", raw); build(); }; p.append(clr, note);
    function build() { tb.innerHTML = ""; const hr = tb.insertRow(); hr.append(document.createElement("th")); [...COLS].forEach(c => { const th = document.createElement("th"); th.textContent = c; hr.append(th); });
      const cells = {}; for (let r = 1; r <= ROWS; r++) { const tr = tb.insertRow(), h = document.createElement("th"); h.textContent = r; tr.append(h); [...COLS].forEach(c => { const td = tr.insertCell(), k = c + r, inp = document.createElement("input"), cv = document.createElement("span"); inp.value = raw[k] || ""; inp.setAttribute("aria-label", "Cell " + k); inp.inputMode = "text"; inp.oninput = () => { raw[k] = inp.value; save("sheet", raw); upd(); }; cells[k] = cv; td.append(inp, cv); }); }
      const sr = tb.insertRow(), sh = document.createElement("th"); sh.textContent = "Σ"; sr.append(sh); const sums = {}; [...COLS].forEach(c => { const td = sr.insertCell(); sums[c] = td; });
      function upd() { const res = sheetCompute(raw); for (const k in cells) { const s = (raw[k] || "").trim(), x = res[k]; cells[k].textContent = s[0] === "=" && x ? (x.err ? "#ERR" : fmt(x.v, 6)) : x && x.err ? "#ERR" : ""; cells[k].title = x && x.err ? x.err : ""; cells[k].className = x && x.err ? "cv bad" : "cv"; } [...COLS].forEach(c => { let s = 0, any = false; for (let r = 1; r <= ROWS; r++) { const x = res[c + r]; if (x && !x.err) { s += x.v; any = true; } } sums[c].textContent = any ? fmt(s, 6) : ""; }); }
      upd(); } build(); } }
);
Object.assign(ICON, { formula: ["fx", 90], ineq: ["≷", 15], solve: ["x=", 175], ratio: ["∶", 230], integer: ["ℙ", 290], simple: ["%", 55], cashflow: ["NPV", 125], amort: ["▥", 35], deprec: ["↘", 5], convert: ["⇆", 105], sheet: ["▦", 320] });
Object.assign(HOW, {
  ineq: () => ["Find where the polynomial equals zero (its real roots)", "Test one point in each gap between roots to see if the polynomial is positive or negative there", "Keep the gaps that match the sign you asked for"],
  solve: () => ["The range is scanned for places where f(x) changes sign", "Each crossing is narrowed down by repeated halving (bisection) to about 9 digits", "Jumps like 1/x at 0 are rejected because f(x) is not near zero there"],
  cashflow: () => ["NPV = Σ cash flow ÷ (1 + rate)^period, starting at period 0", "IRR is the rate that makes NPV exactly 0 (found by halving)", "Payback is when the running total first turns positive"],
  ratio: v => ["A : B = C : D means A × D = B × C", "So the missing number is found by cross-multiplying and dividing"],
  integer: () => ["Divide by 2, 3, 5, 7… while it divides evenly to get the prime factors", "Divisor count = product of (exponent + 1); φ(n) = n × Π(1 − 1/p)"],
  reg: () => ["The data is transformed (for example ln y) so a straight line can be fitted by least squares", "r close to 1 or −1 means a strong fit; the model is then turned back into a, b (and c)"]
});
const TOOL_CAT = { formula: 5, loan: 0, save: 0, grow: 0, simple: 0, cashflow: 0, amort: 0, deprec: 0, biz: 0, vat: 0, paye: 0, fx: 0, quad: 1, poly: 1, sys: 1, ineq: 1, solve: 1, ratio: 1, matrix: 2, vec: 2, cplx: 2, stat: 3, reg: 3, dist: 3, sheet: 3, calc: 4, table: 4, graph: 4, integer: 5, base: 5, angle: 5, polar: 5, unit: 6, convert: 6, split: 7, pct: 7, bmi: 7, fuel: 7, date: 7 };
const CATS = [["Money & business", 40], ["Equations", 175], ["Matrix & vector", 60], ["Statistics & data", 210], ["Calculus & graphs", 20], ["Numbers & angles", 290], ["Convert", 120], ["Daily life", 330]];
