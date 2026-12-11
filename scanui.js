"use strict";
/* Rough It Out – "Scan a sum": photograph a PRINTED calculation, read it offline, send it to the calculator. */
let scanBusy = false;
async function loadBitmap(file) {
  if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) {} }
  return new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(file); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(Error("That photo could not be read. Try a JPG or PNG, or take the photo again.")); }; im.src = u; });
}
function drawScan(canvas, bmp, result, pick) {
  const max = 640, s = Math.min(1, max / Math.max(bmp.width, bmp.height)); canvas.width = Math.round(bmp.width * s); canvas.height = Math.round(bmp.height * s); const g = canvas.getContext("2d"); g.save(); g.translate(canvas.width / 2, canvas.height / 2); g.rotate(-(result.angle || 0)); g.translate(-canvas.width / 2, -canvas.height / 2); g.drawImage(bmp, 0, 0, canvas.width, canvas.height); g.restore();   // show the photo straightened, the same way the scanner saw it
  result.lines.forEach((L, li) => L.glyphs.forEach(q => { g.lineWidth = li === pick ? 3 : 1.5; g.strokeStyle = q.p >= 0.85 ? "#2ecc71" : q.p >= 0.6 ? "#f5a623" : "#ff5c5c"; g.globalAlpha = li === pick ? 1 : 0.45; g.strokeRect(q.box[0] * s, q.box[1] * s, (q.box[2] - q.box[0]) * s, (q.box[3] - q.box[1]) * s); })); g.globalAlpha = 1;
}
function openScan() {
  currentView = openScan; renderTabs("scan"); $("calc").hidden = !wideQ(); const p = $("tool"); p.hidden = false; p.className = "panel glass tool"; p.innerHTML = "";
  const e = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt !== undefined) x.textContent = txt; return x; };
  const back = e("button", "back", "← " + t("Calculator")); back.onclick = showCalc; p.append(back, e("h2", "", t("Scan a sum")), e("p", "", t("Point the camera at a printed calculation. It works offline: nothing leaves your phone.")), e("p", "attr", t("Handwriting and word problems: use Ask AI.")));
  const row = e("div", "askrow"), cam = e("label", "filebtn"), up = e("label", "filebtn"), ci = e("input"), ui = e("input"); ci.type = ui.type = "file"; ci.accept = ui.accept = "image/*"; ci.capture = "environment"; ci.hidden = ui.hidden = true; ci.id = "scan-cam"; ui.id = "scan-file";
  cam.append(e("span", "", t("Take photo")), ci); up.append(e("span", "", t("Choose photo")), ui); row.append(cam, up); p.append(row);
  const out = e("div"); out.id = "scan-out"; out.setAttribute("aria-live", "polite"); p.append(out);
  const go = async file => {
    if (!file || scanBusy) return; scanBusy = true; out.innerHTML = ""; out.append(e("p", "attr", t("Scanning…")));
    try {
      if (!(await RIOScan.ready())) throw Error(t("The scanner could not start. Please reload."));
      const bmp = await loadBitmap(file), cv = e("canvas", "plot"); cv.id = "scan-canvas"; const w0 = bmp.width, h0 = bmp.height, k = Math.min(1, 1600 / Math.max(w0, h0)), tmp = document.createElement("canvas"); tmp.width = Math.round(w0 * k); tmp.height = Math.round(h0 * k); const tg = tmp.getContext("2d", { willReadFrequently: true }); tg.drawImage(bmp, 0, 0, tmp.width, tmp.height);
      const img = tg.getImageData(0, 0, tmp.width, tmp.height), res = RIOScan.scanGray(RIOScan.toGray(img.data, tmp.width, tmp.height)); out.innerHTML = "";
      if (!res.lines.length) { out.append(e("p", "msg", t("No text found. Try a closer, brighter, straighter photo."))); return; }
      let pick = 0; const lineBox = e("div"), txt = e("input"), val = e("p", "attr"), btns = e("div", "askrow"), use = e("button", "go", t("Use in calculator")), ask = e("button", "copy", t("Ask AI instead")); txt.id = "scan-text"; txt.type = "text"; txt.spellcheck = false; txt.autocomplete = "off"; use.id = "scan-use";
      const fix = s => s.replace(/=+$/, ""), showVal = () => { try { val.textContent = "= " + fmt(evaluate(fix(txt.value)), 10); val.className = "attr ok"; } catch (er) { val.textContent = t(er.message); val.className = "attr"; } };
      const choose = i => { pick = i; txt.value = res.lines[i].text; drawScan(cv, bmp, res, i); showVal(); };
      out.append(cv); if (res.lines.length > 1) { out.append(e("p", "attr", t("Several lines found. Pick one:"))); res.lines.forEach((L, i) => { const b = e("button", "chip", L.text); b.onclick = () => choose(i); lineBox.append(b); }); lineBox.className = "chips"; out.append(lineBox); }
      const lab = e("label", "", t("Recognised text (fix any mistakes)")); lab.htmlFor = "scan-text"; out.append(lab, txt, val); btns.append(use, ask); out.append(btns); out.append(e("p", "note", t("Red and orange boxes are characters the scanner is less sure about. Always check the numbers.")));
      txt.oninput = showVal; use.onclick = () => { expr = fix(txt.value); fresh = false; showCalc(); live(); }; ask.onclick = () => { openAsk(); if (typeof attachAskPhoto === "function") attachAskPhoto(file); }; ask.hidden = !apiBase();
      choose(0);
    } catch (er) { out.innerHTML = ""; out.append(e("p", "msg", t(er.message) || t("The scanner could not start. Please reload."))); } finally { scanBusy = false; }
  };
  ci.onchange = () => go(ci.files[0]); ui.onchange = () => go(ui.files[0]);
}
