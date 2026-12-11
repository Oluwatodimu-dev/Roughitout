"use strict";
/* Rough It Out – solvers (needs engine.js) */
/* ---------- Problem solvers ---------- */
const pmt = (P, r, n) => r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
const U = (name, f) => [name, f];
const UNITS = [
  U("km → miles", x => x * 0.621371), U("miles → km", x => x / 0.621371), U("kg → pounds", x => x * 2.204623), U("pounds → kg", x => x / 2.204623),
  U("°C → °F", x => x * 9 / 5 + 32), U("°F → °C", x => (x - 32) * 5 / 9), U("litres → US gallons", x => x * 0.264172), U("US gallons → litres", x => x / 0.264172),
  U("metres → feet", x => x * 3.28084), U("feet → metres", x => x / 3.28084), U("cm → inches", x => x / 2.54), U("inches → cm", x => x * 2.54),
  U("hectares → acres", x => x * 2.471054), U("acres → hectares", x => x / 2.471054), U("km/h → mph", x => x * 0.621371), U("mph → km/h", x => x / 0.621371)
];
const need = (v, ...ids) => ids.forEach(i => { if (!isFinite(v[i])) throw Error("Fill in every field with a number"); });
const fillTpl = (tpl, args) => String(tpl).replace(/\{(\d+)\}/g, (_, i) => args[+i]);
const vErr = (tpl, ...args) => Object.assign(Error(fillTpl(tpl, args)), { tpl, args });   // tpl is the translatable template; args are filled in when it is shown
function chk(v, id, label, min, max, o = {}) {   // one place for "is this input sensible?": clear message, never a silent nonsense answer
  const x = v[id]; if (!isFinite(x)) throw Error("Fill in every field with a number");
  if (o.whole && !Number.isInteger(x)) throw vErr("{0} must be a whole number", label);
  if (x < min || x > max || (o.above && x <= min)) throw o.hint ? vErr(o.hint) : o.above ? vErr("{0} must be above {1}", label, fmt(min, 6)) : vErr("{0} must be between {1} and {2}", label, fmt(min, 6), fmt(max, 6)); return x;
}
const TOOLS = [
  { id: "loan", t: "Loan repayment", d: "Monthly payment, total cost and interest.", f: [["P", "Loan amount", 5000000], ["r", "Yearly interest rate (%)", 25], ["y", "Years to repay", 3]],
    run: v => { chk(v, "P", "Loan amount", 0.01, 1e15); chk(v, "r", "Yearly interest rate (%)", 0, 1000); chk(v, "y", "Years to repay", 1 / 12, 100, { hint: "The loan must last from one month (0.09 years) to 100 years" }); const n = Math.round(v.y * 12), m = pmt(v.P, v.r / 1200, n); return [["Monthly payment", money(m)], ["Total you will pay", money(m * n)], ["Total interest", money(m * n - v.P)]]; } },
  { id: "save", t: "Savings goal", d: "How much to save each month to reach a target.", f: [["G", "Target amount", 1000000], ["i", "Amount saved already", 0], ["r", "Yearly return (%)", 10], ["y", "Years", 2]],
    run: v => { chk(v, "G", "Target amount", 0.01, 1e15); chk(v, "i", "Amount saved already", 0, 1e15); chk(v, "r", "Yearly return (%)", -50, 1000); chk(v, "y", "Years", 1 / 12, 100, { hint: "The period must last from one month (0.09 years) to 100 years" }); const n = Math.round(v.y * 12), r = v.r / 1200, g = r === 0 ? 1 : Math.pow(1 + r, n), need2 = v.G - v.i * g; const m = r === 0 ? need2 / n : need2 * r / (g - 1); if (m < 0) return [["Result", "You already reach the goal"]]; return [["Save each month", money(m)], ["Total you deposit", money(m * n + v.i)], ["Growth earned", money(v.G - m * n - v.i)]]; } },
  { id: "grow", t: "Investment growth", d: "Compound growth with monthly top-ups.", f: [["P", "Starting amount", 100000], ["a", "Monthly addition", 10000], ["r", "Yearly return (%)", 12], ["y", "Years", 10]],
    run: v => { chk(v, "P", "Starting amount", 0, 1e15); chk(v, "a", "Monthly addition", 0, 1e15); chk(v, "r", "Yearly return (%)", -50, 1000); chk(v, "y", "Years", 0, 100); const n = Math.round(v.y * 12), r = v.r / 1200, g = Math.pow(1 + r, n), fv = v.P * g + (r === 0 ? v.a * n : v.a * (g - 1) / r), put = v.P + v.a * n; return [["Final value", money(fv)], ["You put in", money(put)], ["Growth earned", money(fv - put)]]; } },
  { id: "biz", t: "Profit & break-even", d: "Know your margin and the units you must sell.", f: [["c", "Cost per unit", 600], ["p", "Selling price per unit", 1000], ["F", "Fixed costs (rent, salaries…)", 200000]],
    run: v => { chk(v, "c", "Cost per unit", 0, 1e12, { above: true }); chk(v, "p", "Selling price per unit", 0, 1e12, { above: true }); chk(v, "F", "Fixed costs (rent, salaries…)", 0, 1e15); if (v.p <= v.c) throw Error("Price must be above cost to make profit"); const u = v.p - v.c; return [["Profit per unit", money(u)], ["Margin (of price)", fmt((u / v.p) * 100, 2) + "%"], ["Markup (on cost)", fmt((u / v.c) * 100, 2) + "%"], ["Break-even units", fmt(Math.ceil(v.F / u), 0)], ["Break-even revenue", money(Math.ceil(v.F / u) * v.p)]]; } },
  { id: "vat", t: "VAT / tax & discount", d: "Add tax, remove tax or apply a discount.", f: [["a", "Amount", 10000], ["r", "Tax rate (%)", 7.5], ["d", "Discount (%)", 0]],
    run: v => { chk(v, "a", "Amount", 0, 1e15); chk(v, "r", "Tax rate (%)", 0, 100); chk(v, "d", "Discount (%)", 0, 100); const disc = v.a * (1 - v.d / 100); return [["After discount", money(disc)], ["Add tax → total", money(disc * (1 + v.r / 100))], ["Tax part", money(disc * v.r / 100)], ["Tax already inside amount", money(v.a - v.a / (1 + v.r / 100))], ["Amount without tax", money(v.a / (1 + v.r / 100))]]; } },
  { id: "split", t: "Split bill & tip", d: "Fair share per person.", f: [["b", "Bill total", 20000], ["t", "Tip (%)", 10], ["n", "People", 4]],
    run: v => { chk(v, "b", "Bill total", 0, 1e15); chk(v, "t", "Tip (%)", 0, 200); chk(v, "n", "People", 1, 1000, { whole: true }); const T = v.b * (1 + v.t / 100); return [["Total with tip", money(T)], ["Each person pays", money(T / v.n)]]; } },
  { id: "pct", t: "Percentage change", d: "How much something went up or down.", f: [["a", "Old value", 800], ["b", "New value", 1000]],
    run: v => { chk(v, "a", "Old value", -1e15, 1e15); chk(v, "b", "New value", -1e15, 1e15); if (v.a === 0) throw Error("Old value cannot be 0"); const c = (v.b - v.a) / Math.abs(v.a) * 100; return [["Change", fmt(c, 2) + "%"], ["Difference", fmt(v.b - v.a, 4)], ["Direction", c > 0 ? "Increase" : c < 0 ? "Decrease" : "No change"]]; } },
  { id: "bmi", t: "BMI & healthy weight", d: "Body mass index from weight and height.", f: [["w", "Weight (kg)", 70], ["h", "Height (cm)", 170]],
    run: v => { need(v, "w", "h"); if (v.h < 30 || v.h > 272) throw vErr("Height is in centimetres: type 170, not 1.7"); if (v.w < 2 || v.w > 500) throw vErr("Weight is in kilograms: for example 70"); const m = v.h / 100, b = v.w / (m * m); return [["BMI", fmt(b, 1)], ["Category", b < 18.5 ? "Underweight" : b < 25 ? "Healthy range" : b < 30 ? "Overweight" : "Obese"], ["Healthy weight range", fmt(18.5 * m * m, 1) + " – " + fmt(24.9 * m * m, 1) + " kg"], ["Note", "A screening guide, not a diagnosis"]]; } },
  { id: "fuel", t: "Trip & fuel cost", d: "What a journey or a generator costs to run.", f: [["k", "Distance (km) or hours", 120], ["e", "Distance per litre (or litres per hour: use 1)", 10], ["p", "Price per litre", 900]],
    run: v => { chk(v, "k", "Distance (km) or hours", 0, 1e9); chk(v, "e", "Distance per litre (or litres per hour: use 1)", 0, 1e6, { above: true }); chk(v, "p", "Price per litre", 0, 1e9); const L = v.k / v.e; return [["Litres needed", fmt(L, 2)], ["Fuel cost", money(L * v.p)]]; } },
  { id: "quad", t: "Quadratic equation", d: "Solve ax² + bx + c = 0.", f: [["a", "a", 1], ["b", "b", -3], ["c", "c", 2]],
    run: v => { need(v, "a", "b", "c"); if (v.a === 0) { if (v.b === 0) throw Error("Not an equation"); return [["x", fmt(-v.c / v.b)]]; } const D = v.b * v.b - 4 * v.a * v.c; if (D >= 0) { const sq = Math.sqrt(D), q = -(v.b + (v.b >= 0 ? sq : -sq)) / 2, ra = q / v.a, rb = q === 0 ? 0 : v.c / q, [plus, minus] = v.b >= 0 ? [rb, ra] : [ra, rb]; return [["Discriminant", fmt(D)], ["x₁", fmt(plus)], ["x₂", fmt(minus)]]; } /* no subtraction of nearly equal numbers, so x = −1e−8 is found exactly */  const re = -v.b / (2 * v.a), im = Math.sqrt(-D) / (2 * v.a); return [["Discriminant", fmt(D)], ["x₁", fmt(re) + " + " + fmt(Math.abs(im)) + "i"], ["x₂", fmt(re) + " − " + fmt(Math.abs(im)) + "i"]]; } },
  { id: "date", t: "Days between dates", d: "Deadlines, loan terms, pregnancy, contracts.", f: [["s", "From", new Date().toISOString().slice(0, 10), "date"], ["e", "To", new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10), "date"]],
    run: v => { const a = Date.parse(v.s), b = Date.parse(v.e); if (isNaN(a) || isNaN(b)) throw Error("Pick both dates"); const raw = Math.round((b - a) / 864e5), d = Math.abs(raw), rows = [["Days", fmt(d, 0)], ["Weeks", fmt(d / 7, 1)], ["Approx. months", fmt(d / 30.4375, 1)]]; if (raw < 0) rows.push(["Note", "The end date is before the start date, so the gap is shown as a positive number"]); return rows; } },
  { id: "unit", t: "Quick conversions", d: "One-tap pairs: km↔mi, °C↔°F, kg↔lb and more.", f: [["x", "Value", 1], ["u", "Conversion", 0, "select"]],
    run: v => { need(v, "x"); const [n, fn] = UNITS[v.u]; return [[n, fmt(fn(v.x), 6)]]; } },
  { id: "paye", t: "Nigeria PAYE (2026)", d: "Take-home pay under the Nigeria Tax Act 2025 bands.", f: [["g", "Monthly gross salary (₦)", 500000], ["b", "Monthly pensionable pay: basic + housing + transport (blank = same as gross)", ""], ["p", "Employee pension (% of pensionable pay)", 8], ["o", "Other yearly deductions you can claim, e.g. NHF, NHIS (₦)", 180000], ["r", "Yearly rent paid (₦)", 1500000], ["w", "Minimum wage per month (₦), tax-free at or below", 70000]],
    note: "Bands: 0% to ₦800k, 15% to ₦3m, 18% to ₦12m, 21% to ₦25m, 23% to ₦50m, 25% above. Rent relief is the lower of 20% of rent or ₦500,000 (the old consolidated relief no longer exists). Pay at or below the minimum wage is exempt. Pension uses basic + housing + transport, not total gross. NHF/NHIS rules differ between sources, so enter the amounts on your payslip. Rules last checked November 2026 against secondary sources: confirm with your State Revenue Service or the Nigeria Revenue Service.",
    run: v => { need(v, "g", "p", "o", "r"); if (v.g < 0 || v.p < 0 || v.p > 100 || v.o < 0 || v.r < 0) throw Error("Enter positive amounts (pension 0 to 100%)"); const W = isFinite(v.w) ? v.w : 70000, G = v.g * 12, base = isFinite(v.b) && v.b > 0 ? v.b : v.g, pen = base * 12 * v.p / 100, rr = Math.min(0.2 * v.r, 500000);
      if (v.g <= W) return [["PAYE / year", money(0)], ["PAYE / month", money(0)], ["Why", "Pay at or below the minimum wage is exempt from PAYE"], ["Pension / month", money(pen / 12)], ["Estimated take-home / month", money(v.g - pen / 12 - v.o / 12)]];
      const taxable = Math.max(0, G - pen - v.o - rr), B = [[800000, 0], [2200000, .15], [9000000, .18], [13000000, .21], [25000000, .23], [Infinity, .25]]; let left = taxable, tax = 0; for (const [w, r] of B) { const x = Math.min(left, w); tax += x * r; left -= x; if (left <= 0) break; }
      return [["Taxable income / year", money(taxable)], ["PAYE / year", money(tax)], ["PAYE / month", money(tax / 12)], ["Pension / month", money(pen / 12)], ["Estimated take-home / month", money(v.g - tax / 12 - pen / 12 - v.o / 12)], ["Effective tax rate", fmt(G ? tax / G * 100 : 0, 2) + "%"]]; } },
  { id: "fx", t: "Currency converter", d: "Convert with the rate you type in. Works offline.", f: [["a", "Amount", 100], ["f", "From (code)", "USD", "text"], ["o", "To (code)", "NGN", "text"], ["r", "Today's rate: 1 From = ? To", 1500]],
    note: "Enter a current rate from your bank or the central bank, or tap Get live rate (needs internet).",
    run: v => { need(v, "a", "r"); if (v.r <= 0) throw Error("Rate must be above 0"); const F = (v.f || "").toUpperCase(), T = (v.o || "").toUpperCase(); return [[v.a + " " + F, money(v.a * v.r) + " " + T], ["Reverse: 1 " + T, fmt(1 / v.r, 6) + " " + F], ["Reverse: " + v.a + " " + T, money(v.a / v.r) + " " + F]]; } },
  { id: "graph", t: "Graph plotter", d: "Draw any formula in x, like x^2-4 or sin(x).", f: [["f", "y = f(x)", "x^2-4", "text"], ["g", "Second curve (optional)", "", "text"], ["a", "x from", -5], ["b", "x to", 5]],
    run: v => { need(v, "a", "b"); const at = x => { try { return fmt(evaluate(v.f, x), 6); } catch (e) { return "undefined"; } }; return [["f(x from)", at(v.a)], ["f(0)", v.a <= 0 && v.b >= 0 ? at(0) : "outside range"], ["f(x to)", at(v.b)]]; }, draw: drawGraph },
  { id: "base", t: "Number bases", d: "Binary, octal, decimal and hex for developers.", f: [["n", "Number", "255", "text"], ["b", "Number is in", 0, "select", ["Decimal", "Binary", "Octal", "Hexadecimal"]], ["m", "Second number for AND / OR / XOR (optional)", "", "text"]],
    run: v => { const base = [10, 2, 8, 16][v.b], s = (v.n || "").trim().toLowerCase(), n = parseInt(s, base); if (!s || isNaN(n) || n.toString(base) !== s.replace(/^0+(?=.)/, "") || n > Number.MAX_SAFE_INTEGER) throw Error("That is not a valid whole number in that base"); const out = [["Decimal", n.toString(10)], ["Binary", n.toString(2)], ["Octal", n.toString(8)], ["Hex", n.toString(16).toUpperCase()]]; const s2 = (v.m || "").trim().toLowerCase();
      if (s2) { const m = parseInt(s2, base); if (isNaN(m) || m.toString(base) !== s2.replace(/^0+(?=.)/, "")) throw Error("The second number is not valid in that base"); const A = BigInt(n), B = BigInt(m), up = x => x.toString(base).toUpperCase(); out.push(["AND", up(A & B)], ["OR", up(A | B)], ["XOR", up(A ^ B)]); }
      if (n <= 0xFFFFFFFF) out.push(["NOT (32-bit)", (~n >>> 0).toString(base).toUpperCase()]); return out; } }
];

const HOW = {
  loan: v => { const n = Math.round(v.y * 12), r = v.r / 1200; return ["Monthly rate = " + v.r + "% ÷ 12 = " + fmt(r * 100, 4) + "%", "Number of payments = " + v.y + " years × 12 = " + n, r === 0 ? "No interest, so payment = amount ÷ payments" : "Payment = P × r ÷ (1 − (1 + r)^−n)", "Payment = " + money(pmt(v.P, r, n)), "Total paid = payment × " + n + " = " + money(pmt(v.P, r, n) * n), "Interest = total paid − loan amount"]; },
  biz: v => ["Profit per unit = price − cost = " + fmt(v.p - v.c, 2), "Margin = profit ÷ price = " + fmt((v.p - v.c) / v.p * 100, 2) + "%", "Markup = profit ÷ cost = " + fmt((v.p - v.c) / v.c * 100, 2) + "%", "Break-even units = fixed costs ÷ profit per unit = " + fmt(v.F / (v.p - v.c), 2) + ", rounded up"],
  vat: v => ["After discount = amount × (1 − " + v.d + "%) = " + money(v.a * (1 - v.d / 100)), "Tax = after-discount amount × " + v.r + "%", "Tax inside a tax-inclusive price = price − price ÷ (1 + " + v.r + "%)"],
  split: v => ["Total with tip = bill × (1 + " + v.t + "%) = " + money(v.b * (1 + v.t / 100)), "Each person = total ÷ " + v.n],
  pct: v => ["Change = (new − old) ÷ old × 100", "= (" + v.b + " − " + v.a + ") ÷ " + v.a + " × 100 = " + fmt((v.b - v.a) / Math.abs(v.a) * 100, 2) + "%"],
  bmi: v => ["BMI = weight (kg) ÷ height (m)²", "Height = " + v.h + " cm = " + fmt(v.h / 100, 2) + " m", "BMI = " + v.w + " ÷ " + fmt((v.h / 100) ** 2, 4) + " = " + fmt(v.w / (v.h / 100) ** 2, 1), "Healthy range uses BMI 18.5 to 24.9"],
  fuel: v => ["Litres = distance ÷ distance per litre = " + fmt(v.k / v.e, 2), "Cost = litres × price = " + money(v.k / v.e * v.p)],
  quad: v => { const D = v.b * v.b - 4 * v.a * v.c; return ["Discriminant D = b² − 4ac = " + fmt(D), D >= 0 ? "x = (−b ± √D) ÷ 2a" : "D is negative, so the roots are complex: x = −b ÷ 2a ± (√−D ÷ 2a)i"]; },
  grow: v => ["Monthly rate = " + v.r + "% ÷ 12", "Start amount grows by (1 + rate)^months", "Each monthly addition grows from the month it is added (future value of an annuity)"],
  save: v => ["Growth on what you already saved is subtracted from the goal", "Monthly deposit = remaining goal × rate ÷ ((1 + rate)^n − 1)", "With 0% return it is remaining goal ÷ months"],
  paye: v => { const G = v.g * 12, base = isFinite(v.b) && v.b > 0 ? v.b : v.g, pen = base * 12 * v.p / 100, rr = Math.min(.2 * v.r, 5e5), W = isFinite(v.w) ? v.w : 70000; if (v.g <= W) return ["Monthly pay " + money(v.g) + " is at or below the minimum wage " + money(W), "So no PAYE is charged"]; return ["Yearly gross = " + money(v.g) + " × 12 = " + money(G), "Pension = " + v.p + "% of pensionable pay (" + money(base * 12) + " a year) = " + money(pen), "Rent relief = lower of 20% of rent or ₦500,000 = " + money(rr), "Taxable income = gross − pension − other deductions − rent relief = " + money(Math.max(0, G - pen - v.o - rr)), "Tax is charged band by band: 0% on the first ₦800k, 15% on the next ₦2.2m, 18% on the next ₦9m, 21% on the next ₦13m, 23% on the next ₦25m, 25% above ₦50m"]; }
};

function niceStep(range) { const raw = range / 6, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag; return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag; }
function drawGraph(out, v) {
  if (!(v.b > v.a)) throw Error("x to must be larger than x from");
  const W = 720, H = 480, c = document.createElement("canvas"); c.width = W; c.height = H; c.className = "plot"; c.setAttribute("role", "img");
  const fns = [v.f, (v.g || "").trim()].filter(Boolean); c.setAttribute("aria-label", "Graph of " + fns.join(" and ")); out.append(c); { const lg = document.createElement("p"); lg.className = "attr"; lg.textContent = t("Solid line") + ": y = " + fns[0] + (fns[1] ? "   ·   " + t("Dashed line") + ": y = " + fns[1] : ""); out.append(lg); }
  const series = fns.map(fx => { const pts = []; for (let i = 0; i <= 480; i++) { const x = v.a + (v.b - v.a) * i / 480; let y; try { y = evaluate(fx, x); } catch (e) { y = NaN; } if (!isFinite(y) || Math.abs(y) > 1e9) y = NaN; pts.push([x, y]); } return pts; });
  const ys = series.flat().map(p => p[1]).filter(isFinite).sort((p, q) => p - q);
  if (!ys.length) { c.remove(); throw Error("Could not plot that. Write it using x, for example x^2-4"); }
  let lo = ys[0], hi = ys[ys.length - 1]; const p2 = ys[Math.floor(ys.length * .02)], p98 = ys[Math.ceil(ys.length * .98) - 1];
  if (hi - lo > 20 * Math.max(p98 - p2, 1e-12)) { lo = p2; hi = p98; }   // ignore wild spikes (like tan near 90°) so the real shape stays visible
  if (hi === lo) { hi += 1; lo -= 1; } const pad = (hi - lo) * .08; lo -= pad; hi += pad;
  const X = x => (x - v.a) / (v.b - v.a) * W, Y = y => H - (y - lo) / (hi - lo) * H, g = c.getContext("2d"), cs = getComputedStyle(document.body), col = n => cs.getPropertyValue(n).trim();
  g.font = "20px sans-serif"; g.lineWidth = 1; g.fillStyle = col("--mute") || "#999";
  const tick = (min, max, horiz) => { const st = niceStep(max - min); for (let t = Math.ceil(min / st) * st; t <= max; t += st) { const val = Math.abs(t) < st * 1e-9 ? 0 : t; g.strokeStyle = col("--line") || "#888"; g.beginPath(); if (horiz) { g.moveTo(X(val), 0); g.lineTo(X(val), H); } else { g.moveTo(0, Y(val)); g.lineTo(W, Y(val)); } g.stroke(); g.textBaseline = "bottom"; g.textAlign = horiz ? "center" : "left"; if (horiz) g.fillText(fmt(val, 4), Math.min(Math.max(X(val), 28), W - 28), H - 6); else g.fillText(fmt(val, 4), 6, Math.min(Math.max(Y(val) - 3, 22), H - 30)); } };
  tick(v.a, v.b, true); tick(lo, hi, false);
  g.strokeStyle = col("--mute") || "#999"; g.lineWidth = 2; g.beginPath(); if (v.a <= 0 && v.b >= 0) { g.moveTo(X(0), 0); g.lineTo(X(0), H); } if (lo <= 0 && hi >= 0) { g.moveTo(0, Y(0)); g.lineTo(W, Y(0)); } g.stroke();
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.lineWidth = 3.5; g.lineJoin = "round";
  series.forEach((pts, si) => { g.setLineDash(si ? [14, 9] : []); g.strokeStyle = si ? (col("--ink") || "#ffffff") : (col("--acc") || "#ffb83d"); g.beginPath(); let pen = false, py = 0;
    pts.forEach(([x, y]) => { if (!isFinite(y)) { pen = false; return; } const px = X(x), qy = Y(y); if (pen && Math.abs(qy - py) > H * 0.9) pen = false; pen ? g.lineTo(px, qy) : g.moveTo(px, qy); pen = true; py = qy; }); g.stroke(); });
  g.restore();
}
async function liveRate(from, to) {
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) throw Error("Use 3-letter codes such as USD and NGN");
  const key = "roughitout-fx-" + from; let saved = null;
  try { saved = JSON.parse(localStorage.getItem(key) || "null"); } catch (e) {}
  const fresh = saved && Date.now() - saved.t < 864e5;
  const pick = (d, cached) => { if (!d.rates || !(to in d.rates)) throw Error("Currency code not supported: " + to); return { rate: d.rates[to], when: new Date(d.t).toLocaleDateString(), cached }; };
  if (fresh) return pick(saved, true);
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/" + from); if (!res.ok) throw Error("HTTP " + res.status);
    const d = await res.json(); if (d.result !== "success") throw Error("bad response");
    const rec = { t: Date.now(), rates: d.rates }; try { localStorage.setItem(key, JSON.stringify(rec)); } catch (e) {}
    return pick(rec, false);
  } catch (e) {
    if (e.message.startsWith("Currency")) throw e;
    if (saved) return pick(saved, true);
    throw Error("Could not reach the rate service. Type a rate yourself instead.");
  }
}

const ICON = { loan: ["₦", 40], save: ["◎", 160], grow: ["↗", 150], biz: ["⚖", 30], vat: ["%", 330], split: ["÷", 270], pct: ["Δ", 200], bmi: ["♡", 350], fuel: ["◐", 20], quad: ["x²", 260], date: ["◷", 190], unit: ["⇄", 120], paye: ["§", 100], fx: ["$", 140], graph: ["∿", 280], base: ["01", 220] };


/* ======================= Casio-style scientific tools ======================= */
UNITS.push(U("m/s → km/h", x => x * 3.6), U("km/h → m/s", x => x / 3.6), U("knots → km/h", x => x * 1.852), U("kg → ounces", x => x * 35.27396195), U("ounces → grams", x => x * 28.349523125),
  U("calories → joules", x => x * 4.184), U("joules → calories", x => x / 4.184), U("kWh → megajoules", x => x * 3.6), U("atm → kPa", x => x * 101.325), U("psi → kPa", x => x * 6.894757),
  U("kPa → psi", x => x / 6.894757), U("mmHg → kPa", x => x * 0.133322), U("horsepower → kW", x => x * 0.745699872), U("kW → horsepower", x => x / 0.745699872), U("°C → kelvin", x => x + 273.15), U("kelvin → °C", x => x - 273.15));
const cz = x => (Math.abs(x) < 1e-12 ? 0 : x);
const nums = s => (s || "").split(/[\s,;]+/).filter(Boolean).map(Number);
const list = (s, name) => { const a = nums(s); if (!a.length || a.some(x => !isFinite(x))) throw Error(name + ": enter numbers separated by commas, spaces or new lines"); return a; };
const matrixOf = (s, name) => { const r = (s || "").trim().split(/\n+/).filter(x => x.trim()).map(x => nums(x)); if (!r.length || r.some(x => !x.length || x.length !== r[0].length || x.some(y => !isFinite(y)))) throw Error(name + ": write each row on its own line, numbers separated by spaces, same length in every row"); return r; };
const cf = (re, im, d = 6) => { re = Math.abs(re) < 1e-12 ? 0 : re; im = Math.abs(im) < 1e-12 ? 0 : im; if (!im) return fmt(re, d); if (!re) return fmt(im, d) + "i"; return fmt(re, d) + (im < 0 ? " − " : " + ") + fmt(Math.abs(im), d) + "i"; };
function gauss(A, b) { const n = A.length, M = A.map((r, i) => [...r, b[i]]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } } return M.map((r, i) => r[n] / r[i]); }
function det(A) { const n = A.length, M = A.map(r => [...r]); let d = 1; for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-14) return 0; if (p !== c) { [M[c], M[p]] = [M[p], M[c]]; d = -d; } d *= M[c][c]; for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k < n; k++) M[r][k] -= f * M[c][k]; } } return d; }
function inverse(A) { const n = A.length, M = A.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-12) return null; [M[c], M[p]] = [M[p], M[c]]; const pv = M[c][c]; for (let k = 0; k < 2 * n; k++) M[c][k] /= pv; for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c]; for (let k = 0; k < 2 * n; k++) M[r][k] -= f * M[c][k]; } } return M.map(r => r.slice(n)); }
const matMul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
const matRows = (M, t = "Row") => M.map((r, i) => [t + " " + (i + 1), r.map(x => fmt(x, 6)).join("   ")]);
function polyRoots(c) {
  while (c.length && c[0] === 0) c = c.slice(1); const n = c.length - 1;
  if (n < 1) throw Error("Enter the coefficients of an equation of degree 1 to 4"); if (n > 4) throw Error("Degrees up to 4 are supported");
  const a = c.map(x => x / c[0]), mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]], sub = (p, q) => [p[0] - q[0], p[1] - q[1]], add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const div = (p, q) => { const d = q[0] * q[0] + q[1] * q[1]; return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d]; };
  let z = [], w = [1, 0]; for (let k = 0; k < n; k++) { z.push(w); w = mul(w, [0.4, 0.9]); }
  for (let it = 0; it < 2000; it++) { let mx = 0; for (let i = 0; i < n; i++) { let pv = [1, 0]; for (let k = 1; k <= n; k++) pv = add(mul(pv, z[i]), [a[k], 0]); let q = [1, 0]; for (let j = 0; j < n; j++) if (j !== i) q = mul(q, sub(z[i], z[j])); const dz = div(pv, q); z[i] = sub(z[i], dz); mx = Math.max(mx, Math.hypot(dz[0], dz[1])); } if (mx < 1e-15) break; }
  return z.map(([re, im]) => [Math.abs(im) < 1e-7 * (1 + Math.abs(re)) ? re : re, Math.abs(im) < 1e-7 * (1 + Math.abs(re)) ? 0 : im]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}
function erfc(x) {
  const ax = Math.abs(x); let r;
  if (ax < 3) { let sum = ax, term = ax; for (let n = 1; n < 120; n++) { term *= -ax * ax / n; const add = term / (2 * n + 1); sum += add; if (Math.abs(add) < 1e-17 * Math.abs(sum)) break; } r = 1 - 2 / Math.sqrt(Math.PI) * sum; }
  else { let t = ax; for (let k = 60; k >= 1; k--) t = ax + (k / 2) / t; r = Math.exp(-ax * ax) / (Math.sqrt(Math.PI) * t); }
  return x >= 0 ? r : 2 - r;
}
const Phi = z => 0.5 * erfc(-z / Math.SQRT2);
const MAXN = 100000;
const pfmt = p => (!isFinite(p) ? "–" : p === 0 ? "0" : p < 1e-4 ? String(Number(p.toPrecision(8))) : fmt(p, 10));   // probabilities keep 8 significant digits even when tiny
const lfTable = n => { const T = new Float64Array(n + 2); for (let i = 2; i <= n + 1; i++) T[i] = T[i - 1] + Math.log(i); return T; };
const median = a => { const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
function simpsonRec(f, a, b, eps, S, fa, fb, fc, d) { const c = (a + b) / 2, l = (a + c) / 2, r = (c + b) / 2, fl = f(l), fr = f(r), SL = (c - a) / 6 * (fa + 4 * fl + fc), SR = (b - c) / 6 * (fc + 4 * fr + fb); if (d <= 0 || Math.abs(SL + SR - S) <= 15 * eps) return SL + SR + (SL + SR - S) / 15; return simpsonRec(f, a, c, eps / 2, SL, fa, fc, fl, d - 1) + simpsonRec(f, c, b, eps / 2, SR, fc, fb, fr, d - 1); }
function integrate(f0, a, b) { if (a === b) return 0; let evals = 0; const f = x => { if (++evals > 200000) throw Error("This integral is too hard to evaluate accurately. Try a smaller range or avoid jumps and spikes."); return f0(x); }; const c = (a + b) / 2, fa = f(a), fb = f(b), fc = f(c); return simpsonRec(f, a, b, 1e-11, (b - a) / 6 * (fa + 4 * fc + fb), fa, fb, fc, 30); }
const sx = (xs, p) => xs.reduce((s, x) => s + Math.pow(x, p), 0);

TOOLS.push(
{ id: "dist", t: "Distributions", d: "Normal, binomial and Poisson probabilities.", f: [["t", "Type", 0, "select", ["Normal", "Binomial", "Poisson"]], ["a", "Normal: mean μ · Binomial: trials n · Poisson: mean λ", 0], ["b", "Normal: SD σ · Binomial: probability p", 1], ["x", "Value x (or count k)", 1.96], ["q", "Normal only, optional: probability for inverse (0 to 1)", ""]],
    run: v => { need(v, "a", "b", "x");
      if (v.t === 0) { if (v.b <= 0) throw Error("σ must be above 0"); const z = (v.x - v.a) / v.b, rows = [["z-score", fmt(z, 8)], ["P(X ≤ x)", pfmt(Phi(z))], ["P(X > x)", pfmt(Phi(-z))], ["Density f(x)", pfmt(Math.exp(-z * z / 2) / (v.b * Math.sqrt(2 * Math.PI)))]]; const q = parseFloat(v.q); if (isFinite(q)) { if (q <= 0 || q >= 1) throw Error("Inverse probability must be between 0 and 1"); let lo = -40, hi = 40; for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; Phi(mid) < q ? lo = mid : hi = mid; } rows.push(["x where P(X ≤ x) = " + q, fmt(v.a + v.b * (lo + hi) / 2, 8)]); } return rows; }
      if (v.t === 1) { const n = v.a, p = v.b, k = v.x; if (n !== Math.floor(n) || n < 0 || k !== Math.floor(k) || p < 0 || p > 1) throw Error("n and k must be whole numbers and p between 0 and 1"); if (n > MAXN) throw Error("n can be at most " + MAXN.toLocaleString()); const L = lfTable(n), pm = i => (i < 0 || i > n ? 0 : p === 0 ? (i === 0 ? 1 : 0) : p === 1 ? (i === n ? 1 : 0) : Math.exp(L[n] - L[i] - L[n - i] + i * Math.log(p) + (n - i) * Math.log(1 - p))); let cdf = 0; for (let i = 0; i <= Math.min(k, n); i++) cdf += pm(i); let up = 0; for (let i = Math.max(0, k); i <= n; i++) up += pm(i); const pk = pm(k); return [["P(X = k)", pfmt(pk)], ["P(X ≤ k)", pfmt(Math.min(1, cdf))], ["P(X ≥ k)", pfmt(Math.min(1, up))], ["Mean n·p", fmt(n * p, 8)], ["SD", fmt(Math.sqrt(n * p * (1 - p)), 8)]]; }
      const l = v.a, k = v.x; if (l < 0 || k !== Math.floor(k) || k < 0) throw Error("λ must be 0 or more and k a whole number"); if (k > MAXN || l > MAXN) throw Error("λ and k can be at most " + MAXN.toLocaleString()); const top = Math.ceil(Math.max(k, l) + 40 * Math.sqrt(Math.max(1, l)) + 100), L = lfTable(top), pm = i => (l === 0 ? (i === 0 ? 1 : 0) : Math.exp(-l + i * Math.log(l) - L[i])); let cdf = 0; for (let i = 0; i <= k; i++) cdf += pm(i); let up = 0; for (let i = k; i <= top; i++) { const w = pm(i); up += w; if (i > l && w < up * 1e-18) break; } const pk = pm(k); return [["P(X = k)", pfmt(pk)], ["P(X ≤ k)", pfmt(Math.min(1, cdf))], ["P(X ≥ k)", pfmt(Math.min(1, up))], ["Mean = variance", fmt(l, 8)]]; } },
  { id: "poly", t: "Polynomial equation", d: "Solve degree 2, 3 or 4 (real and complex roots).", f: [["c", "Coefficients, highest power first", "1, -6, 11, -6", "text"]],
    run: v => { const c = list(v.c, "Coefficients"); const r = polyRoots(c); return r.map(([re, im], i) => ["x" + (i + 1), cf(re, im, 6)]); } },
  { id: "sys", t: "Simultaneous equations", d: "Solve 2, 3 or 4 unknowns.", f: [["m", "One equation per line: coefficients then the right-hand side", "2 1 5\n1 -1 1", "area"]],
    note: "Example: 2x + y = 5 is written 2 1 5.",
    run: v => { const M = matrixOf(v.m, "Equations"), n = M.length; if (n < 2 || n > 4 || M.some(r => r.length !== n + 1)) throw Error("Give 2 to 4 equations, each with (number of unknowns + 1) numbers"); const s = gauss(M.map(r => r.slice(0, n)), M.map(r => r[n])); if (!s) throw Error("No single solution: the equations are dependent or contradict each other"); return s.map((x, i) => ["xyzw"[i], fmt(x, 8)]); } },
  { id: "calc", t: "Calculus", d: "Integral, derivative, sum and product of f(x).", f: [["f", "f(x) = (angles follow DEG/RAD/GRA)", "x^2", "text"], ["m", "Operation", 0, "select", ["Integral of f(x) from a to b", "Derivative f′(a)", "Sum of f(x), x = a to b", "Product of f(x), x = a to b"]], ["a", "a", 0], ["b", "b", 3]],
    run: v => { need(v, "a", "b"); const f = x => evaluate(v.f, x);
      if (v.m === 0) return [["∫ f(x) dx", fmt(integrate(f, v.a, v.b), 8)]];
      if (v.m === 1) { const D = h => (f(v.a + h) - f(v.a - h)) / (2 * h), h = 1e-3 * Math.max(1, Math.abs(v.a)); return [["f′(" + fmt(v.a, 4) + ")", fmt((4 * D(h / 2) - D(h)) / 3, 6)]]; }
      if (!Number.isInteger(v.a) || !Number.isInteger(v.b) || v.b < v.a || v.b - v.a > 20000) throw Error("a and b must be whole numbers with a ≤ b (up to 20,000 terms)"); let s = 0, p = 1; for (let k = v.a; k <= v.b; k++) { const y = f(k); s += y; p *= y; } return [[v.m === 2 ? "Σ f(x)" : "Π f(x)", fmt(v.m === 2 ? s : p, 8)]]; } },
  { id: "table", t: "Function table", d: "Values of f(x) over a range, like Casio TABLE.", f: [["f", "f(x) =", "x^2+1", "text"], ["a", "x from", 0], ["b", "x to", 5], ["s", "Step", 1]],
    run: v => { need(v, "a", "b", "s"); if (v.s <= 0 || v.b < v.a) throw Error("Step must be above 0 and x to must not be below x from"); const n = Math.floor((v.b - v.a) / v.s + 1e-9) + 1; if (n > 60) throw Error("That is " + n + " rows. Use a larger step (max 60 rows)."); const r = []; for (let i = 0; i < n; i++) { const x = v.a + i * v.s; let y; try { y = fmt(evaluate(v.f, x), 8); } catch (e) { y = "undefined"; } r.push(["x = " + fmt(x, 6), y]); } return r; } },
  { id: "angle", t: "Angle converter", d: "Degrees, minutes, seconds, radians and gradians.", f: [["d", "Degrees", 45], ["m", "Minutes", 30], ["s", "Seconds", 0]],
    run: v => { need(v, "d", "m", "s"); const sg = v.d < 0 ? -1 : 1, dec = sg * (Math.abs(v.d) + v.m / 60 + v.s / 3600), r = dec * Math.PI / 180, f = toFraction(r / Math.PI); return [["Decimal degrees", fmt(dec, 8) + "°"], ["Degrees ° ′ ″", toDMS(dec)], ["Radians", fmt(r, 10)], ["Radians in π", f ? (f.n === 0 ? "0" : (f.n === 1 ? "" : f.n === -1 ? "−" : f.n) + "π" + (f.d === 1 ? "" : "/" + f.d)) : "not a simple fraction of π"], ["Gradians", fmt(dec * 10 / 9, 8)]]; } },
  { id: "polar", t: "Polar ⇄ rectangular", d: "Casio Pol( and Rec( conversions.", f: [["x", "x", 3], ["y", "y", 4], ["r", "r", 5], ["t", "θ (degrees)", 53.13010235]],
    run: v => { need(v, "x", "y", "r", "t"); const a = v.t * Math.PI / 180; return [["x, y → r", fmt(Math.hypot(v.x, v.y), 8)], ["x, y → θ", fmt(Math.atan2(v.y, v.x) * 180 / Math.PI, 8) + "°"], ["r, θ → x", fmt(cz(v.r * Math.cos(a)), 8)], ["r, θ → y", fmt(cz(v.r * Math.sin(a)), 8)]]; } }
);
Object.assign(ICON, { stat: ["σ", 210], reg: ["ŷ", 330], dist: ["Φ", 250], poly: ["xⁿ", 10], sys: ["=", 170], matrix: ["▦", 60], vec: ["→", 300], cplx: ["i", 130], calc: ["∫", 20], table: ["▤", 80], angle: ["∠", 180], polar: ["r∠", 340] });
Object.assign(HOW, {
  stat: v => { const x = nums(v.d), n = x.length, m = sx(x, 1) / n; return ["Mean x̄ = Σx ÷ n = " + fmt(sx(x, 1), 6) + " ÷ " + n + " = " + fmt(m, 6), "Population SD σ = √(Σ(x − x̄)² ÷ n)", "Sample SD s = √(Σ(x − x̄)² ÷ (n − 1))", "Quartiles are the medians of the lower and upper halves"]; },
  sys: () => ["Write the equations as a table of numbers", "Eliminate one unknown at a time (Gaussian elimination) until each unknown stands alone"],
  poly: () => ["All roots are found together by an iterative method (Durand–Kerner)", "Complex roots come in pairs and are shown as a + bi"],
  calc: v => [v.m === 0 ? "The integral is found by adaptive Simpson's rule, which splits the range until the answer stops changing" : v.m === 1 ? "The slope is found from f at a−h and a+h, then refined (Richardson extrapolation)" : "Each integer from a to b is put into f and the results are added or multiplied"]
});
