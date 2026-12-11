// Run: node tests/test.js   (no dependencies)
const fs = require("fs"), vm = require("vm"), path = require("path");
const stub = { getElementById: () => ({}), querySelector: () => ({ addEventListener() {} }), addEventListener() {} };
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"); const src = rd("engine.js") + "\n" + rd("tools.js") + "\n" + rd("tools2.js");
const store = {}; let fetchMode = "ok", fetchCalls = 0;
const fakeFetch = async () => { fetchCalls++; if (fetchMode === "down") throw Error("offline"); return { ok: true, json: async () => ({ result: "success", rates: { NGN: 1500, EUR: 0.9 } }) }; };
const E = vm.runInNewContext(src + ";({evaluate,TOOLS,fmt,liveRate,HOW,toFraction,fracStr,toDMS,variables,sheetCompute,TOOL_CAT,CATS,setAngle:a=>{angle=a},setAns:v=>{lastAns=v},Phi})", { document: stub, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } }, fetch: (...a) => fakeFetch(...a), navigator: {}, Option: function () {}, window: {}, console, Date });
const { evaluate, TOOLS, fmt, liveRate, HOW, toFraction, fracStr, toDMS, variables, sheetCompute, TOOL_CAT, CATS, setAngle, setAns, Phi } = E;
let pass = 0, fail = 0;
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
const ok = (name, cond, extra = "") => { cond ? pass++ : (fail++, console.log("FAIL:", name, extra)); };
const calc = (s, want) => { try { const g = evaluate(s); ok("calc " + s, near(g, want), "got " + g + " want " + want); } catch (e) { ok("calc " + s, false, e.message); } };
const bad = (s, msg) => { try { evaluate(s); ok("error " + s, false, "no error"); } catch (e) { ok("error " + s, e.message.includes(msg), e.message); } };
const run = (id, v) => Object.fromEntries(TOOLS.find(t => t.id === id).run(v));
const num = s => parseFloat(String(s).replace(/,/g, ""));

// Engine
calc("2+3*4", 14); calc("(2+3)*4", 20); calc("2^3^2", 512); calc("-3^2", -9); calc("10/4", 2.5); calc("0.1+0.2", 0.3);
calc("50%", 0.5); calc("200+10%", 220); calc("200-25%", 150); calc("5!", 120); calc("0!", 1); calc("2pi", 2 * Math.PI); calc("3(4+1)", 15);
calc("sin(30)", 0.5); calc("cos(60)", 0.5); calc("tan(45)", 1); calc("sqrt(144)", 12); calc("log(1000)", 3); calc("ln(e)", 1); calc("abs(-7)", 7);
calc("√(9)", 3); calc("3×4÷2", 6); calc("2−1", 1); calc("1e3+1", 1001);
bad("1/0", "divide by zero"); bad("(1+2", "Missing )"); bad("2+", "Incomplete"); bad("abc", "Unexpected"); bad("2$3", "Unrecognised"); bad("(-1)!", "Factorial"); bad("sqrt(-1)", "not a real");
ok("x scope", evaluate("x^2-4", 3) === 5);
ok("fmt", fmt(1234.5) === "1,234.5" && fmt(1 / 3, 4) === "0.3333");

// Solvers
let r = run("loan", { P: 100000, r: 12, y: 1 }); ok("loan pmt", near(num(r["Monthly payment"]), 8884.88, 1e-5), r["Monthly payment"]);
r = run("loan", { P: 12000, r: 0, y: 1 }); ok("loan 0%", num(r["Monthly payment"]) === 1000);
r = run("save", { G: 12000, i: 0, r: 0, y: 1 }); ok("save 0%", num(r["Save each month"]) === 1000);
r = run("save", { G: 1000, i: 5000, r: 0, y: 1 }); ok("save done", r["Result"] !== undefined);
r = run("grow", { P: 0, a: 100, r: 0, y: 1 }); ok("grow 0%", num(r["Final value"]) === 1200);
r = run("grow", { P: 1000, a: 0, r: 12, y: 1 }); ok("grow 12%", near(num(r["Final value"]), 1126.83, 1e-5), r["Final value"]);
r = run("biz", { c: 600, p: 1000, F: 200000 }); ok("biz", r["Break-even units"] === "500" && r["Margin (of price)"] === "40%");
r = run("vat", { a: 10000, r: 7.5, d: 0 }); ok("vat", num(r["Add tax → total"]) === 10750 && near(num(r["Amount without tax"]), 9302.33, 1e-6));
r = run("split", { b: 20000, t: 10, n: 4 }); ok("split", num(r["Each person pays"]) === 5500);
r = run("pct", { a: 800, b: 1000 }); ok("pct", r["Change"] === "25%" && r["Direction"] === "Increase");
r = run("bmi", { w: 70, h: 170 }); ok("bmi", r["BMI"] === "24.2" && r["Category"] === "Healthy range");
r = run("fuel", { k: 120, e: 10, p: 900 }); ok("fuel", num(r["Fuel cost"]) === 10800);
r = run("quad", { a: 1, b: -3, c: 2 }); ok("quad real", r["x₁"] === "2" && r["x₂"] === "1");
r = run("quad", { a: 1, b: 0, c: 1 }); ok("quad complex", r["x₁"] === "0 + 1i");
r = run("date", { s: "2026-01-01", e: "2026-04-01" }); ok("date", r["Days"] === "90");
r = run("unit", { x: 100, u: 4 }); ok("°C→°F", num(r["°C → °F"]) === 212);
r = run("unit", { x: 1, u: 0 }); ok("km→mi", near(num(r["km → miles"]), 0.621371, 1e-6));
// PAYE: independent worked example (gross ₦500k/mo, pension 40k/mo, NHIS 15k/mo, rent relief ₦300k) = ₦697,200 / year
r = run("paye", { g: 500000, p: 8, o: 180000, r: 1500000 }); ok("paye (published worked example)", num(r["PAYE / year"]) === 697200 && num(r["PAYE / month"]) === 58100, JSON.stringify(r));
r = run("paye", { g: 70000, b: NaN, p: 8, o: 0, r: 0, w: 70000 }); ok("paye: minimum wage is exempt", num(r["PAYE / year"]) === 0 && /minimum wage/.test(r["Why"]));
r = run("paye", { g: 80000, b: NaN, p: 8, o: 0, r: 0, w: 70000 }); ok("paye: just above minimum wage uses bands", num(r["Taxable income / year"]) === 883200 && num(r["PAYE / year"]) === 12480, JSON.stringify(r));
r = run("paye", { g: 500000, b: 300000, p: 8, o: 180000, r: 1500000, w: 70000 }); ok("paye: pension on basic+housing+transport only", num(r["Pension / month"]) === 24000, JSON.stringify(r));
r = run("paye", { g: 500000, b: 300000, p: 8, o: 180000, r: 1500000, w: 70000 }); ok("paye: lower pension base gives higher taxable income", num(r["Taxable income / year"]) === 6000000 - 288000 - 180000 - 300000, JSON.stringify(r));
r = run("paye", { g: 5000000, p: 8, o: 0, r: 0 }); ok("paye: top bands (₦60m a year)", num(r["PAYE / year"]) > 0 && num(r["Effective tax rate"]) > 15, JSON.stringify(r));
try { run("paye", { g: 500000, p: 150, o: 0, r: 0 }); ok("paye bad pension %", false); } catch (e) { ok("paye bad pension %", true); }
r = run("paye", { g: 50000, p: 8, o: 0, r: 0 }); ok("paye zero band", num(r["PAYE / year"]) === 0);
r = run("fx", { a: 100, f: "usd", o: "ngn", r: 1500 }); ok("fx", r["100 USD"] === "150,000.00 NGN");
r = run("graph", { f: "x^2-4", a: -5, b: 5 }); ok("graph", r["f(0)"] === "-4");
r = run("base", { n: "255", b: 0 }); ok("base", r["Hex"] === "FF" && r["Binary"] === "11111111");
try { run("base", { n: "12", b: 1 }); ok("base invalid", false); } catch (e) { ok("base invalid", true); }
try { run("loan", { P: NaN, r: 1, y: 1 }); ok("empty input", false); } catch (e) { ok("empty input", true); }

// ---- Casio-style engine
calc("sinh(0)", 0); calc("cosh(0)", 1); calc("asin(1)", 90); calc("acos(0)", 90); calc("atan(1)", 45);
calc("nPr(5,2)", 20); calc("nCr(5,2)", 10); calc("nCr(52,5)", 2598960); calc("gcd(12,18)", 6); calc("lcm(4,6)", 12);
calc("root(27,3)", 3); calc("root(-8,3)", -2); calc("mod(-7,3)", 2); calc("int(-3.7)", -3); calc("frac(3.25)", 0.25); calc("floor(-3.2)", -4); calc("ceil(3.2)", 4); calc("round(3.14159,2)", 3.14);
calc("log(8,2)", 3); calc("log(100)", 2); calc("∛(27)", 3); calc("5!/(3!*2!)", 10); calc("2^(-1)", 0.5); calc("1.5e3", 1500); calc("5.", 5);
ok("ranint range", (() => { for (let i = 0; i < 50; i++) { const r = evaluate("ranint(3,5)"); if (r < 3 || r > 5 || r !== Math.floor(r)) return false; } return true; })());
ok("ran 0..1", (() => { const r = evaluate("ran()"); return r >= 0 && r < 1; })());
bad("tan(90)", "undefined"); bad("asin(2)", "asin"); bad("nPr(2,5)", "r ≤ n"); bad("gcd(1.5,2)", "whole"); bad("mod(5,0)", "divide by zero"); bad("constructor(1)", "Unexpected"); bad("sin", "needs ( )");
setAngle("RAD"); calc("sin(pi/2)", 1); calc("cos(0)", 1); setAngle("GRA"); calc("sin(100)", 1); calc("asin(1)", 100); setAngle("DEG");
variables.a = 5; variables.m = 2; calc("2a+m", 12); calc("a^2", 25); setAns(7); calc("ans*2", 14); ok("x variable default", (variables.x = 3, evaluate("x+1") === 4)); ok("x scope wins", evaluate("x+1", 10) === 11);
ok("fraction 0.75", fracStr(toFraction(0.75)) === "3/4"); ok("fraction 1/3", fracStr(toFraction(1 / 3)) === "1/3"); ok("fraction mixed", fracStr(toFraction(-2.25)) === "−2 1/4"); ok("fraction 0.1+0.2", fracStr(toFraction(0.1 + 0.2)) === "3/10");
ok("fraction pi none", toFraction(Math.PI) === null); ok("fraction integer", fracStr(toFraction(6)) === "6");
ok("dms 45.5", toDMS(45.5) === "45°30′0″"); ok("dms 12.3456", toDMS(12.3456) === "12°20′44.16″"); ok("dms -0.5", toDMS(-0.5) === "−0°30′0″"); ok("dms carry", toDMS(1.99999999) === "2°0′0″");
ok("Phi(1.96)", near(Phi(1.96), 0.9750021048517795, 1e-12)); ok("Phi(3)", near(Phi(3), 0.9986501019683699, 1e-12)); ok("Phi(-4)", near(Phi(-4), 3.167124183311992e-5, 1e-9)); ok("Phi(0)", near(Phi(0), 0.5, 1e-15));

// ---- New solvers
r = run("stat", { d: "2,4,4,4,5,5,7,9" }); ok("stat", r["Mean x̄"] === "5" && r["Population SD σx"] === "2" && r["Median"] === "4.5" && r["Q1"] === "4" && r["Q3"] === "6" && r["Sum Σx"] === "40" && r["Sum of squares Σx²"] === "232" && near(num(r["Sample SD sx"]), 2.13808994, 1e-7), JSON.stringify(r));
try { run("stat", { d: "1, abc" }); ok("stat bad", false); } catch (e) { ok("stat bad", true); }
r = run("reg", { x: "1 2 3 4 5", y: "2 4 6 8 10", t: 0, p: 6 }); ok("reg linear", r["a"] === "0" && r["b"] === "2" && r["r"] === "1" && r["Predicted y"] === "12", JSON.stringify(r));
r = run("reg", { x: "1 2 3 4", y: "1 4 9 16", t: 4, p: 5 }); ok("reg quad", r["a"] === "0" && r["b"] === "0" && r["c"] === "1" && r["Predicted y"] === "25", JSON.stringify(r));
r = run("reg", { x: "0 1 2 3", y: "2 3.2974425 5.4365637 8.9633834", t: 2, p: 4 }); ok("reg exp", near(num(r["a"]), 2, 1e-5) && near(num(r["b"]), 0.5, 1e-5), JSON.stringify(r));
r = run("reg", { x: "1 2 3 4", y: "3 12 27 48", t: 3, p: 5 }); ok("reg power", near(num(r["a"]), 3, 1e-8) && near(num(r["b"]), 2, 1e-8) && near(num(r["Predicted y"]), 75, 1e-8), JSON.stringify(r));
r = run("reg", { x: "1 2 4 8", y: "1 3 5 7", t: 1, p: 16 }); ok("reg log runs", isFinite(num(r["r"])));
try { run("reg", { x: "1 2", y: "1 2 3", t: 0, p: 1 }); ok("reg len", false); } catch (e) { ok("reg len", true); }
try { run("reg", { x: "1 1 1", y: "1 2 3", t: 0, p: 1 }); ok("reg same x", false); } catch (e) { ok("reg same x", true); }
r = run("dist", { t: 0, a: 0, b: 1, x: 1.96, q: "0.975" }); ok("normal", near(num(r["P(X ≤ x)"]), 0.9750021049, 1e-9) && near(num(r["x where P(X ≤ x) = 0.975"]), 1.959964, 1e-6), JSON.stringify(r));
r = run("dist", { t: 0, a: 100, b: 15, x: 130, q: "" }); ok("normal z", r["z-score"] === "2");
r = run("dist", { t: 1, a: 10, b: 0.5, x: 5, q: "" }); ok("binomial", r["P(X = k)"] === "0.24609375" && r["P(X ≤ k)"] === "0.623046875" && near(num(r["P(X ≥ k)"]), 0.623046875, 1e-9), JSON.stringify(r));
r = run("dist", { t: 2, a: 3, b: 1, x: 2, q: "" }); ok("poisson", near(num(r["P(X = k)"]), 0.2240418077, 1e-9) && near(num(r["P(X ≤ k)"]), 0.4231900811, 1e-9), JSON.stringify(r));
try { run("dist", { t: 1, a: 10, b: 1.5, x: 5, q: "" }); ok("dist bad p", false); } catch (e) { ok("dist bad p", true); }
r = run("poly", { c: "1, -6, 11, -6" }); ok("cubic", r["x1"] === "1" && r["x2"] === "2" && r["x3"] === "3", JSON.stringify(r));
r = run("poly", { c: "1, 0, 1" }); ok("complex roots", r["x1"] === "−i" || r["x1"] === "-1i" || r["x1"].includes("i"), JSON.stringify(r)); ok("complex pair", r["x1"] === "-1i" && r["x2"] === "1i", JSON.stringify(r));
r = run("poly", { c: "1, 0, 0, -1" }); ok("cube roots of 1", r["x3"] === "1" && r["x1"] === "-0.5 − 0.866025i" && r["x2"] === "-0.5 + 0.866025i", JSON.stringify(r));
r = run("poly", { c: "1, 0, 0, 0, -16" }); ok("quartic", r["x1"] === "-2" && r["x4"] === "2", JSON.stringify(r));
r = run("poly", { c: "2, -4" }); ok("linear poly", r["x1"] === "2");
try { run("poly", { c: "1,2,3,4,5,6" }); ok("poly deg", false); } catch (e) { ok("poly deg", true); }
r = run("sys", { m: "2 1 5\n1 -1 1" }); ok("sys 2", r["x"] === "2" && r["y"] === "1", JSON.stringify(r));
r = run("sys", { m: "1 1 1 6\n0 2 5 -4\n2 5 -1 27" }); ok("sys 3", r["x"] === "5" && r["y"] === "3" && r["z"] === "-2", JSON.stringify(r));
try { run("sys", { m: "1 2 3\n2 4 6" }); ok("sys singular", false); } catch (e) { ok("sys singular", e.message.includes("No single")); }
r = run("matrix", { a: "1 2\n3 4", b: "5 6\n7 8", o: 0 }); ok("det", r["Determinant"] === "-2");
r = run("matrix", { a: "1 2\n3 4", b: "", o: 1 }); ok("inverse", r["Row 1"] === "-2   1" && r["Row 2"] === "1.5   -0.5", JSON.stringify(r));
r = run("matrix", { a: "1 2\n3 4", b: "5 6\n7 8", o: 4 }); ok("A×B", r["Row 1"] === "19   22" && r["Row 2"] === "43   50");
r = run("matrix", { a: "1 2\n3 4", b: "5 6\n7 8", o: 5 }); ok("A+B", r["Row 1"] === "6   8");
r = run("matrix", { a: "1 2 3\n4 5 6", b: "", o: 2 }); ok("transpose", r["Row 1"] === "1   4" && r["Row 3"] === "3   6");
r = run("matrix", { a: "1 2\n3 4", b: "", o: 3 }); ok("trace", r["Trace"] === "5");
r = run("matrix", { a: "2 0 0\n0 3 0\n0 0 4", b: "", o: 0 }); ok("det 3x3", r["Determinant"] === "24");
try { run("matrix", { a: "1 2\n2 4", b: "", o: 1 }); ok("singular inv", false); } catch (e) { ok("singular inv", e.message.includes("no inverse")); }
try { run("matrix", { a: "1 2\n3", b: "", o: 0 }); ok("ragged", false); } catch (e) { ok("ragged", true); }
r = run("vec", { a: "1,2,3", b: "4,5,6" }); ok("vector", r["A · B"] === "32" && r["A × B"] === "(-3, 6, -3)" && near(num(r["|A|"]), 3.74165739, 1e-7), JSON.stringify(r));
r = run("vec", { a: "1,0", b: "0,1" }); ok("vector angle", r["Angle between"] === "90°");
r = run("cplx", { a: 3, b: 4, c: 1, d: -2 }); ok("complex", r["z₁ + z₂"] === "4 + 2i" && r["z₁ × z₂"] === "11 − 2i" && r["z₁ ÷ z₂"] === "-1 + 2i" && r["|z₁|"] === "5" && r["z₁²"] === "-7 + 24i", JSON.stringify(r));
r = run("calc", { f: "x^2", m: 0, a: 0, b: 3 }); ok("integral", near(num(r["∫ f(x) dx"]), 9, 1e-9), JSON.stringify(r));
r = run("calc", { f: "e^x", m: 0, a: 0, b: 1 }); ok("integral e^x", near(num(r["∫ f(x) dx"]), Math.E - 1, 1e-9));
r = run("calc", { f: "x^3", m: 1, a: 2, b: 0 }); ok("derivative", near(num(r["f′(2)"]), 12, 1e-6), JSON.stringify(r));
r = run("calc", { f: "x^2", m: 2, a: 1, b: 10 }); ok("sum", r["Σ f(x)"] === "385");
r = run("calc", { f: "x", m: 3, a: 1, b: 5 }); ok("product", r["Π f(x)"] === "120");
setAngle("DEG"); r = run("calc", { f: "sin(x)", m: 0, a: 0, b: 180 }); ok("integral deg sin", near(num(r["∫ f(x) dx"]), 360 / Math.PI, 1e-8), JSON.stringify(r));
try { run("calc", { f: "1/x", m: 0, a: -1, b: 1 }); ok("integral singular", false); } catch (e) { ok("integral singular", true); }
r = run("table", { f: "x^2+1", a: 0, b: 3, s: 1 }); ok("table", r["x = 0"] === "1" && r["x = 3"] === "10" && Object.keys(r).length === 4);
try { run("table", { f: "x", a: 0, b: 1000, s: 1 }); ok("table limit", false); } catch (e) { ok("table limit", true); }
r = run("angle", { d: 45, m: 30, s: 0 }); ok("angle", r["Decimal degrees"] === "45.5°" && near(num(r["Radians"]), 0.7941248096, 1e-9), JSON.stringify(r));
r = run("angle", { d: 90, m: 0, s: 0 }); ok("angle pi", r["Radians in π"] === "1/2π" || r["Radians in π"] === "π/2" || r["Radians in π"].includes("π"), JSON.stringify(r)); ok("gradians", r["Gradians"] === "100");
r = run("polar", { x: 3, y: 4, r: 5, t: 90 }); ok("polar", r["x, y → r"] === "5" && near(num(r["x, y → θ"]), 53.13010235, 1e-8) && r["r, θ → x"] === "0" && r["r, θ → y"] === "5", JSON.stringify(r));
r = run("base", { n: "12", b: 0, m: "10" }); ok("bitwise", r["AND"] === "8" && r["OR"] === "14" && r["XOR"] === "6" && r["NOT (32-bit)"] === "4294967283", JSON.stringify(r));
r = run("base", { n: "1100", b: 1, m: "1010" }); ok("bitwise bin", r["AND"] === "1000" && r["XOR"] === "110");
r = run("unit", { x: 3.6, u: 16 }); ok("unit m/s→km/h", near(num(r["m/s → km/h"]), 12.96, 1e-9)); r = run("unit", { x: 0, u: 30 }); ok("unit °C→K", near(num(r["°C → kelvin"]), 273.15, 1e-9));
ok("39 tools", TOOLS.length === 39, "tools=" + TOOLS.length); ok("every tool has a category", TOOLS.every(t => TOOL_CAT[t.id] !== undefined && CATS[TOOL_CAT[t.id]]), TOOLS.filter(t => TOOL_CAT[t.id] === undefined).map(t => t.id).join()); ok("unique ids", new Set(TOOLS.map(t => t.id)).size === TOOLS.length);

// ---- Round 3: remaining Casio modes
r = run("stat", { d: "2 4 5 7 9", f: "1 3 2 1 1" }); ok("stat with frequencies", r["Count n"] === "8" && r["Mean x̄"] === "5" && r["Population SD σx"] === "2" && r["Median"] === "4.5", JSON.stringify(r));
try { run("stat", { d: "1 2 3", f: "1 2" }); ok("stat freq mismatch", false); } catch (e) { ok("stat freq mismatch", true); }
r = run("reg", { x: "1 2 3 4", y: "3 6 12 24", t: 5, p: 5 }); ok("reg a·b^x", near(num(r["a"]), 1.5, 1e-8) && near(num(r["b"]), 2, 1e-8) && near(num(r["Predicted y"]), 48, 1e-8), JSON.stringify(r));
r = run("reg", { x: "1 2 4 5", y: "7 5 4 3.4", t: 6, p: 10 }); ok("reg inverse runs", isFinite(num(r["r"])) && near(Math.abs(num(r["r"])), 1, 0.01), JSON.stringify(r));
r = run("reg", { x: "1 2 3 4 5", y: "2 4 6 8 10", t: 0, p: 6, q: "20" }); ok("estimate x for y (linear)", r["Estimated x"] === "10" && r["Σxy"] === "110" && r["x̄ · ȳ"] === "3 · 6", JSON.stringify(r));
r = run("reg", { x: "1 2 3 4", y: "3 6 12 24", t: 2, p: 5, q: "48" }); ok("estimate x for y (exp)", near(num(r["Estimated x"]), 5, 1e-6), JSON.stringify(r));
r = run("reg", { x: "1 2 3 4", y: "1 4 9 16", t: 4, p: 5, q: "9" }); ok("estimate x for y (quad)", r["Estimated x"].includes("3") && r["Estimated x"].includes("-3"), JSON.stringify(r));
r = run("matrix", { a: "1 2\n3 4", b: "", o: 7, k: 3 }); ok("k×A", r["Row 1"] === "3   6" && r["Row 2"] === "9   12");
r = run("matrix", { a: "1 1\n1 0", b: "", o: 8, k: 10 }); ok("A^10 (Fibonacci)", r["Row 1"] === "89   55" && r["Row 2"] === "55   34", JSON.stringify(r));
r = run("matrix", { a: "1 2\n3 4", b: "", o: 8, k: 0 }); ok("A^0 = identity", r["Row 1"] === "1   0");
r = run("matrix", { a: "1 2 3\n2 4 6\n1 0 1", b: "", o: 9, k: 0 }); ok("rank 2", r["Rank"] === "2");
r = run("matrix", { a: "1 2 3\n4 5 6", b: "", o: 10, k: 0 }); ok("rref", r["Row 1"] === "1   0   -1" && r["Row 2"] === "0   1   2", JSON.stringify(r));
r = run("matrix", { a: "2 0\n0 3", b: "", o: 11, k: 0 }); ok("eigen 2x2", r["λ1"] === "2" && r["λ2"] === "3", JSON.stringify(r));
r = run("matrix", { a: "2 0 0\n0 3 0\n0 0 5", b: "", o: 11, k: 0 }); ok("eigen 3x3", r["λ1"] === "2" && r["λ2"] === "3" && r["λ3"] === "5", JSON.stringify(r));
r = run("matrix", { a: "0 -1\n1 0", b: "", o: 11, k: 0 }); ok("eigen complex", r["λ1"] === "-1i" && r["λ2"] === "1i", JSON.stringify(r));
try { run("matrix", { a: "1 2 3", b: "", o: 8, k: 2 }); ok("power non-square", false); } catch (e) { ok("power non-square", true); }
r = run("vec", { a: "1,2,3", b: "4,5,6", o: 1 }); ok("vec A+B", r["A + B"] === "(5, 7, 9)"); r = run("vec", { a: "1,2,3", b: "4,5,6", o: 2 }); ok("vec A−B", r["A − B"] === "(-3, -3, -3)");
r = run("vec", { a: "1,2,3", b: "4,5,6", o: 3, k: 2 }); ok("vec kA", r["k × A"] === "(2, 4, 6)"); r = run("vec", { a: "3,4", b: "1,0", o: 4 }); ok("unit vector", r["Unit vector of A"] === "(0.6, 0.8)");
r = run("vec", { a: "3,4", b: "1,0", o: 5 }); ok("projection", r["Projection of A onto B"] === "(3, 0)" && r["Length of projection"] === "3", JSON.stringify(r));
try { run("vec", { a: "0,0", b: "1,0", o: 4 }); ok("zero unit", false); } catch (e) { ok("zero unit", true); }
r = run("cplx", { a: 3, b: 4, c: 1, d: 0, n: 2 }); ok("complex √ and ^n", r["√z₁"] === "2 + 1i" && r["z₁ to the power 2"] === "-7 + 24i", JSON.stringify(r));
r = run("cplx", { a: 1, b: 0, c: 1, d: 0, n: 3 }); ok("cube roots of 1", r["Root 1 of 3"] === "1" && r["Root 2 of 3"] === "-0.5 + 0.866025i" && r["Root 3 of 3"] === "-0.5 − 0.866025i", JSON.stringify(r));
try { run("cplx", { a: 1, b: 0, c: 1, d: 0, n: 9 }); ok("complex n limit", false); } catch (e) { ok("complex n limit", true); }
const ineq = (c, o) => run("ineq", { c, o })["Solution"];
ok("x²−3x+2 > 0", ineq("1,-3,2", 0) === "x < 1   or   x > 2", ineq("1,-3,2", 0)); ok("x²−3x+2 ≤ 0", ineq("1,-3,2", 3) === "1 ≤ x ≤ 2", ineq("1,-3,2", 3));
ok("x²−3x+2 < 0", ineq("1,-3,2", 2) === "1 < x < 2"); ok("x²−3x+2 ≥ 0", ineq("1,-3,2", 1) === "x ≤ 1   or   x ≥ 2");
ok("x²+1 > 0", ineq("1,0,1", 0) === "All real numbers"); ok("x²+1 < 0", ineq("1,0,1", 2) === "No real solution");
ok("x³−x ≥ 0", ineq("1,0,-1,0", 1) === "-1 ≤ x ≤ 0   or   x ≥ 1", ineq("1,0,-1,0", 1)); ok("−(x−1)² ≥ 0 isolated", ineq("-1,2,-1", 1) === "x = 1", ineq("-1,2,-1", 1));
ok("2x−4 > 0", ineq("2,-4", 0) === "x > 2", ineq("2,-4", 0));
r = run("solve", { e: "x^2=2", a: -10, b: 10 }); ok("solve x²=2", near(num(r["x1"]), -1.414213562, 1e-8) && near(num(r["x2"]), 1.414213562, 1e-8), JSON.stringify(r));
r = run("solve", { e: "x^3-2x=5", a: -100, b: 100 }); ok("solve cubic", near(num(r["x"]), 2.094551482, 1e-8), JSON.stringify(r));
r = run("solve", { e: "1/x", a: -5, b: 5 }); ok("solve rejects pole", r["Result"].startsWith("No solution"), JSON.stringify(r));
r = run("solve", { e: "e^x=10", a: -10, b: 10 }); ok("solve e^x=10", near(num(r["x"]), Math.log(10), 1e-8), JSON.stringify(r));
try { run("solve", { e: "x=1=2", a: -1, b: 1 }); ok("solve bad", false); } catch (e) { ok("solve bad", true); }
r = run("ratio", { u: 3, a: 3, b: 4, c: 9, d: 0 }); ok("ratio D", r["Missing D"] === "12" && r["A : B simplified"] === "3 : 4", JSON.stringify(r));
r = run("ratio", { u: 0, a: 0, b: 5, c: 10, d: 2 }); ok("ratio A", r["Missing A"] === "25"); try { run("ratio", { u: 3, a: 0, b: 5, c: 10, d: 0 }); ok("ratio ÷0", false); } catch (e) { ok("ratio ÷0", true); }
r = run("integer", { n: 360, a: 17, b: 5 }); ok("factors 360", r["Prime factors"] === "2³ × 3² × 5" && r["Number of divisors"] === "24" && r["Sum of divisors"] === "1170" && r["Euler φ(n)"] === "96" && r["Prime?"] === "No", JSON.stringify(r));
ok("17 ÷ 5", r["17 ÷ 5"] === "3 remainder 2" && r["GCD(17, 5)"] === "1" && r["LCM(17, 5)"] === "85");
r = run("integer", { n: 97, a: 12, b: 18 }); ok("97 prime", r["Prime?"] === "Yes" && r["LCM(12, 18)"] === "36" && r["GCD(12, 18)"] === "6");
r = run("integer", { n: 999999999989, a: 1, b: 1 }); ok("large prime", r["Prime?"] === "Yes");
try { run("integer", { n: 1.5, a: 1, b: 1 }); ok("int bad", false); } catch (e) { ok("int bad", true); } try { run("integer", { n: 10, a: 1, b: 0 }); ok("int ÷0", false); } catch (e) { ok("int ÷0", true); }
r = run("simple", { P: 100000, r: 10, t: 2 }); ok("simple interest", r["Interest"] === "20,000.00" && r["Total"] === "120,000.00");
const flows = [-1000, 300, 400, 500, 200]; const npvRef = flows.reduce((s, c, t) => s + c / Math.pow(1.1, t), 0);
r = run("cashflow", { r: 10, c: "-1000, 300, 400, 500, 200" }); ok("NPV", near(num(r["NPV"]), npvRef, 1e-3) && r["Verdict"].startsWith("Worth"), JSON.stringify(r));
const irr = parseFloat(r["IRR"]) / 100; ok("IRR makes NPV 0", Math.abs(flows.reduce((s, c, t) => s + c / Math.pow(1 + irr, t), 0)) < 0.05, r["IRR"]); ok("payback", r["Payback"] === "2.6 periods", r["Payback"]);
r = run("cashflow", { r: 10, c: "-1000, 100, 100" }); ok("no payback", r["Payback"].startsWith("not within") && r["Verdict"].startsWith("Not"));
try { run("cashflow", { r: 10, c: "5" }); ok("cashflow short", false); } catch (e) { ok("cashflow short", true); }
r = run("amort", { P: 100000, r: 12, y: 1 }); ok("amort rows", r["Monthly payment"] === "8,884.88" && r["Year 1"].includes("Balance 0.00") && r["Year 1"].includes("Principal 100,000.00"), JSON.stringify(r));
r = run("amort", { P: 1000000, r: 18, y: 5 }); ok("amort 5 years", Object.keys(r).length === 6 && r["Year 5"].endsWith("Balance 0.00"));
const tot = Object.entries(r).filter(([k]) => k.startsWith("Year")).reduce((s, [, x]) => s + num(x.match(/Interest ([\d,.]+)/)[1]), 0), lo = Object.fromEntries(TOOLS.find(t => t.id === "loan").run({ P: 1000000, r: 18, y: 5 })); ok("amort interest = loan interest", near(tot, num(lo["Total interest"]), 1e-4), tot + " vs " + lo["Total interest"]);
r = run("deprec", { c: 10000, s: 1000, l: 3, m: 0 }); ok("straight-line", r["Year 1"] === "Depreciation 3,000.00 · Book value 7,000.00" && r["Year 3"].endsWith("Book value 1,000.00"), JSON.stringify(r));
r = run("deprec", { c: 10000, s: 1000, l: 5, m: 1 }); ok("DDB", r["Year 1"].startsWith("Depreciation 4,000.00") && r["Year 5"].endsWith("Book value 1,000.00"), JSON.stringify(r));
try { run("deprec", { c: 100, s: 200, l: 3, m: 0 }); ok("deprec salvage", false); } catch (e) { ok("deprec salvage", true); }
const unitIdx = n => TOOLS.length && require("vm") && n; const names = []; { const U0 = vm.runInNewContext(src + ";UFLAT.map(u=>u.c+':'+u.n)", { document: stub, localStorage: { getItem: () => null, setItem() {} }, console }); U0.forEach(x => names.push(x)); }
const ix = (c, n) => names.indexOf(c + ":" + n); ok("90+ units", names.length >= 90, names.length);
const cv = (x, a, b) => Object.fromEntries(TOOLS.find(t => t.id === "convert").run({ x, f: ix(...a), t: ix(...b) }));
ok("mile→km", Object.values(cv(1, ["Length", "mile"], ["Length", "km"]))[0] === "1.609344 km"); ok("acre→m²", Object.values(cv(1, ["Area", "acre"], ["Area", "m²"]))[0] === "4,046.8564224 m²");
ok("100°C→°F", Object.values(cv(100, ["Temperature", "°C"], ["Temperature", "°F"]))[0] === "212 °F"); ok("0°C→K", Object.values(cv(0, ["Temperature", "°C"], ["Temperature", "kelvin"]))[0] === "273.15 kelvin"); ok("-40°F = -40°C", Object.values(cv(-40, ["Temperature", "°F"], ["Temperature", "°C"]))[0] === "-40 °C");
ok("GiB→MB", Object.values(cv(1, ["Data", "GiB"], ["Data", "MB"]))[0] === "1,073.741824 MB"); ok("1 h→s", Object.values(cv(1, ["Time", "hour"], ["Time", "second"]))[0] === "3,600 second"); ok("60 mph→km/h", near(num(Object.values(cv(60, ["Speed", "mph"], ["Speed", "km/h"]))[0]), 96.56064, 1e-7));
ok("gallon US→L", Object.values(cv(1, ["Volume", "gallon (US)"], ["Volume", "litre"]))[0] === "3.785411784 litre"); ok("pi rad→deg", near(num(Object.values(cv(Math.PI, ["Angle", "radian"], ["Angle", "degree"]))[0]), 180, 1e-9));
try { cv(1, ["Length", "m"], ["Mass", "kg"]); ok("mixed kinds", false); } catch (e) { ok("mixed kinds", e.message.includes("same kind")); }
const S = sheetCompute({ A1: "10", A2: "20", A3: "=SUM(A1:A2)", B1: "=A1*2+A3", B2: "=AVG(A1:A3)", B3: "=MAX(A1:B1)", C1: "=sqrt(16)+COUNT(A1:A3)" }); ok("sheet", S.A3.v === 30 && S.B1.v === 50 && S.B2.v === 20 && S.B3.v === 50 && S.C1.v === 7, JSON.stringify(S));
const S2 = sheetCompute({ A1: "=A2", A2: "=A1", B1: "hello", B2: "=B1+1", C1: "=1/0" }); ok("sheet errors", S2.A1.err.includes("Circular") && S2.B1.err.includes("text") && S2.B2.err && S2.C1.err.includes("divide"), JSON.stringify(S2));
ok("sheet empty cell is 0", sheetCompute({ A1: "=B5+4" }).A1.v === 4);

// ---- Robustness: nothing may hang or crash on extreme input
bad("1+".repeat(600) + "1", "too long");
{ const t0 = Date.now(); try { run("dist", { t: 1, a: 1e9, b: .5, x: 5, q: "" }); ok("binomial huge n", false); } catch (e) { ok("binomial huge n rejected fast", e.message.includes("at most") && Date.now() - t0 < 500); } }
{ const t0 = Date.now(); r = run("dist", { t: 1, a: 100000, b: .5, x: 50000, q: "" }); ok("binomial n=100000 quick + correct", Date.now() - t0 < 1500 && near(num(r["P(X = k)"]), 0.0025231, 2e-3), JSON.stringify(r) + (Date.now() - t0)); }
try { run("dist", { t: 2, a: 5, b: 1, x: 1e9, q: "" }); ok("poisson huge k", false); } catch (e) { ok("poisson huge k", e.message.includes("at most")); }
r = run("dist", { t: 2, a: 100000, b: 1, x: 100000, q: "" }); ok("poisson λ=100000", isFinite(num(r["P(X ≤ k)"])) && num(r["P(X ≤ k)"]) <= 1);
{ const t0 = Date.now(); try { r = run("calc", { f: "sin(1/x)", m: 0, a: 0.00001, b: 1 }); ok("hard integral returns", Date.now() - t0 < 4000); } catch (e) { ok("hard integral gives friendly error fast", Date.now() - t0 < 4000 && e.message.length > 5, e.message); } }
try { run("calc", { f: "x", m: 2, a: 1, b: 50000 }); ok("sum cap", false); } catch (e) { ok("sum cap", e.message.includes("20,000")); }
{ const t0 = Date.now(); r = run("integer", { n: 999999999999, a: 1, b: 1 }); ok("n≈1e12 factors fast", Date.now() - t0 < 2000 && r["Prime factors"].length > 0); }
bad("((((((((((((((((((((((((((((((((1))))))))))))))))))))))))))))))))+(", "Incomplete");
ok("deep nesting ok", evaluate("(".repeat(300) + "1" + ")".repeat(300)) === 1);

// ---- Round 4: bug fixes and last Casio gaps
calc("1-0.9-0.1", 0); calc("0.1+0.2-0.3", 0); ok("no negative zero", fmt(evaluate("1-0.9-0.1")) === "0" && fmt(-0) === "0" && fmt(-1e-13, 10) !== "-0"); calc("100-99.99", 0.01); calc("1e20+1-1e20", 0);
r = run("reg", { x: "1 2 3 4 5", y: "1 8 27 64 125", t: 7, p: 6 }); ok("cubic fit", r["a"] === "0" && r["b"] === "0" && r["c"] === "0" && r["d"] === "1" && r["Predicted y"] === "216", JSON.stringify(r));
r = run("reg", { x: "1 2 3 4 5 6", y: "1 16 81 256 625 1296", t: 8, p: 7 }); ok("quartic fit", r["e"] === "1" && r["Predicted y"] === "2,401", JSON.stringify(r));
try { run("reg", { x: "1 2 3", y: "1 8 27", t: 7, p: 4 }); ok("cubic needs 4 points", false); } catch (e) { ok("cubic needs 4 points", e.message.includes("at least 4")); }
r = run("formula", { e: "a*x^2+b", a: 2, b: 1, c: 0, d: 0, x: 3, y: 0 }); ok("CALC", r["Result"] === "19");
r = run("formula", { e: "2^10 = 1024", a: 0, b: 0, c: 0, d: 0, x: 0, y: 0 }); ok("VERIFY true", r["Statement"] === "TRUE");
r = run("formula", { e: "a+b = 5", a: 2, b: 2, c: 0, d: 0, x: 0, y: 0 }); ok("VERIFY false", r["Statement"] === "FALSE" && r["Left side"] === "4");
r = run("formula", { e: "x ≥ 3", a: 0, b: 0, c: 0, d: 0, x: 3, y: 0 }); ok("VERIFY ≥", r["Statement"] === "TRUE"); r = run("formula", { e: "0.1+0.2 = 0.3", a: 0, b: 0, c: 0, d: 0, x: 0, y: 0 }); ok("VERIFY float equality", r["Statement"] === "TRUE");
ok("formula restores variables", (variables.a = 9, run("formula", { e: "a", a: 1, b: 0, c: 0, d: 0, x: 0, y: 0 }), variables.a === 9));
// Steps text exists and matches the numbers
ok("steps loan", HOW.loan({ P: 100000, r: 12, y: 1 }).some(x => x.includes("8,884.88")));
ok("steps paye", HOW.paye({ g: 500000, p: 8, o: 180000, r: 1500000 }).some(x => x.includes("5,040,000")));
ok("steps quad", HOW.quad({ a: 1, b: -3, c: 2 })[0].includes("1"));
ok("steps cover", ["loan", "biz", "vat", "split", "pct", "bmi", "fuel", "quad", "grow", "save", "paye"].every(k => typeof HOW[k] === "function"));
// Live rates
(async () => {
  const bad2 = async (a, b, m) => { try { await liveRate(a, b); ok("live " + a + b, false); } catch (e) { ok("live err " + a + b, e.message.includes(m), e.message); } };
  await bad2("US", "NGN", "3-letter"); await bad2("USD", "N1N", "3-letter");
  let r2 = await liveRate("USD", "NGN"); ok("live ok", r2.rate === 1500 && !r2.cached && fetchCalls === 1);
  r2 = await liveRate("USD", "EUR"); ok("live uses 24h cache (no 2nd call)", r2.cached && fetchCalls === 1);
  await bad2("USD", "ZZZ", "not supported");
  fetchMode = "down"; for (const k in store) store[k] = JSON.stringify({ ...JSON.parse(store[k]), t: 1 }); // make cache stale
  r2 = await liveRate("USD", "NGN"); ok("offline falls back to saved", r2.cached && r2.rate === 1500);
  delete store["roughitout-fx-USD"]; await bad2("USD", "NGN", "Could not reach");
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
