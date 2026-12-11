"use strict";
/* Rough It Out – screens (needs engine.js, tools.js, ask.js) */
const $ = id => document.getElementById(id);
const clockOffset = () => { const o = Number(localStorage.getItem("roughitout-clock")); return Number.isFinite(o) ? o : 0; };   // a phone with a wrong clock must not win every sync conflict: times are corrected by what the server says
const nowMs = () => Date.now() + clockOffset();
const save = (k, v) => { try { localStorage.setItem("roughitout-" + k, JSON.stringify(v)); localStorage.setItem("roughitout-ts-" + k, String(nowMs())); } catch (e) {} if (typeof window.onSaved === "function") window.onSaved(k); };
const load = (k, d) => { try { const v = localStorage.getItem("roughitout-" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
const DISP = [["NORM"], ["FIX", 2], ["FIX", 4], ["SCI", 3], ["SCI", 6], ["ENG"]], ANGLES = ["DEG", "RAD", "GRA"];
let expr = "", history = [], lastValue = null, sdMode = false, dmsMode = false, dispIdx = 0, page = "main";
function loadState() {   // saved data is validated: a corrupt value must never break the app
  const h = load("history", []), d = load("disp", 0), a = load("angle", "DEG"), v = load("vars", {});
  history = Array.isArray(h) ? h.filter(x => x && typeof x.e === "string" && typeof x.r === "string").map((x, i) => ({ ...x, id: typeof x.id === "string" ? x.id : "0-old" + i })).slice(0, 100) : [];
  dispIdx = Number.isInteger(d) && d >= 0 && d < DISP.length ? d : 0; angle = ANGLES.includes(a) ? a : "DEG";
  if (v && typeof v === "object") for (const k in variables) if (Number.isFinite(v[k])) variables[k] = v[k];
}
loadState();
const recents = () => { const r = load("recent", []); return Array.isArray(r) ? r.filter(x => typeof x === "string") : []; };

function fmtMain(n) {
  const [m, k] = DISP[dispIdx]; if (!isFinite(n)) return "–";
  if (m === "FIX") return n.toLocaleString("en-US", { minimumFractionDigits: k, maximumFractionDigits: k });
  if (m === "SCI") return n.toExponential(k).replace("e+", "e");
  if (m === "ENG") { if (n === 0) return "0"; const e = Math.floor(Math.log10(Math.abs(n)) / 3) * 3; return e === 0 ? fmt(n, 6) : fmt(n / Math.pow(10, e), 6) + "e" + e; }
  return fmt(n);
}
function renderVal(v) { if (dmsMode) return toDMS(v); if (sdMode) { const f = toFraction(v); if (f) return fracStr(f); } return fmtMain(v); }
const balanced = s => s + ")".repeat(Math.max(0, (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length));
function renderBadges() { const b = $("badges"); if (!b) return; const items = [angle]; if (dispIdx > 0) items.push(DISP[dispIdx].join(" ")); if (sdMode) items.push("S⇔D"); if (dmsMode) items.push("°′″"); if (variables.m) items.push("M"); b.innerHTML = ""; items.forEach(x => { const s = document.createElement("span"); s.textContent = x; b.append(s); }); }
let _mc = null;
function fitResult() {   // one measurement, no loop: scale the answer so it fits on a single line
  const r = $("result"); if (!r) return; r.style.fontSize = ""; if (r.classList.contains("err")) return;
  const avail = r.parentElement.clientWidth - 12; if (avail <= 0) return;   // calculator hidden: showCalc() and the resize observer call this again when it appears
  const cs = getComputedStyle(r), base = parseFloat(cs.fontSize) || 56; _mc = _mc || document.createElement("canvas").getContext("2d"); _mc.font = cs.fontWeight + " " + base + "px " + cs.fontFamily;
  const w = _mc.measureText(r.textContent).width; if (w > avail) r.style.fontSize = Math.max(16, Math.floor(base * avail / w)) + "px";
  if (r.scrollWidth > r.clientWidth + 1) r.style.fontSize = Math.max(16, Math.floor(parseFloat(r.style.fontSize || base) * r.clientWidth / r.scrollWidth) - 1) + "px";   // tabular figures are wider than the canvas measured: one correction from the real width (two measurements in total, never a loop)
}
function announce(msg) { const a = $("announce"); if (!a) return; a.textContent = ""; setTimeout(() => { a.textContent = msg; }, 50); }   // screen readers hear the answer on = and errors only, not every key
function show(res, isErr) { const r = $("result"); r.textContent = res; r.classList.toggle("err", !!isErr); $("expr").textContent = expr; renderBadges(); fitResult(); }
function refresh() { if (lastValue !== null && !$("result").classList.contains("err")) show(renderVal(lastValue)); }
function curVal() { if (expr) { try { return evaluate(balanced(expr)); } catch (e) { return null; } } return lastValue; }

/* ---------- Key pages ---------- */
const MAIN = [
  ["sin(", "sci"], ["cos(", "sci"], ["tan(", "sci"], ["ln(", "sci"], ["log(", "sci"],
  ["√(", "sci"], ["^", "sci"], ["(", "sci"], [")", "sci"], ["!", "sci"],
  ["C", "clr"], ["⌫", "clr"], ["%", "op"], ["÷", "op"], ["π", "sci"],
  ["7"], ["8"], ["9"], ["×", "op"], ["e", "sci"],
  ["4"], ["5"], ["6"], ["−", "op"], [",", "sci"],
  ["1"], ["2"], ["3"], ["+", "op"], ["1/x", "sci"],
  ["0"], ["."], ["EXP", "sci"], ["±", "op"], ["=", "eq"]
];
const FUNC = ["sinh(", "cosh(", "tanh(", "asin(", "acos(", "atan(", "asinh(", "acosh(", "atanh(", "x²", "x³", "x⁻¹", "∛(", "root(", "abs(", "nPr(", "nCr(", "gcd(", "lcm(", "mod(", "Int(", "Frac(", "floor(", "ceil(", "round(", "sign(", "Ran#", "RanInt(", "log(", "Ans", "10ˣ", "eˣ", "√(", "1/x", "EXP"].map(k => [k, "sci"]);
const MEM = ["M+", "M−", "MR", "MC", "Ans", "→A", "→B", "→C", "→D", "→X", "→Y", "→M", "A", "B", "C", "D", "X", "Y", "M", "CLR"].map((k, i) => [k, i < 5 ? "op" : i === 19 ? "clr" : "sci"]);
const INS = { "Ran#": "ran()", "Ans": "ans", "MR": "m", "10ˣ": "10^(", "eˣ": "e^(" };
const ENG = [["k 10³", "3"], ["M 10⁶", "6"], ["G 10⁹", "9"], ["T 10¹²", "12"], ["m 10⁻³", "-3"], ["µ 10⁻⁶", "-6"], ["n 10⁻⁹", "-9"], ["p 10⁻¹²", "-12"], ["f 10⁻¹⁵", "-15"], ["10ˣ", null]];
const PAGES = [["main", "Main"], ["func", "Func"], ["mem", "Mem"], ["eng", "Eng"], ["const", "Const"], ["hist", "History"]];
/* SPOKEN-START */
const SPOKEN = { "⌫": "Backspace", "÷": "Divide", "×": "Multiply", "−": "Minus", "+": "Plus", "=": "Equals", ".": "Decimal point", ",": "Comma", "(": "Open bracket", ")": "Close bracket", "^": "Power", "!": "Factorial", "%": "Percent", "±": "Change sign", "π": "Pi", "e": "Euler's number e", "1/x": "Reciprocal", "x²": "Square", "x³": "Cube", "x⁻¹": "Reciprocal", "EXP": "Times ten to the power", "C": "Clear", "√(": "Square root", "∛(": "Cube root", "sin(": "Sine", "cos(": "Cosine", "tan(": "Tangent", "asin(": "Inverse sine", "acos(": "Inverse cosine", "atan(": "Inverse tangent", "sinh(": "Hyperbolic sine", "cosh(": "Hyperbolic cosine", "tanh(": "Hyperbolic tangent", "asinh(": "Inverse hyperbolic sine", "acosh(": "Inverse hyperbolic cosine", "atanh(": "Inverse hyperbolic tangent", "ln(": "Natural logarithm", "log(": "Logarithm", "abs(": "Absolute value", "root(": "Root", "nPr(": "Permutations", "nCr(": "Combinations", "gcd(": "Greatest common divisor", "lcm(": "Least common multiple", "mod(": "Remainder", "Int(": "Integer part", "Frac(": "Fraction part", "floor(": "Round down", "ceil(": "Round up", "round(": "Round", "sign(": "Sign", "Ran#": "Random number", "RanInt(": "Random whole number", "Ans": "Previous answer", "10ˣ": "Ten to the power", "eˣ": "E to the power", "M+": "Add to memory", "M−": "Subtract from memory", "MR": "Recall memory", "MC": "Clear memory", "CLR": "Clear all variables", "k 10³": "Kilo, times ten to the three", "M 10⁶": "Mega, times ten to the six", "G 10⁹": "Giga, times ten to the nine", "T 10¹²": "Tera, times ten to the twelve", "m 10⁻³": "Milli, times ten to the minus three", "µ 10⁻⁶": "Micro, times ten to the minus six", "n 10⁻⁹": "Nano, times ten to the minus nine", "p 10⁻¹²": "Pico, times ten to the minus twelve", "f 10⁻¹⁵": "Femto, times ten to the minus fifteen" };
/* SPOKEN-END */
const spoken = k => t(SPOKEN[k] || k);
function btn(label, cls, fn, title) { const b = document.createElement("button"); b.textContent = label; b.className = cls || ""; b.onclick = fn; b.setAttribute("aria-label", title || spoken(label)); if (title) b.title = title; return b; }
function renderPages() {
  const el = $("pages"); el.innerHTML = "";
  PAGES.forEach(([id, name]) => { const b = btn(t(name), "", () => { page = id; renderPages(); renderPad(); }); b.setAttribute("aria-pressed", id === page); el.append(b); });
}
function renderPad() {
  const pad = $("pad"), info = $("pageinfo"); pad.innerHTML = ""; info.textContent = ""; $("history").hidden = page !== "hist"; pad.hidden = page === "hist";
  if (page === "const") { CONSTS.forEach(([s, name, val, unit]) => pad.append(btn(s, "sci", () => { begin(true); expr += "(" + val + ")"; info.textContent = name + " = " + val + " " + unit; live(); }, name))); info.textContent = t("Tap a constant to insert it (CODATA 2018 values)"); return; }
  if (page === "eng") { ENG.forEach(([k, pw]) => pad.append(btn(k, "sci", () => { begin(false); expr += pw === null ? "×10^(" : expSuffix(expr, pw); live(); }, spoken(k)))); info.textContent = t("Engineering prefixes: type 5 then k to get 5 × 10³"); return; }
  (page === "func" ? FUNC : page === "mem" ? MEM : MAIN).forEach(([k, c]) => pad.append(btn(k, c, () => press(k), page === "mem" && /^[A-DXYM]$/.test(k) ? t("Variable") + " " + k : page === "mem" && /^→/.test(k) ? t("Store in") + " " + k.slice(1) : undefined)));
  if (page === "mem") memInfo();
}
function memInfo() { renderBadges(); $("pageinfo").textContent = Object.keys(variables).map(k => k.toUpperCase() + " = " + fmt(variables[k], 6)).join("   "); }

/* ---------- Input ---------- */
let fresh = false;   // true right after "=": typing a number starts a new sum, typing an operator continues with the answer
const CONT = /^(\+|−|×|÷|\^|%|!|,|\)|1\/x|±|EXP|x²|x³|x⁻¹|⌫|=|M\+|M−|MC|MR|CLR|→.|C)$/;
function begin(isOperand) { if (fresh) { fresh = false; if (isOperand) expr = ""; } }
function press(k) {
  if (fresh) { fresh = false; if (!CONT.test(k)) expr = ""; }
  if (k === "C") { expr = ""; lastValue = null; return show("0"); }
  if (k === "⌫") { expr = expr.replace(/[a-z]+\($|[√∛]\($|.$/u, ""); return live(); }
  if (k === "=") return equals();
  if (k === "±") { expr = expr.startsWith("−(") && expr.endsWith(")") ? expr.slice(2, -1) : expr ? "−(" + expr + ")" : ""; return live(); }
  if (k === "1/x" || k === "x⁻¹" || k === "x²" || k === "x³") { const w = wrapLast(expr, k === "x²" ? "sq" : k === "x³" ? "cube" : "inv"); if (w !== null) { expr = w; live(); } return; }   // acts on the last number, like a Casio
  if (k === "EXP") { expr += expSuffix(expr, ""); return live(); }
  if (k === "e") { expr += /[\d.]$/.test(expr) ? "×e" : "e"; return live(); }   // "5" then e is 5×e, never the start of 5e3
  if (k === "CLR") { for (const n in variables) variables[n] = 0; save("vars", variables); return memInfo(); }
  if (k === "M+" || k === "M−") { const v = curVal(); if (v === null) return show(t("Enter a valid number first"), true); variables.m += k === "M+" ? v : -v; save("vars", variables); return memInfo(); }
  if (k === "MC") { variables.m = 0; save("vars", variables); return memInfo(); }
  if (k.startsWith("→")) { const v = curVal(); if (v === null) return show(t("Enter a valid number first"), true); variables[k.slice(1).toLowerCase()] = v; save("vars", variables); return memInfo(); }
  expr += INS[k] || (/^[A-DXYM]$/.test(k) ? k.toLowerCase() : k); live();
}
function live() {
  if (!expr) return show("0");
  if (/[\d.]e[+−-]?$/i.test(expr)) { $("expr").textContent = expr; return; }   // "5e" is waiting for its exponent
  try { const v = evaluate(balanced(expr)); lastValue = v; show(renderVal(v)); } catch (e) { $("expr").textContent = expr; }
}
function equals() {
  if (!expr) return;
  if (/[\d.]e[+−-]?$/i.test(expr)) return show(t("Incomplete expression"), true);
  try {
    const full = balanced(expr), v = evaluate(full);
    history.unshift({ id: nowMs() + "-" + Math.random().toString(36).slice(2, 6), e: full, r: renderVal(v) }); history = history.slice(0, 100); save("history", history);
    lastAns = v; lastValue = v; show(renderVal(v)); announce(t("Result") + " " + renderVal(v)); $("expr").textContent = full + " ="; expr = String(Number(v.toPrecision(12))); fresh = true; renderHistory();
  } catch (e) { show(t(e.message), true); announce(t(e.message)); }
}
const hdelState = () => { const d = load("hdel", null); return d && typeof d === "object" && Array.isArray(d.ids) ? { ids: d.ids.filter(x => typeof x === "string").slice(-300), clear: Number(d.clear) || 0 } : { ids: [], clear: 0 }; };
function deleteHistory(id) { const d = hdelState(); if (id) d.ids.push(id); else { d.clear = nowMs(); d.ids = []; } save("hdel", d); history = id ? history.filter(h => h.id !== id) : []; save("history", history); renderHistory(); }   // deletions are remembered so they stay deleted on every synced device
function renderHistory() {
  const ol = $("history"); ol.innerHTML = "";
  if (history.length) { const li = document.createElement("li"), cl = document.createElement("button"); cl.className = "hclear"; cl.textContent = t("Clear history"); cl.onclick = () => deleteHistory(null); li.append(cl); ol.append(li); }
  history.forEach(h => { const li = document.createElement("li"), sp = document.createElement("span"), x = document.createElement("button"); sp.className = "hbody"; sp.innerHTML = "<b></b>"; sp.firstChild.textContent = h.r; sp.append(h.e); sp.onclick = () => { expr = h.e; fresh = false; page = "main"; renderPages(); renderPad(); live(); };
    x.className = "hdel"; x.textContent = "✕"; x.setAttribute("aria-label", t("Delete") + " " + h.e); x.onclick = () => deleteHistory(h.id); li.append(sp, x); ol.append(li); });
  if (!history.length) { const li = document.createElement("li"); li.textContent = t("Your calculations will appear here."); ol.append(li); }
}
$("settings").addEventListener("click", ev => {
  const k = ev.target.dataset.k; if (!k) return;
  if (k === "angle") { angle = ANGLES[(ANGLES.indexOf(angle) + 1) % 3]; save("angle", angle); ev.target.textContent = angle; live(); }
  if (k === "disp") { dispIdx = (dispIdx + 1) % DISP.length; save("disp", dispIdx); ev.target.textContent = DISP[dispIdx].join(" "); refresh(); }
  if (k === "sd") { sdMode = !sdMode; if (sdMode) dmsMode = false; syncToggles(); refresh(); }
  if (k === "dms") { dmsMode = !dmsMode; if (dmsMode) sdMode = false; syncToggles(); refresh(); }
  if (k === "copy" && navigator.clipboard) { const s = $("result").textContent, comma = typeof DECIMAL_COMMA !== "undefined" && DECIMAL_COMMA; navigator.clipboard.writeText(comma ? s.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".") : s.replace(/,/g, "")); }   // copies a plain number, whatever the language's separators
});
function syncToggles() { document.querySelector('[data-k="sd"]').setAttribute("aria-pressed", sdMode); document.querySelector('[data-k="dms"]').setAttribute("aria-pressed", dmsMode); renderBadges(); }
let kbCalc = true;   // keyboard shortcuts belong to the calculator only while you are using it, not while you fill in a solver form
document.addEventListener("pointerdown", ev => { if (ev.target.closest && ev.target.closest("#calc")) kbCalc = true; else if (ev.target.closest && ev.target.closest("#tool .fields, #tool textarea, #tool input")) kbCalc = false; });
document.addEventListener("keydown", ev => {
  const tag = document.activeElement.tagName;
  if (!kbCalc || !$("calc") || $("calc").hidden || ev.ctrlKey || ev.metaKey || /INPUT|SELECT|TEXTAREA/.test(tag) || (tag === "BUTTON" && (ev.key === "Enter" || ev.key === " "))) return;   // a focused button handles its own Enter
  const k = ev.key;
  if (/^[0-9.()+^!%,]$/.test(k)) press(k);
  else if (k === "*") press("×"); else if (k === "/") { ev.preventDefault(); press("÷"); } else if (k === "-") press("−");
  else if (k === "Enter" || k === "=") { ev.preventDefault(); equals(); }
  else if (k === "Backspace") press("⌫"); else if (k === "Escape") press("C"); else if (k === "p") press("π");
});

/* ---------- Tabs, solver list and solver forms ---------- */
let currentView = null;
function refreshView() { if (currentView) currentView(); }
const errText = e => e && e.tpl ? fillTpl(t(e.tpl), (e.args || []).map(a => typeof a === "string" ? t(a) : a)) : t(e && e.message);
const wideQ = () => window.matchMedia("(min-width:820px)").matches;
const TAB_ICONS = {
  calc: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.5h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',
  list: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M7.5 12h9"/>',
  ask: '<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>'
};
function renderTabs(active) {
  const tabs = $("tabs"); tabs.innerHTML = "";
  [["calc", "Calculator"], ["list", "Solvers"], ["scan", "Scan"], ["ask", "Ask AI"]].forEach(([id, name]) => {
    const b = document.createElement("button"); b.innerHTML = '<i><svg viewBox="0 0 24 24" aria-hidden="true">' + TAB_ICONS[id] + "</svg></i><span></span>"; b.lastChild.textContent = t(name); if (id === active) b.setAttribute("aria-current", "page"); b.setAttribute("aria-label", t(name));
    b.onclick = () => id === "calc" ? showCalc() : id === "ask" ? openAsk() : id === "scan" ? openScan() : showList(); tabs.append(b);
  });
}
function showCalc() { currentView = showCalc; renderTabs("calc"); $("calc").hidden = false; setTimeout(fitResult, 0); $("tool").hidden = wideQ() ? false : true; if (wideQ() && !$("tool").innerHTML) showList(); }
let activeCat = -1;
function toolCard(tl) {
  const g = ICON[tl.id] || ["•", CATS[TOOL_CAT[tl.id]][1]], b = document.createElement("button"); b.innerHTML = "<i></i><b></b><small></small>"; b.firstChild.textContent = g[0]; b.firstChild.style.setProperty("--h", g[1]);
  b.children[1].textContent = t(tl.t); b.lastChild.textContent = t(tl.d); b.onclick = () => openTool(tl); return b;
}
function showList() {
  currentView = showList; renderTabs("list"); $("calc").hidden = !wideQ(); const p = $("tool"); p.hidden = false; p.className = "panel glass";
  p.innerHTML = '<input type="search" class="find"><div class="chips" role="tablist"></div><button class="feat"><i>AI</i><span><b></b><small></small></span></button><div id="recent"></div><div id="groups"></div>';
  const find = p.querySelector(".find"), chips = p.querySelector(".chips"), groups = $("groups"), recent = $("recent"), feat = p.querySelector(".feat");
  find.setAttribute("aria-label", t("Search solvers")); chips.setAttribute("aria-label", t("Categories")); feat.querySelector("b").textContent = t("Ask AI"); feat.querySelector("small").textContent = t("Scan a problem with your camera or type any word problem and get worked steps.");
  find.placeholder = t("Search solvers") + "…"; feat.onclick = openAsk;
  const draw = () => {
    const q = find.value.toLowerCase().trim(); chips.innerHTML = "";
    [["All", -1], ...CATS.map((c, i) => [c[0], i])].forEach(([name, i]) => { const b = document.createElement("button"); b.textContent = t(name); b.className = "chip"; b.setAttribute("aria-pressed", activeCat === i); b.onclick = () => { activeCat = i; draw(); }; chips.append(b); });
    groups.innerHTML = ""; recent.innerHTML = ""; const rec = recents().map(id => TOOLS.find(x => x.id === id)).filter(Boolean);
    if (!q && activeCat < 0 && rec.length) { recent.innerHTML = '<h3></h3><div class="picker recent"></div>'; recent.firstChild.textContent = t("Recently used"); rec.forEach(x => recent.lastChild.append(toolCard(x))); }
    CATS.forEach(([name], ci) => {
      if (activeCat >= 0 && activeCat !== ci) return; const list = TOOLS.filter(x => TOOL_CAT[x.id] === ci && (!q || (t(x.t) + " " + t(x.d) + " " + x.t + " " + t(name)).toLowerCase().includes(q))); if (!list.length) return;
      const h = document.createElement("h3"); h.innerHTML = "<span></span><small></small>"; h.firstChild.textContent = t(name); h.lastChild.textContent = list.length; const g = document.createElement("div"); g.className = "picker"; list.forEach(x => g.append(toolCard(x))); groups.append(h, g);
    });
    if (!groups.children.length) { const n = document.createElement("p"); n.className = "note"; n.textContent = t("No solver matches your search. Try Ask AI for anything else."); groups.append(n); }
  };
  find.oninput = draw; draw();
}
function openTool(tl) {
  currentView = () => openTool(tl); renderTabs("list"); $("calc").hidden = !wideQ(); const p = $("tool"); p.hidden = false; p.className = "panel glass tool"; p.innerHTML = "";
  const back = document.createElement("button"); back.className = "back"; back.textContent = t("← All solvers"); back.onclick = showList;
  const h = document.createElement("h2"); h.textContent = t(tl.t); const d = document.createElement("p"); d.textContent = t(tl.d); p.append(back, h, d); save("recent", [tl.id, ...recents().filter(x => x !== tl.id)].slice(0, 4));
  if (tl.custom) { tl.custom(p); return; }
  const inputs = {}, fields = document.createElement("div"); fields.className = "fields"; p.append(fields);
  tl.f.forEach(([id, label, def, type, opts]) => {
    const l = document.createElement("label"); l.textContent = t(label); l.htmlFor = "f-" + id; let inp;
    if (type === "select") { inp = document.createElement("select"); if (opts && !Array.isArray(opts)) { let i = 0; for (const g in opts) { const og = document.createElement("optgroup"); og.label = t(g); opts[g].forEach(n => og.append(new Option(t(n), i++))); inp.append(og); } } else (opts || UNITS.map(u => u[0])).forEach((n, i) => inp.add(new Option(t(n), i))); inp.value = def || 0; }
    else if (type === "area") { inp = document.createElement("textarea"); inp.rows = 4; inp.value = def; inp.spellcheck = false; }
    else { inp = document.createElement("input"); inp.type = type === "text" ? "text" : type || "number"; if (!type) { inp.step = "any"; inp.inputMode = "decimal"; } inp.value = def; }
    inp.id = "f-" + id; inputs[id] = [inp, type]; const fw = document.createElement("div"); fw.className = "field" + (type === "area" || type === "text" ? " wide" : ""); fw.append(l, inp); fields.append(fw);
  });
  if (tl.id === "fx") {
    const lb = document.createElement("button"); lb.className = "live"; lb.textContent = t("Get live rate"); const st = document.createElement("p"); st.className = "attr"; const credit = () => { const a = document.createElement("a"); a.href = "https://www.exchangerate-api.com"; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Rates By Exchange Rate API"; return a; };
    st.append(document.createTextNode(t("Needs internet.") + " "), credit());
    lb.onclick = async () => { const f = $("f-f").value.trim().toUpperCase(), o = $("f-o").value.trim().toUpperCase(); lb.disabled = true; try { const r = await liveRate(f, o); $("f-r").value = r.rate; st.textContent = t("Rate updated") + " " + r.when + (r.cached ? " (" + t("saved copy") + ")" : "") + ". " + t("Daily rates, so not for trading.") + " "; st.append(credit()); p.dispatchEvent(new Event("input")); } catch (e) { st.textContent = t(e.message); } lb.disabled = false; };
    p.append(lb, st);
  }
  const out = document.createElement("div"); out.setAttribute("aria-live", "polite"); p.append(out);
  const go = () => {
    const v = {}; for (const k in inputs) { const [inp, ty] = inputs[k]; v[k] = ty === "date" || ty === "text" || ty === "area" ? inp.value : ty === "select" ? +inp.value : parseFloat(inp.value); }
    out.innerHTML = ""; out.className = "";
    try {
      const rows = tl.run(v); const box = document.createElement("div"); box.className = "out"; let txt = t(tl.t) + "\n";
      rows.forEach(([a, b]) => { const r = document.createElement("div"), s = document.createElement("span"), bb = document.createElement("b"); s.textContent = t(a); bb.textContent = t(b); r.append(s, bb); box.append(r); txt += t(a) + ": " + t(b) + "\n"; });
      out.append(box); if (tl.draw) tl.draw(out, v);
      if (HOW[tl.id]) { try { const dt = document.createElement("details"); dt.className = "how"; dt.innerHTML = "<summary></summary><ol></ol>"; dt.firstChild.textContent = t("Show the steps"); HOW[tl.id](v).forEach(x => { const li = document.createElement("li"); li.textContent = t(x); dt.lastChild.append(li); }); out.append(dt); } catch (e) {} }
      const cp = document.createElement("button"); cp.className = "copy"; cp.textContent = t("Copy results"); cp.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(txt + "(" + t("estimate") + " – Rough It Out by Deevah Dev)"); cp.textContent = t("Copied"); }; out.append(cp);
      if (navigator.share) { const sh = document.createElement("button"); sh.className = "copy"; sh.textContent = t("Share"); sh.onclick = () => navigator.share({ title: t(tl.t), text: txt + "(" + t("estimate") + " – Rough It Out)" }).catch(() => {}); out.append(" ", sh); }
      const n = document.createElement("p"); n.className = "note"; n.textContent = (tl.note ? t(tl.note) + " " : "") + t("Estimate only, not financial, tax or medical advice."); out.append(n);
    } catch (e) { out.className = "msg"; out.textContent = errText(e); }
  };
  p.addEventListener("input", go); go();
}

/* ---------- Start ---------- */
function toast(msg, label, fn) { const box = $("toast"); box.innerHTML = ""; const s = document.createElement("span"); s.textContent = t(msg); box.append(s); if (label) { const b = document.createElement("button"); b.textContent = t(label); b.onclick = fn; box.append(b); } const x = document.createElement("button"); x.textContent = "✕"; x.setAttribute("aria-label", t("Dismiss")); x.onclick = () => { box.hidden = true; }; box.append(x); box.hidden = false; }
function init() {
  applyStatic(); $("angle").textContent = angle; $("disp").textContent = DISP[dispIdx].join(" "); $("angle").title = t("Angle unit: degrees, radians, gradians");
  renderPages(); renderPad(); renderHistory(); show("0");
  const wide = window.matchMedia("(min-width:820px)");
  (wide.matches ? showList : showCalc)(); if (window.ResizeObserver) new ResizeObserver(fitResult).observe($("calc")); else window.addEventListener("resize", fitResult);
  const route = () => { const h = location.hash.slice(1); if (h === "ask") openAsk(); else if (h === "solvers") showList(); else if (h === "calc") showCalc(); else if (h === "settings") openSettings(); };
  route(); window.addEventListener("hashchange", route); claimPurchase(); startAutoSync();
  if (wide.addEventListener) wide.addEventListener("change", e => (e.matches ? showList : showCalc)());
  $("settingsBtn").onclick = openSettings; $("ver").textContent = "Rough It Out v" + (window.ROUGH_VERSION || "dev") + " · © " + new Date().getFullYear();
}
const wantLang = pickLang(load("lang", null));
if (wantLang === "en") init(); else setLang(wantLang).then(init);
let deferred = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("install").hidden = false; });
$("install").onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("install").hidden = true; };
window.addEventListener("appinstalled", () => { $("install").hidden = true; });
let oopsShown = false, reports = 0; const oops = e => { if (!oopsShown) { oopsShown = true; toast("Something went wrong. Your saved data is safe.", "Reload", () => location.reload()); }
  if (load("report", false) === true && apiBase() && reports < 3) { reports++; const msg = String((e && (e.message || (e.reason && e.reason.message))) || "error").slice(0, 200); fetch(apiBase() + "/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({ v: window.ROUGH_VERSION || "dev", m: msg, s: String(e && e.filename || "").split("/").pop(), l: e && e.lineno || null, g: LANG }) }).catch(() => {}); } };   // opt-in only: the error text, app version and language. Never calculations or photos.
window.addEventListener("error", e => { if (!/ResizeObserver/.test(e.message || "")) oops(e); }); window.addEventListener("unhandledrejection", oops);
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {   // a new version waits until you tap Reload, so a page never mixes old and new files
  let userUpdate = false; navigator.serviceWorker.register("sw.js").then(reg => {
    const prompt = () => toast("A new version is ready.", "Reload", () => { userUpdate = true; if (reg.waiting) reg.waiting.postMessage("SKIP_WAITING"); else location.reload(); });
    if (reg.waiting && navigator.serviceWorker.controller) prompt(); reg.addEventListener("updatefound", () => { const w = reg.installing; if (w) w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) prompt(); }); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (userUpdate) location.reload(); });
}
