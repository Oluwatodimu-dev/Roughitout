// Lists every English string that can be translated. Run: node scripts/extract-strings.js > lang/_strings.json
const fs = require("fs"), vm = require("vm"), path = require("path"), root = path.resolve(__dirname, "..");
const rd = f => fs.readFileSync(path.join(root, f), "utf8");
const ctx = { document: { getElementById: () => ({}), querySelector: () => ({ addEventListener() {} }), addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} }, console, fetch: () => {}, Date };
const E = vm.runInNewContext(rd("engine.js") + "\n" + rd("tools.js") + "\n" + rd("tools2.js") + ";({TOOLS,CATS,UNITS,UGROUPS,CONSTS})", ctx);
const S = new Set(); const add = s => { if (typeof s === "string" && s.trim() && /[A-Za-z]/.test(s)) S.add(s); };
E.CATS.forEach(c => add(c[0])); E.CONSTS.forEach(c => add(c[1])); E.UNITS.forEach(u => add(u[0]));
Object.values(E.UGROUPS).forEach(l => l.forEach(add)); Object.keys(E.UGROUPS).forEach(add);
const wordy = s => /^[A-Za-zÀ-ž][A-Za-z ,'’()/·.+−-]{1,70}$/.test(s) && !/\d/.test(s);
E.TOOLS.forEach(t => {
  add(t.t); add(t.d); add(t.note);
  (t.f || []).forEach(([id, label, def, type, opts]) => { add(label); if (opts) (Array.isArray(opts) ? opts : []).forEach(add); });
  if (!t.run) return;
  // run with defaults, and again with every option of each select, to collect result labels
  const base = {}; (t.f || []).forEach(([id, , def, type]) => { base[id] = type === "text" || type === "area" || type === "date" ? def : type === "select" ? (def || 0) : Number(def); });
  const variants = [base]; (t.f || []).forEach(([id, , , type, opts]) => { if (type === "select" && Array.isArray(opts)) opts.forEach((_, i) => variants.push({ ...base, [id]: i })); });
  variants.forEach(v => { try { t.run(v).forEach(([a, b]) => { add(a); if (typeof b === "string" && wordy(b)) add(b); }); } catch (e) { add(e.message); } });
});
// fixed messages written as plain strings in the code
["engine.js", "tools.js", "tools2.js", "ask.js", "settings.js", "sync.js", "scanui.js", "calculator.js", "i18n.js"].forEach(f => { const s = rd(f);
  for (const m of s.matchAll(/Error\("([^"\\]*(?:\\.[^"\\]*)*)"\)/g)) add(m[1].replace(/\\"/g, '"'));
  for (const m of s.matchAll(/\bt\("([^"\\]*(?:\\.[^"\\]*)*)"\)/g)) add(m[1].replace(/\\"/g, '"'));
  for (const m of s.matchAll(/vErr\("([^"\\]*(?:\\.[^"\\]*)*)"/g)) add(m[1]);
  for (const m of s.matchAll(/hint: "([^"\\]*(?:\\.[^"\\]*)*)"/g)) add(m[1]);
  for (const m of s.matchAll(/chk\(v, "\w+", "([^"]+)"/g)) add(m[1]);
  for (const m of s.matchAll(/toast\("([^"\\]*(?:\\.[^"\\]*)*)"/g)) add(m[1]);
});
{ const s = rd("calculator.js"), a = s.indexOf("/* SPOKEN-START */"), b = s.indexOf("/* SPOKEN-END */"); if (a > 0 && b > a) for (const m of s.slice(a, b).matchAll(/"[^"]+": "([^"]+)"/g)) add(m[1]); }   // spoken names of the keys
for (const m of rd("index.html").matchAll(/data-i18n(?:-title)?="([^"]+)"/g)) add(m[1]);
["Calculator", "Solvers", "Ask AI", "Settings", "Main", "Func", "Mem", "Eng", "Const", "History", "All", "Dismiss", "Reload", "Pro unlocked. Thank you!", "A new version is ready.", "Something went wrong. Your saved data is safe.", "Free", "Pro", "Daily rates, so not for trading.", "saved copy", "estimate", "Backup saved. It does not include your sync key.", "Imported"].forEach(add);
console.log(JSON.stringify([...S].sort(), null, 0));
