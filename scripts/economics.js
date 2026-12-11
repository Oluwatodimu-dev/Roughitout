// Unit economics for Rough It Out. Change the numbers, see if the business works.
//   node scripts/economics.js                         (uses the example numbers below)
//   node scripts/economics.js '{"mau":50000,"price":1500}'
// Every number here is YOUR assumption. Replace the examples with real prices and real measured usage.
const base = {
  mau: 20000,                  // monthly active users
  payingShare: 0.03,           // share of users who pay for Pro each month (measure this; 2-5% is a common guess for utility apps, not a promise)
  price: 1500,                 // Pro price per month, in your currency
  paymentFeePct: 0.015,        // Paystack Nigeria local cards: 1.5% + ₦100, flat fee waived under ₦2,500, total capped at ₦2,000 (checked Nov 2026; re-check paystack.com/pricing)
  paymentFlat: 100, flatWaivedBelow: 2500, paymentCap: 2000,
  proQuestionsPerDay: 6,       // average AI questions per paying user per active day
  proActiveDays: 12,           // days a paying user asks questions each month
  freeQuestionsPerUser: 3,     // average AI questions per free user per month
  // AI cost per question is computed from tokens. Default prices: Claude Sonnet 5.5 at $2 per million input and $10 per million output tokens
  // (October 2026, as quoted from Anthropic's pricing page by third-party trackers; confirm at platform.claude.com/docs/en/about-claude/pricing).
  usdRate: 1500,               // your currency per US dollar: CHECK TODAY'S RATE, this is a placeholder
  inPerM: 2, outPerM: 10,      // USD per million tokens, model used for PRO
  freeInPerM: 0.1, freeOutPerM: 0.5,   // model used for FREE questions: Claude Haiku 5.5 listed at $0.10 / $0.50 (Oct 2026). Set the same as Pro to use one model for everyone.
  textInTokens: 450, outTokens: 450, photoShare: 0.4, photoTokens: 2000,   // typical question: ~350-token system prompt + question; ~1,300-2,200 tokens for a photo
  costPerQuestion: null,       // set a number to override the token-based figure (in your currency)
  fixedMonthly: 25000          // hosting, domain, tools, support time
};
const questionCost = (i, free) => i.costPerQuestion !== null && i.costPerQuestion !== undefined ? i.costPerQuestion : ((i.textInTokens + i.photoShare * i.photoTokens) * (free ? i.freeInPerM : i.inPerM) + i.outTokens * (free ? i.freeOutPerM : i.outPerM)) / 1e6 * i.usdRate;
const feePerPayment = i => Math.min(i.paymentCap, i.price * i.paymentFeePct + (i.price < i.flatWaivedBelow ? 0 : i.paymentFlat));
const run = o => {
  const i = { ...base, ...o }; const cqPro = questionCost(i, false), cqFree = questionCost(i, true); const payers = i.mau * i.payingShare, free = i.mau - payers;
  const revenue = payers * i.price, fees = payers * feePerPayment(i);
  const aiPro = payers * i.proQuestionsPerDay * i.proActiveDays * cqPro, aiFree = free * i.freeQuestionsPerUser * cqFree;
  const profit = revenue - fees - aiPro - aiFree - i.fixedMonthly, perPayerMargin = i.price - feePerPayment(i) - i.proQuestionsPerDay * i.proActiveDays * cqPro;
  // users needed to cover fixed costs, assuming the same paying share and free usage
  const contribPerUser = i.payingShare * perPayerMargin - (1 - i.payingShare) * i.freeQuestionsPerUser * cqFree;
  return { costPerProQuestion: Math.round(cqPro * 100) / 100, costPerFreeQuestion: Math.round(cqFree * 100) / 100, payers: Math.round(payers), revenue: Math.round(revenue), paymentFees: Math.round(fees), aiCostPro: Math.round(aiPro), aiCostFree: Math.round(aiFree), fixed: i.fixedMonthly, profit: Math.round(profit), marginPct: revenue ? Math.round(profit / revenue * 1000) / 10 : 0, perPayerMargin: Math.round(perPayerMargin), breakEvenMau: contribPerUser > 0 ? Math.ceil(i.fixedMonthly / contribPerUser) : null, annualProfit: Math.round(profit * 12) };
};
module.exports = { run, base, questionCost, feePerPayment };
if (require.main === module) {
  const over = process.argv[2] ? JSON.parse(process.argv[2]) : {}, r = run(over);
  console.log("Assumptions:", JSON.stringify({ ...base, ...over })); console.log("Per month:", JSON.stringify(r, null, 2));
  if (r.breakEvenMau === null) console.log("WARNING: each extra user loses money. Raise the price, cut free questions, or lower AI cost.");
  console.log("To reach 1,000,000,000 per year in profit at this profit-per-user you would need about " + (r.profit > 0 ? Math.round(1e9 / 12 / (r.profit / (over.mau || base.mau))).toLocaleString() : "∞") + " monthly users. Treat that as a sanity check, not a forecast.");
}
