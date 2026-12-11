"use strict";
/* Rough It Out – "Ask AI": photo or text problem -> worked steps, via your own server (server/server.js). Also handles Pro codes. */
const URLRE = /^https?:\/\/[^\s<>"']+$/, apiLocked = () => URLRE.test(String(window.ROUGH_API_URL || "").trim());   // a release build pins the server address: a pasted address could otherwise receive photos and the Pro code
const apiBase = () => { if (apiLocked()) return String(window.ROUGH_API_URL).trim().replace(/\/+$/, ""); const raw = load("api", ""), u = String((typeof raw === "string" && raw) || "").trim().replace(/\/+$/, ""); return URLRE.test(u) ? u : ""; };
const inStoreApp = () => /^android-app:/.test(document.referrer || "") || !!window.Capacitor;   // store rules: no outside payment link inside the Play/App Store apps
const proCode = () => { const c = load("pro", ""); return typeof c === "string" && /^RIO\.[\w-]+\.[\w-]+$/.test(c.trim()) && c.length < 600 ? c.trim() : ""; };
const authHeaders = () => { const h = { "Content-Type": "application/json" }, c = proCode(); if (c) h["X-License"] = c; return h; };
let askImage = null, planSeq = 0;   // planSeq: a slow plan-status reply must never overwrite a newer count
function shrinkImage(file, max = 1280) {
  return new Promise((resolve, reject) => {
    if (!/^image\//.test(file.type || "image/")) return reject(Error(t("Please choose a photo (JPG, PNG, WebP or HEIC).")));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); const data = c.toDataURL("image/jpeg", 0.82); resolve({ media_type: "image/jpeg", data: data.split(",")[1], preview: data }); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(Error(t("That photo could not be read. Try a JPG or PNG, or take the photo again."))); };
    img.src = url;
  });
}
function turnstileToken() {   // optional human check (needs TURNSTILE_SITEKEY at build time and TURNSTILE_SECRET on the server); Pro users skip it
  const key = window.ROUGH_TURNSTILE_SITEKEY; if (!key || proCode()) return Promise.resolve("");
  return new Promise((ok, no) => {
    const go = () => { const box = document.createElement("div"); document.body.append(box); let done = false, id; const fin = (f, v) => { if (!done) { done = true; try { window.turnstile.remove(id); } catch (e) {} box.remove(); f(v); } };
      id = window.turnstile.render(box, { sitekey: key, execution: "execute", callback: tk => fin(ok, tk), "error-callback": () => fin(no, Error(t("The human check failed. Please try again."))), "timeout-callback": () => fin(no, Error(t("The human check failed. Please try again."))) }); window.turnstile.execute(id); setTimeout(() => fin(no, Error(t("The human check failed. Please try again."))), 20000); };
    if (window.turnstile) return go(); const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.onload = go; s.onerror = () => no(Error(t("The human check failed. Please try again."))); document.head.append(s);
  });
}
async function askServer(question, image, base, signal) {
  const tk = await turnstileToken(), hdrs = authHeaders(); if (tk) hdrs["X-Turnstile"] = tk;
  const res = await fetch(base + "/api/solve", { method: "POST", headers: hdrs, body: JSON.stringify({ question, image: image ? { media_type: image.media_type, data: image.data } : undefined }), signal });
  let j = {}; try { j = await res.json(); } catch (e) {}
  if (!res.ok) throw Object.assign(Error(j.error || "The AI service returned an error (" + res.status + ")."), { status: res.status, full: !!j.full, code: j.code });
  if (!j.answer) throw Error("The AI service sent an empty answer.");
  return j;
}
async function planStatus(base) {
  const res = await fetch(base + "/api/status", { headers: authHeaders() }); const j = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(Error(j.error || "Could not check your plan."), { status: res.status, code: j.code }); return j;
}
const planText = j => j.plan === "pro" ? t("Pro") + " · " + j.remaining + " / " + j.limit + " " + t("questions left today") + (j.expires ? " · " + t("code valid until") + " " + new Date(j.expires).toLocaleDateString() : "") : t("Free") + " · " + j.remaining + " / " + j.limit + " " + t("questions left today");
function upgradeLink() { if (inStoreApp()) return null; const u = window.ROUGH_PRO_URL; if (!/^https:\/\/[^\s<>"']+$/.test(u || "")) return null; const a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; a.className = "upgrade"; a.textContent = t("Upgrade to Pro"); return a; }
async function claimPurchase() {   // Paystack sends people back here with ?reference=...; swap it for their Pro code
  const q = new URLSearchParams(location.search), ref = q.get("reference") || q.get("trxref"), base = apiBase(); if (!ref || !base || !/^[\w.-]{3,100}$/.test(ref)) return;
  for (let i = 0; i < 8; i++) {
    try { const r = await fetch(base + "/api/claim?ref=" + encodeURIComponent(ref)); if (r.ok) { const j = await r.json(); save("pro", j.token); window.history.replaceState(null, "", location.pathname + "#ask"); toast("Pro unlocked. Thank you!"); openAsk(); return; } if (r.status !== 404) break; } catch (e) { break; }
    await new Promise(ok => setTimeout(ok, 2500));
  }
  toast("We could not confirm your payment yet. Your Pro code will be sent to you; or try again in a minute.");
}
async function attachAskPhoto(file) { try { askImage = await shrinkImage(file); const pv = $("ask-prev"); if (!pv) return; pv.innerHTML = ""; const im = document.createElement("img"); im.src = askImage.preview; im.alt = t("Your photo"); im.className = "prev"; pv.append(im); } catch (e) {} }
function openAsk() {
  currentView = openAsk; renderTabs("ask"); $("calc").hidden = !wideQ(); const p = $("tool"); p.hidden = false; p.className = "panel glass tool"; p.innerHTML = ""; askImage = null;
  const T = { back: t("← All solvers"), title: t("Ask AI"), sub: t("Photograph a problem or type it. You get worked steps and a clear answer."), q: t("Your problem"), ph: t("Example: A shop buys a bag of rice for ₦45,000 and sells 20 mudu... what is the profit?"), cam: t("Scan with camera"), up: t("Upload photo"), go: t("Solve it"), sum: t("Pro code and server settings"), pro: t("Pro code (optional)"), srv: t("AI server address"), fine: t("Your problem and photo are sent to this server, which asks the AI model for the answer. Nothing is saved on the server."), notice: t("Do not photograph ID cards, bank details or other people."), note: t("AI can make mistakes. Check important results. Not financial, tax, legal or medical advice.") };
  p.innerHTML = `<button class="back"></button><h2></h2><p></p><p class="attr" id="ask-plan"></p>
  <label for="ask-q"></label><textarea id="ask-q" rows="4" maxlength="2000"></textarea>
  <div class="askrow"><label class="filebtn"><span></span><input id="ask-cam" type="file" accept="image/*" capture="environment" hidden></label><label class="filebtn"><span></span><input id="ask-file" type="file" accept="image/*" hidden></label></div>
  <p class="attr" id="ask-notice"></p><div id="ask-prev"></div><button class="go" id="ask-go"></button><div id="ask-out" aria-live="polite"></div>
  <details class="how" id="ask-set"><summary></summary><label for="ask-pro"></label><input id="ask-pro" type="text" autocomplete="off" spellcheck="false" placeholder="RIO.…"><div id="ask-up"></div><label for="ask-url"></label><input id="ask-url" type="url" placeholder="https://your-server.example.com"><p class="attr"></p></details>
  <p class="note"></p>`;
  { const q = s => p.querySelector(s); q(".back").textContent = T.back; q("h2").textContent = T.title; q("h2 + p").textContent = T.sub; q('label[for="ask-q"]').textContent = T.q; q("#ask-q").placeholder = T.ph; const fb = p.querySelectorAll(".filebtn span"); fb[0].textContent = T.cam; fb[1].textContent = T.up; q("#ask-go").textContent = T.go; q("#ask-set summary").textContent = T.sum; q('label[for="ask-pro"]').textContent = T.pro; q('label[for="ask-url"]').textContent = T.srv; q("#ask-set .attr").textContent = T.fine; q("p.note").textContent = T.note; q("#ask-notice").textContent = T.notice; }
  p.querySelector(".back").onclick = showList; $("ask-url").value = load("api", "") || window.ROUGH_API_URL || ""; $("ask-pro").value = proCode();
  if (apiLocked()) { $("ask-url").hidden = true; p.querySelector('label[for="ask-url"]').hidden = true; }
  const up = upgradeLink(); if (up) $("ask-up").append(up);
  const say = (txt, cls, withUpgrade) => { const out = $("ask-out"); out.innerHTML = ""; const m = document.createElement("p"); m.className = cls; m.textContent = txt; out.append(m); if (withUpgrade) { const u2 = upgradeLink(); if (u2) out.append(u2); } };
  const refreshPlan = async () => { const base = apiBase(), el = $("ask-plan"), mine = ++planSeq; if (!base || navigator.onLine === false) { el.textContent = ""; return; } try { const s = await planStatus(base); if (mine === planSeq) el.textContent = planText(s); } catch (e) { if (mine !== planSeq) return; el.textContent = ""; if (e.status === 401) say(t(e.message), "msg", true); } };
  $("ask-url").onchange = e => { if (!apiLocked()) { save("api", e.target.value.trim()); refreshPlan(); } };
  $("ask-pro").onchange = e => { const v = e.target.value.trim(); save("pro", v); if (v && !proCode()) say(t("That does not look like a Pro code. It starts with RIO."), "msg"); else { $("ask-out").innerHTML = ""; refreshPlan(); } };
  if (!apiBase()) { $("ask-set").open = true; say(t("AI is not connected yet. Add your server address below (see server/README.md for the 10-minute setup)."), "msg"); } else refreshPlan();
  const pick = async e => { const f = e.target.files[0]; if (!f) return; try { askImage = await shrinkImage(f); $("ask-prev").innerHTML = ""; const im = document.createElement("img"); im.src = askImage.preview; im.alt = "Your photo"; im.className = "prev"; const rm = document.createElement("button"); rm.className = "copy"; rm.textContent = t("Remove photo"); rm.onclick = () => { askImage = null; $("ask-prev").innerHTML = ""; }; $("ask-prev").append(im, rm); } catch (err) { say(err.message, "msg"); } };
  $("ask-cam").onchange = pick; $("ask-file").onchange = pick;
  $("ask-go").onclick = async () => {
    const out = $("ask-out"), q = $("ask-q").value.trim(), base = apiBase(); out.innerHTML = "";
    if (!q && !askImage) return say(t("Type a problem or add a photo first."), "msg");
    if (!base) { $("ask-set").open = true; return say(t("AI is not connected yet. Add your server address below."), "msg"); }
    if (navigator.onLine === false) return say(t("You are offline. The calculator and solvers still work; Ask AI needs internet."), "msg");
    const btn = $("ask-go"); btn.disabled = true; btn.textContent = t("Working it out…"); const ac = new AbortController(), to = setTimeout(() => ac.abort(), 90000), wake = setTimeout(() => { btn.textContent = t("Still working… the server may be waking up"); }, 8000);
    try {
      const j = await askServer(q, askImage, base, ac.signal), a = j.answer; out.innerHTML = ""; const box = document.createElement("div"); box.className = "ai-answer"; box.textContent = a; out.append(box);
      const cp = document.createElement("button"); cp.className = "copy"; cp.textContent = t("Copy answer"); cp.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(a + "\n(AI answer from Rough It Out by Deevah Dev. Check important results.)"); cp.textContent = t("Copied"); }; out.append(cp);
      if (typeof j.remaining === "number") { planSeq++; $("ask-plan").textContent = planText({ plan: j.plan, remaining: j.remaining, limit: j.limit }); }
    } catch (e) { say(t(e.name === "AbortError" ? "That took too long. Try again with a clearer, smaller photo." : /Failed to fetch|NetworkError|Load failed/.test(e.message) ? "Could not reach the AI server. Check the address in Server settings and your connection." : e.message), "msg", e.status === 429 && e.full || e.status === 401); }
    clearTimeout(to); clearTimeout(wake); btn.disabled = false; btn.textContent = t("Solve it");
  };
}
