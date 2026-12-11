# Rough It Out – market, pricing and rules check

By Deevah Dev. **Last researched: November 2026.** Most sources are comparison sites and blogs that quote the vendors' own pages; where they disagree, both numbers are shown. Prices change often: open each vendor's own pricing page before you use a number in a pitch or ad.

## 1. Math-solver competitors (US-dollar list prices, Oct–Nov 2026)
| App | Free | Paid | Notes |
|---|---|---|---|
| Photomath (Google) | Scanning and step-by-step explanations for symbolic maths are free | Plus $9.99/month; $69.99/year on Photomath's site (one source says $59.99; US App Store shows "from $5.99") | Plus adds animated tutorials and deeper hints. Maths only. |
| Symbolab | Answers, limited steps | Pro $9.95/month, $39.95/year (a few sources show $6.99/month) | Strong for college maths. |
| Mathway | Answers only | $9.99/month, $39.99/year | Steps are paid. |
| Gauth | 1 free solve (guest), 3/day signed in | Plus $11.99/month; $99.99/year (offers lower) | Multi-subject, AI tutor. |
| Wolfram Alpha Pro | Basic | about $60/year (students about $5/month billed yearly) | Not a camera-first app. |
| Microsoft Math Solver | Was free | – | **Sources conflict:** one reports it retired in July 2025 (site now points to Math Assistant in Microsoft education products); older lists still show it as free. Check before citing. |
| Google and Apple built-in calculators, Calculator+ and similar | **Not checked in this round.** | | Check feature lists and prices yourself. |

**What this means for pricing:** the maths-solver leaders charge about $40–$100 a year. Photomath gives step-by-step maths free, so a photo scanner alone is not a paid feature. Rough It Out's edge is different: offline Nigeria-aware money tools (PAYE, loans, VAT, generator cost), 39 solvers and a Casio-style calculator in one free app, with AI for word problems as the paid extra. A Pro price far below these (for example a few hundred to a couple of thousand naira a month) is realistic; test it.

## 2. Nigerian PAYE tools
Many paid Excel templates (roughly $5–$25), plus free web calculators. Few put PAYE inside a free offline app with a general calculator. This is a real gap, but PAYE calculators are easy to copy; keep the rules current and visible ("rules checked on <date>").

## 3. Nigeria personal income tax (Nigeria Tax Act 2025, in force 1 January 2026)
Cross-checked across several secondary sources (BusinessDay, PwC-quoting summaries, payroll providers). **Not checked against the Act text itself.**
- Bands on yearly taxable income: 0% to ₦800,000; 15% next ₦2.2m; 18% next ₦9m; 21% next ₦13m; 23% next ₦25m; 25% above ₦50m.
- The old consolidated relief allowance is gone. Rent relief: 20% of rent paid, capped at ₦500,000, for people who can show rent paid.
- People earning at or below the national minimum wage (₦70,000 a month, 2024 Act; a review was being demanded in 2026) pay no PAYE. The solver uses ₦70,000 as an editable field.
- Pension (employee): 8% of monthly emoluments, never less than basic + housing + transport (not total gross). The solver has a separate "pensionable pay" field.
- NHF (2.5%) and NHIS/NHIA (5% of basic, employee share): sources disagree on whether NHF is compulsory or based on basic or gross. The solver asks you to enter the yearly amounts from your payslip.
- PAYE goes to the State Internal Revenue Service; other taxes to the Nigeria Revenue Service.
The tests reproduce a published worked example (₦500,000/month gross, ₦697,200 yearly PAYE) and the exemption and band edges. **Still needs a Nigerian tax professional's sign-off** (see LEGAL_REVIEW_PACK.md).

## 4. Payment fees (Paystack Nigeria, 2026)
Local cards and bank channels: 1.5% + ₦100 (the ₦100 is waived under ₦2,500), total capped at ₦2,000. International cards: 3.9% + ₦100. Flutterwave advertises about 1.4% on local cards. Paystack may require a registered business for a live account; confirm during sign-up. Source: Paystack support pages and several 2026 comparison articles.

## 5. AI costs (Claude API, per million tokens, Oct 2026 as quoted from Anthropic's pricing page by trackers)
Sonnet 5.5: $2 input / $10 output. Haiku 5.5: $0.10 / $0.50. A typical Ask AI question (about 450 text tokens in, 450 out, a photo adds roughly 1,300–2,200 input tokens) costs about half a US cent on Sonnet and a fraction of that on Haiku. `node scripts/economics.js` turns this into naira once you set today's exchange rate. **Result:** on one strong model for everyone, free questions would make the business lose money; with a cheap model for free users and the strong one for Pro it earns a healthy margin at the example numbers. The server supports this (`MODEL_FREE` vs `MODEL`).

## 6. Things I could not verify
Real-device behaviour, live payments, and the legal wording are covered by `DEVICE_TEST.md`, `scripts/smoke.js` and `LEGAL_REVIEW_PACK.md`. Google/Apple calculator competitors, Calculator+ pricing and regional app-store prices were not checked.
