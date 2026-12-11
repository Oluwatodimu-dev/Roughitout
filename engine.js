"use strict";
/* Rough It Out – math engine (no eval). Casio-style functions, variables, angle modes. */
let angle = "DEG", lastAns = 0, scopeX = null;
const variables = { a: 0, b: 0, c: 0, d: 0, x: 0, y: 0, m: 0 };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const rad = x => x * (angle === "DEG" ? Math.PI / 180 : angle === "GRA" ? Math.PI / 200 : 1);
const deg = x => x / (angle === "DEG" ? Math.PI / 180 : angle === "GRA" ? Math.PI / 200 : 1);
const clean = r => (Math.abs(r) < 1e-15 ? 0 : r);
const whole = (n, who) => { if (n !== Math.floor(n) || n < 0) throw Error(who + " needs whole numbers, 0 or more"); };
const fact = n => { if (n < 0 || n !== Math.floor(n) || n > 170) throw Error("Factorial needs a whole number 0–170"); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
const gcd2 = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const nCr = (n, r) => { whole(n, "nCr"); whole(r, "nCr"); if (r > n) throw Error("nCr needs r ≤ n"); const k = Math.min(r, n - r); let res = 1; for (let i = 1; i <= k; i++) res = res * (n - k + i) / i; return Math.round(res); };
const FN = {
  sin: x => clean(Math.sin(rad(x))), cos: x => clean(Math.cos(rad(x))),
  tan: x => { const r = rad(x); if (Math.abs(Math.cos(r)) < 1e-15) throw Error("Math error: tan is undefined here"); return clean(Math.tan(r)); },
  asin: x => { if (Math.abs(x) > 1) throw Error("Math error: asin needs −1 to 1"); return deg(Math.asin(x)); },
  acos: x => { if (Math.abs(x) > 1) throw Error("Math error: acos needs −1 to 1"); return deg(Math.acos(x)); },
  atan: x => deg(Math.atan(x)),
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
  ln: Math.log, log: (x, b) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b)),
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, fact,
  npr: (n, r) => { whole(n, "nPr"); whole(r, "nPr"); if (r > n) throw Error("nPr needs r ≤ n"); let p = 1; for (let i = 0; i < r; i++) p *= n - i; return p; },
  ncr: nCr,
  gcd: (a, b) => { whole(a, "GCD"); whole(b, "GCD"); return gcd2(a, b); },
  lcm: (a, b) => { whole(a, "LCM"); whole(b, "LCM"); return a && b ? a / gcd2(a, b) * b : 0; },
  root: (x, n) => { if (n === 0) throw Error("Root index cannot be 0"); return x < 0 && Number.isInteger(n) && n % 2 !== 0 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n); },
  mod: (a, b) => { if (b === 0) throw Error("Cannot divide by zero"); return a - b * Math.floor(a / b); },
  int: Math.trunc, frac: x => x - Math.trunc(x), floor: Math.floor, ceil: Math.ceil, sign: Math.sign,
  round: (x, n = 0) => { if (!isFinite(x)) return x; const k = Math.trunc(n), sh = (v, d) => { const [m, ex] = String(v).split("e"); return Number(m + "e" + ((+ex || 0) + d)); }, a = Math.abs(x), r = sh(Math.round(sh(a, k)), -k); return x < 0 ? -r : r; },   // half away from zero, on the decimal you typed: round(2.5)=3, round(−2.5)=−3, round(1.005,2)=1.01
  ran: () => Math.random(), ranint: (a, b) => a + Math.floor(Math.random() * (b - a + 1))
};
const CONST = { pi: Math.PI, e: Math.E };

const numFormat = () => ({ locale: typeof NUM_LOCALE !== "undefined" ? NUM_LOCALE : "en-US", comma: typeof DECIMAL_COMMA !== "undefined" && DECIMAL_COMMA });
function commaToDot(s) {   // in French, Spanish and Portuguese "1,5" means 1.5. Inside a function, gcd(12,18) keeps its comma as a separator, unless the call uses ";" between arguments, as in round(3,14159;2)
  let out = "", stack = []; for (let i = 0; i < s.length; i++) { const c = s[i];
    if (c === "(") { const m = s.slice(0, i).toLowerCase().match(/([a-z]+)$/); let kind = 0; if (m && has(FN, m[1])) { let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === "(") d++; else if (s[j] === ")" && --d === 0) break; } kind = s.slice(i, j + 1).includes(";") ? 2 : 1; } stack.push(kind); out += c; }
    else if (c === ")") { stack.pop(); out += c; }
    else if (c === "," && /\d/.test(s[i - 1] || "") && /\d/.test(s[i + 1] || "") && !(stack.length && stack[stack.length - 1] === 1)) out += ".";
    else out += c; } return out;
}
function evaluate(src, xv) {
  if (String(src).length > 1000) throw Error("Expression is too long (max 1000 characters)");
  scopeX = xv === undefined ? null : xv;
  if (/[\d.]\s+[\d.]/.test(src)) throw Error("Missing operator between numbers");   // "2 3" is not 23
  if (numFormat().comma) src = commaToDot(String(src));
  const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/√/g, "sqrt").replace(/∛/g, "cbrt").replace(/\s+/g, "").toLowerCase();
  const t = s.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[-+*/^%!().,;]/g) || [];
  if (t.join("") !== s) throw Error("Unrecognised character");
  let i = 0, pct = false;
  const peek = () => t[i], next = () => t[i++];
  function expr() { let v = term(); while (peek() === "+" || peek() === "-") { const o = next(); pct = false; let r = term(); if (pct) r = v * r; pct = false; const s = o === "+" ? v + r : v - r; v = Math.abs(s) < 1e-12 * Math.max(Math.abs(v), Math.abs(r)) ? 0 : s; } return v; }   // 1−0.9−0.1 must be 0, not −2.8e−17
  function term() {
    let v = unary();
    for (;;) {
      const p = peek();
      if (p === "*" || p === "/") { next(); const r = unary(); if (p === "/" && r === 0) throw Error("Cannot divide by zero"); v = p === "*" ? v * r : v / r; }
      else if (p && (/^[a-z]/.test(p) || p === "(")) v *= unary();
      else return v;
    }
  }
  function unary() { if (peek() === "-") { next(); return -unary(); } if (peek() === "+") { next(); return unary(); } return power(); }
  function power() { const b = postfix(); if (peek() === "^") { next(); return Math.pow(b, unary()); } return b; }
  function postfix() {
    let v = atom();
    for (;;) {
      if (peek() === "!") { next(); v = fact(v); }
      else if (peek() === "%") { next(); v /= 100; pct = true; }
      else return v;
    }
  }
  function atom() {
    const x = next();
    if (x === undefined) throw Error("Incomplete expression");
    if (x === "(") { const v = expr(); if (next() !== ")") throw Error("Missing )"); return v; }
    if (/^[\d.]/.test(x)) return parseFloat(x);
    if (x === "ans") return lastAns;
    if (has(CONST, x)) return CONST[x];
    if (has(variables, x)) return x === "x" && scopeX !== null ? scopeX : variables[x];
    if (has(FN, x)) {
      if (peek() !== "(") throw Error(x + " needs ( )");
      next(); const args = [];
      if (peek() !== ")") { args.push(expr()); while (peek() === "," || peek() === ";") { next(); args.push(expr()); } }
      if (next() !== ")") throw Error("Missing )");
      return FN[x](...args);
    }
    throw Error("Unexpected '" + x + "'");
  }
  const v = expr();
  if (i < t.length) throw Error("Unexpected '" + t[i] + "'");
  if (!isFinite(v)) throw Error("Math error: result is not a real number");
  return v;
}

/* ---------- Keys that act on "the last number" (x², x³, 1/x): find where that operand starts ---------- */
function lastOperandStart(s) {
  const one = str => {   // start of the operand that ends at the end of str, or -1
    let j = str.length; while (j > 0 && /[!%]/.test(str[j - 1])) j--; if (j === 0) return -1;
    if (str[j - 1] === ")") { let d = 0; for (let k = j - 1; k >= 0; k--) { if (str[k] === ")") d++; else if (str[k] === "(") { d--; if (d === 0) { let m = k; while (m > 0 && /[a-zA-Z√∛]/.test(str[m - 1])) m--; return m; } } } return -1; }
    const head = str.slice(0, j); let m = head.match(/(?:\d+\.?\d*|\.\d+)(?:e[+−-]?\d+)?$/i) || head.match(/(?:π|ans|pi|[a-z])$/i); return m ? j - m[0].length : -1;
  };
  let s0 = one(s); if (s0 < 0) return -1;
  while (s0 > 0 && s[s0 - 1] === "^") { const p = one(s.slice(0, s0 - 1)); if (p < 0) break; s0 = p; }   // 2^3 then x² is (2^3)², as on a Casio
  return s0;
}
function wrapLast(expr, kind) {   // kind: "sq" | "cube" | "inv"; returns the new expression, or null if there is nothing to act on
  const s0 = lastOperandStart(expr); if (s0 < 0) return null; const op = expr.slice(s0);
  return expr.slice(0, s0) + (kind === "inv" ? "1÷(" + op + ")" : "(" + op + ")" + (kind === "sq" ? "^2" : "^3"));
}
const expSuffix = (expr, power) => (/[\d.]$/.test(expr) ? "" : expr ? "×1" : "1") + "e" + power;   // "5" then k → "5e3"; the prefix is part of the number, so 1÷5k is 1÷5000

/* ---------- Formatting ---------- */
const fmt = (n, d = 10) => {
  if (!isFinite(n)) return "–";
  const a = Math.abs(n);
  if (a !== 0 && (a >= 1e15 || a < 1e-9)) return n.toExponential(8).replace(/\.?0+e/, "e");
  const dec = d >= 8 && a !== 0 && a < 1 ? Math.min(25, d + Math.ceil(-Math.log10(a))) : d;   // small answers keep about 10 significant digits (0.0000077426, not 0.0000077426 rounded to 5)
  const x = Number(n.toFixed(dec)); return (x === 0 ? 0 : x).toLocaleString(numFormat().locale, { maximumFractionDigits: dec });
};
const money = n => isFinite(n) ? n.toLocaleString(numFormat().locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "–";
function toFraction(x) {
  if (!isFinite(x)) return null; if (Number.isInteger(x)) return { n: x, d: 1 };
  const sg = x < 0 ? -1 : 1, a = Math.abs(x); let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = a;
  for (let i = 0; i < 40; i++) {
    const ai = Math.floor(b), h2 = ai * h1 + h0, k2 = ai * k1 + k0; h0 = h1; h1 = h2; k0 = k1; k1 = k2;
    if (k1 > 9999) return null;
    if (Math.abs(a - h1 / k1) <= 1e-11 * Math.max(1, a)) return { n: sg * h1, d: k1 };
    const fr = b - ai; if (fr < 1e-14) break; b = 1 / fr;
  }
  return null;
}
function fracStr(f) {
  const sg = f.n < 0 ? "−" : "", n = Math.abs(f.n), w = Math.floor(n / f.d), r = n % f.d;
  if (f.d === 1) return sg + n; if (w === 0) return sg + r + "/" + f.d; return sg + w + " " + r + "/" + f.d;
}
function toDMS(x) {
  if (!isFinite(x)) return "–"; const sg = x < 0 ? "−" : "", a = Math.abs(x); let d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 6000) / 100;
  if (s >= 60) { s = 0; m++; } if (m >= 60) { m = 0; d++; }
  return sg + d + "°" + m + "′" + fmt(s, 2) + "″";
}
const CONSTS = [
  ["c", "Speed of light", "299792458", "m/s"], ["g", "Standard gravity", "9.80665", "m/s²"], ["G", "Gravitational constant", "6.6743e-11", "m³/(kg·s²)"],
  ["h", "Planck constant", "6.62607015e-34", "J·s"], ["q", "Elementary charge", "1.602176634e-19", "C"], ["mₑ", "Electron mass", "9.1093837015e-31", "kg"],
  ["mₚ", "Proton mass", "1.67262192369e-27", "kg"], ["mₙ", "Neutron mass", "1.67492749804e-27", "kg"], ["u", "Atomic mass unit", "1.66053906660e-27", "kg"],
  ["Nₐ", "Avogadro constant", "6.02214076e23", "1/mol"], ["k", "Boltzmann constant", "1.380649e-23", "J/K"], ["R", "Gas constant", "8.314462618", "J/(mol·K)"],
  ["F", "Faraday constant", "96485.33212", "C/mol"], ["ε₀", "Vacuum permittivity", "8.8541878128e-12", "F/m"], ["μ₀", "Vacuum permeability", "1.25663706212e-6", "N/A²"],
  ["σ", "Stefan–Boltzmann", "5.670374419e-8", "W/(m²·K⁴)"], ["α", "Fine-structure constant", "7.2973525693e-3", ""], ["a₀", "Bohr radius", "5.29177210903e-11", "m"],
  ["R∞", "Rydberg constant", "10973731.568160", "1/m"], ["Vₘ", "Molar volume (STP)", "0.02241396954", "m³/mol"], ["atm", "Standard atmosphere", "101325", "Pa"]
];
