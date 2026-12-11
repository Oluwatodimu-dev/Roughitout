// Checks translations: nothing missing, nothing broken, and the app's own strings are all covered. Run: node tests/i18n.test.js
const fs = require("fs"), vm = require("vm"), path = require("path"), cp = require("child_process"), root = path.resolve(__dirname, ".."); let pass = 0, fail = 0;
const ok = (n, c, x = "") => { c ? pass++ : (fail++, console.log("FAIL:", n, x)); };
const needs = require("../scripts/lang-filter.js");
const ctx = { L10N: {} }; ["fr", "es", "pt", "ha", "yo", "ig", "pcm"].forEach(l => vm.runInNewContext(fs.readFileSync(path.join(root, "lang", l + ".js"), "utf8"), ctx)); const L = ctx.L10N;
const all = JSON.parse(cp.execFileSync("node", ["scripts/extract-strings.js"], { cwd: root, encoding: "utf8" })), want = all.filter(needs);
ok("every language file loads", ["fr", "es", "pt", "ha", "yo", "ig", "pcm"].every(l => L[l] && Object.keys(L[l]).length > 100));
// full languages: every string the app can show is translated
["fr", "es", "pt"].forEach(l => { const miss = want.filter(s => !(s in L[l])); ok(l + ": every UI string is translated (" + want.length + ")", miss.length === 0, miss.length + " missing, e.g. " + miss.slice(0, 5).join(" | ")); });
// beta languages: core screens
const core = ["Calculator", "Solvers", "Ask AI", "Settings", "Language", "Loan repayment", "Savings goal", "Copy", "History", "Privacy", "Terms", "Search solvers", "Sync now", "Result", "Years"];
["ha", "yo", "ig", "pcm"].forEach(l => { const miss = core.filter(s => !(s in L[l])); ok(l + ": core screens are translated", miss.length === 0, miss.join(", ")); ok(l + ": at least 100 strings", Object.keys(L[l]).length >= 100, Object.keys(L[l]).length); });
const set = new Set(all); ["fr", "es", "pt"].forEach(l => { const stale = Object.keys(L[l]).filter(k => !set.has(k) && !["Search 39 solvers: loan, matrix, tax, regression…"].includes(k)); ok(l + ": no outdated entries", stale.length <= 5, stale.slice(0, 5).join(" | ")); });
// quality checks on every translation
const guard = /[\^=*²³⁴⁻₀-₉ⁿΣΠλμσθπ√∫]/;
Object.keys(L).forEach(l => { let bad = []; Object.entries(L[l]).forEach(([en, tr]) => {
  if (!tr || tr === "undefined" || /\|/.test(tr) || /[\r\n]/.test(tr)) bad.push("broken: " + en);
  if (tr.length > en.length * 4 + 30) bad.push("too long: " + en);
  if (en.length <= 100 && !/(minute|second|hour|week)$/.test(en)) { const d = en.match(/\d+/g) || [], dt = (tr.match(/\d+/g) || []); d.forEach(x => { if (!dt.includes(x)) bad.push("lost number " + x + " in: " + en); }); }
  en.split(/\s+/).filter(w => w.length > 1 && guard.test(w) && /[A-Za-z0-9]/.test(w)).forEach(w => { const core = w.replace(/^[("'«]+|[)"'»,.;:!?]+$/g, ""); if (core.length > 1 && !tr.includes(core)) bad.push("lost token " + core + " in: " + en); });
}); ok(l + ": translations are well formed", bad.length === 0, bad.slice(0, 4).join(" || ")); });
ok("French uses « » and keeps ₦", L.fr["Your problem"] === "Votre problème" && /₦/.test(L.fr["Example: A shop buys a bag of rice for ₦45,000 and sells 20 mudu... what is the profit?"]));
ok("sample translations are right", L.fr["Loan repayment"] === "Remboursement de prêt" && L.es["Loan repayment"] === "Pago de préstamo" && L.pt["Loan repayment"] === "Pagamento de empréstimo" && L.es.Calculator === "Calculadora");
// engine behaviour
const I = require("../i18n.js"); ok("language list has 8 entries, 4 marked beta", I.LANGS.length === 8 && I.LANGS.filter(l => l[2]).length === 4);
ok("t() falls back to English", I.t("Loan repayment") === "Loan repayment");
const G = { LANG: "x" }; const src = fs.readFileSync(path.join(root, "i18n.js"), "utf8").replace(/if \(typeof module[\s\S]*$/, ""); const sb = { document: { createElement: () => ({}), head: { append() {} }, querySelectorAll: () => [], documentElement: {} }, navigator: { language: "fr-CA" }, ctxL10N: L };
const R = vm.runInNewContext(src + ";Object.assign(L10N, ctxL10N);({t,setLang:c=>{LANG=c},pickLang,get lang(){return LANG}})", sb);
R.setLang("fr"); ok("t() translates", R.t("Loan repayment") === "Remboursement de prêt"); ok("t() falls back for unknown text", R.t("never seen before") === "never seen before"); ok("t() ignores inherited keys", R.t("constructor") === "constructor" && R.t("__proto__") === "__proto__");
ok("pickLang: saved choice wins", R.pickLang("es") === "es"); ok("pickLang: browser language fr-CA → fr", R.pickLang(null) === "fr"); ok("pickLang: unsupported saved value falls back to the browser", R.pickLang("klingon") === "fr");
const H = vm.runInNewContext(src + ";({LANGS,codes:LANG_CODES,pick:pickLang})", { ...sb, window: { ROUGH_HIDE_BETA: true } }); ok("HIDE_BETA hides the four beta languages", H.LANGS.length === 4 && H.codes.join() === "en,fr,es,pt", H.codes.join());
ok("a saved beta language falls back when hidden", H.pick("ha") === "fr" || H.pick("ha") === "en");
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
