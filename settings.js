"use strict";
/* Rough It Out – Settings: language, private sync, your data. */
const SYNC_KEYS = ["history", "hdel", "vars", "angle", "disp", "recent", "sheet", "pro", "lang"], QUIET_KEYS = ["recent"];   // opening a solver must not cause a network write
const syncState = () => { const s = load("sync", null); return s && typeof s === "object" && typeof s.key === "string" && RIOSync.normKey(s.key) ? s : null; };
function collectSyncData() {
  const d = {}; SYNC_KEYS.forEach(k => { try { const raw = localStorage.getItem("roughitout-" + k); if (raw === null) return; d[k] = { t: +localStorage.getItem("roughitout-ts-" + k) || 1, v: JSON.parse(raw) }; } catch (e) {} }); return d;
}
function applySyncData(merged) {
  let changed = false;
  SYNC_KEYS.forEach(k => { const m = merged[k]; if (!m || typeof m.t !== "number" || !isFinite(m.t)) return; if (k === "lang" && !LANG_CODES.includes(m.v)) return; let nv; try { nv = JSON.stringify(m.v); } catch (e) { return; } if (typeof nv !== "string" || nv.length > 100000) return;
    try { if (localStorage.getItem("roughitout-" + k) !== nv) { localStorage.setItem("roughitout-" + k, nv); changed = true; } localStorage.setItem("roughitout-ts-" + k, String(m.t)); } catch (e) {} });
  if (changed) { loadState(); renderHistory(); $("angle").textContent = angle; $("disp").textContent = DISP[dispIdx].join(" "); live(); const lg = load("lang", "en"); if (lg !== LANG) changeLang(lg, false); }
  return changed;
}
let syncing = false, syncTimer = null, syncErr = "";
async function doSync() {
  const st = syncState(), base = apiBase(); if (!st || !base || syncing || navigator.onLine === false) return null; syncing = true;
  try { const r = await RIOSync.run({ base, key: st.key, local: collectSyncData(), version: st.version || 0 }); if (Number.isFinite(r.clockOffset)) { try { localStorage.setItem("roughitout-clock", String(Math.round(r.clockOffset))); } catch (e) {} } if (r.remoteChanged) applySyncData(r.merged); try { localStorage.setItem("roughitout-sync", JSON.stringify({ key: st.key, version: r.version, last: Date.now() })); } catch (e) {} syncErr = ""; return r; }
  catch (e) { syncErr = e.message; throw e; } finally { syncing = false; }
}
window.onSaved = k => { if (SYNC_KEYS.includes(k) && !QUIET_KEYS.includes(k) && syncState()) { clearTimeout(syncTimer); syncTimer = setTimeout(() => doSync().catch(() => {}), 60000); } };   // at most one write a minute, however much you tap
function startAutoSync() {
  if (syncState()) setTimeout(() => doSync().catch(() => {}), 1500);
  document.addEventListener("visibilitychange", () => { const s = syncState(); if (document.visibilityState === "visible" && s && Date.now() - (s.last || 0) > 60000) doSync().catch(() => {}); });
}
async function changeLang(code, persist = true) {
  await setLang(code); if (persist) save("lang", LANG);
  $("angle").title = t("Angle unit: degrees, radians, gradians"); renderTabs("settings"); renderPages(); renderPad(); renderHistory(); live(); refreshView();
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
function download(name, text) { const a = el("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function openSettings() {
  currentView = openSettings; renderTabs("settings"); $("calc").hidden = !wideQ(); const p = $("tool"); p.hidden = false; p.className = "panel tool settings"; p.innerHTML = "";
  const back = el("button", "back", t("← All solvers")); back.onclick = showList; p.append(back, el("h2", "", t("Settings")));
  // --- language
  p.append(el("h3", "", t("Language")));
  const sel = el("select"); sel.id = "set-lang"; sel.setAttribute("aria-label", t("Language")); LANGS.forEach(([c, n, beta]) => { const o = new Option(n + (beta ? " (beta)" : ""), c); sel.append(o); }); sel.value = LANG; sel.onchange = () => changeLang(sel.value); p.append(sel);
  p.append(el("p", "attr", t("Beta languages were translated without a native-speaker review. Tell us what to fix. Anything not yet translated shows in English.")));
  // --- sync
  p.append(el("h3", "", t("Sync across devices")));
  const box = el("div"); box.id = "sync-box"; p.append(box); renderSync(box);
  // --- data
  p.append(el("h3", "", t("Your data on this device")));
  const row = el("div", "askrow"), ex = el("button", "copy", t("Export")), im = el("label", "filebtn", t("Import")), file = el("input"); file.type = "file"; file.accept = "application/json,.json"; file.hidden = true; im.append(file); row.append(ex, im); p.append(row);
  const msg = el("p", "attr"); msg.id = "data-msg"; p.append(msg);
  ex.onclick = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("roughitout-") && !/^roughitout-(ts-.*|sync|fx-.*|pro|clock)$/.test(k)) o[k] = localStorage.getItem(k); } download("rough-it-out-backup.json", JSON.stringify({ app: "Rough It Out", version: 1, exported: new Date().toISOString(), data: o }, null, 1)); msg.textContent = t("Backup saved. It does not include your sync key."); };
  file.onchange = async () => { try { const j = JSON.parse(await file.files[0].text()); if (!j || j.app !== "Rough It Out" || typeof j.data !== "object") throw Error(); let n = 0; Object.keys(j.data).forEach(k => { const key = k.replace(/^roughitout-/, ""); if (SYNC_KEYS.includes(key) && key !== "pro" && typeof j.data[k] === "string" && j.data[k].length < 100000) { try { JSON.parse(j.data[k]); localStorage.setItem(k, j.data[k]); localStorage.setItem("roughitout-ts-" + key, String(Date.now())); n++; } catch (e) {} } }); loadState(); renderHistory(); live(); const lg = load("lang", "en"); if (lg !== LANG) await changeLang(lg, false); msg.textContent = t("Imported") + " " + n; } catch (e) { msg.textContent = t("That file is not a Rough It Out backup."); } };
  const wipe = el("button", "copy danger", t("Erase everything on this device")); wipe.onclick = () => { if (confirm(t("Erase your history, memory, settings and sync key from this device? Your cloud copy (if any) is not deleted."))) { Object.keys(localStorage).filter(k => k.startsWith("roughitout-")).forEach(k => localStorage.removeItem(k)); location.hash = ""; location.reload(); } }; p.append(wipe);
  if (apiBase()) { p.append(el("h3", "", t("Help improve the app"))); const lab = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.id = "report-opt"; cb.checked = load("report", false) === true; cb.onchange = () => save("report", cb.checked); lab.append(cb, document.createTextNode(" " + t("Send anonymous error reports"))); p.append(lab, el("p", "attr", t("Only the error text, the app version and your language are sent. Never your calculations, history or photos."))); }
  p.append(el("h3", "", t("About"))); { const card = el("div", "aboutcard"), im = el("img"); im.src = "brand/logo-clean.webp"; im.alt = "Rough It Out"; im.width = 300; im.height = 183; card.append(im); p.append(card); }
  if (/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(window.ROUGH_CONTACT || "")) { const fb = el("a", "copy", t("Send feedback or report a mistake")); fb.id = "feedback"; fb.href = "mailto:" + window.ROUGH_CONTACT + "?subject=" + encodeURIComponent("Rough It Out feedback (v1.0)"); p.append(fb); }
  const ab = el("p", "attr"); ab.append(document.createTextNode("Rough It Out v1.0 · " + t("Built by") + " Deevah Dev · ")); [["legal/privacy.html", t("Privacy")], ["legal/terms.html", t("Terms")]].forEach(([h, n], i) => { const a = el("a", "", n); a.href = h; a.target = "_blank"; a.rel = "noopener"; if (i) ab.append(document.createTextNode(" · ")); ab.append(a); }); p.append(ab);
}
function renderSync(box) {
  box.innerHTML = ""; const st = syncState(), base = apiBase(), say = (m, cls) => { const s = el("p", cls || "attr", m); s.id = "sync-msg"; const old = box.querySelector("#sync-msg"); if (old) old.remove(); box.append(s); };
  if (!base) { box.append(el("p", "attr", t("Sync needs the Rough It Out server. Add its address under Ask AI → Pro code and server settings."))); return; }
  if (!st) {
    box.append(el("p", "attr", t("Keep your history, memory, spreadsheet and settings on all your devices. Your data is encrypted on this device with a recovery key only you hold. The server stores scrambled data it cannot read.")));
    const row = el("div", "askrow"), on = el("button", "copy", t("Turn on sync")); on.id = "sync-on"; const link = el("button", "copy", t("I already have a key")); link.id = "sync-link"; row.append(on, link); box.append(row);
    on.onclick = () => { const key = RIOSync.genKey(); box.innerHTML = ""; box.append(el("p", "attr", t("Your recovery key. Write it down or save it somewhere safe:")));
      const k = el("code", "synckey", key); k.id = "sync-key"; box.append(k); box.append(el("p", "msg", t("If you lose this key, your cloud copy cannot be recovered. Nobody, including us, can reset it.")));
      const r2 = el("div", "askrow"), cp = el("button", "copy", t("Copy")), dl = el("button", "copy", t("Download")); cp.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(key); cp.textContent = t("Copied"); }; dl.onclick = () => download("rough-it-out-recovery-key.txt", "Rough It Out recovery key\n" + key + "\nKeep this safe. Anyone with it can read your synced data.\n"); r2.append(cp, dl); box.append(r2);
      const lab = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.id = "sync-saved"; lab.append(cb, document.createTextNode(" " + t("I have saved my recovery key"))); box.append(lab);
      const go = el("button", "go", t("Start syncing")); go.id = "sync-go"; go.disabled = true; cb.onchange = () => { go.disabled = !cb.checked; }; box.append(go);
      go.onclick = async () => { go.disabled = true; try { localStorage.setItem("roughitout-sync", JSON.stringify({ key: RIOSync.canon(key), version: 0, last: 0 })); await doSync(); renderSync(box); say(t("Sync is on."), "attr ok"); } catch (e) { localStorage.removeItem("roughitout-sync"); go.disabled = false; say(t(e.message), "msg"); } }; };
    link.onclick = () => { box.innerHTML = ""; const lab = el("label", "", t("Recovery key from your other device")); lab.htmlFor = "sync-input"; const inp = el("input"); inp.id = "sync-input"; inp.type = "text"; inp.autocomplete = "off"; inp.spellcheck = false; inp.placeholder = "ABCD-EFGH-IJKL-MNOP-QRST-UVWX-YZ23"; const go = el("button", "go", t("Link this device")); go.id = "sync-link-go"; box.append(lab, inp, go);
      go.onclick = async () => { const kp = RIOSync.keyProblem(inp.value); if (kp) return say(kp === "checksum" ? t("That recovery key has a typing mistake. Check it and try again.") : t("That recovery key is not valid. It has 28 letters and numbers."), "msg"); const k = RIOSync.canon(inp.value); go.disabled = true; try { if (!(await RIOSync.exists({ base, key: k }))) { go.disabled = false; return say(t("No cloud copy found for that key. Check it for typing mistakes."), "msg"); } localStorage.setItem("roughitout-sync", JSON.stringify({ key: k, version: 0, last: 0 })); await doSync(); renderSync(box); say(t("Linked. Your data from the other device is here."), "attr ok"); } catch (e) { localStorage.removeItem("roughitout-sync"); go.disabled = false; say(t(e.message), "msg"); } }; };
    return;
  }
  const status = el("p", "attr ok", t("Sync is on.") + (st.last ? " " + t("Last synced") + " " + new Date(st.last).toLocaleString() : "")); status.id = "sync-status"; box.append(status);
  if (syncErr) box.append(el("p", "msg", t(syncErr)));
  const row = el("div", "askrow"), now = el("button", "copy", t("Sync now")); now.id = "sync-now", row.append(now); const show = el("button", "copy", t("Show recovery key")); show.id = "sync-show"; const off = el("button", "copy", t("Turn off on this device")); off.id = "sync-off"; row.append(show, off); box.append(row);
  const del = el("button", "copy danger", t("Delete my cloud copy")); del.id = "sync-del"; box.append(del);
  now.onclick = async () => { now.disabled = true; try { await doSync(); renderSync(box); say(t("Synced."), "attr ok"); } catch (e) { renderSync(box); say(t(e.message), "msg"); } };
  show.onclick = () => { const k = el("code", "synckey", st.key.match(/.{1,4}/g).join("-")); k.id = "sync-key"; show.replaceWith(k); };
  off.onclick = () => { if (!confirm(t("Turn off sync on this device? Make sure you have saved your recovery key: this device is the only place it is stored."))) return; localStorage.removeItem("roughitout-sync"); renderSync(box); say(t("Sync is off on this device. Your cloud copy still exists.")); };
  del.onclick = async () => { if (!confirm(t("Delete the encrypted cloud copy? Devices keep their own data."))) return; try { await RIOSync.remove({ base, key: st.key }); localStorage.removeItem("roughitout-sync"); renderSync(box); say(t("Cloud copy deleted."), "attr ok"); } catch (e) { say(t(e.message), "msg"); } };
}
