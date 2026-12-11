# Legal and tax review pack: Rough It Out

**For your lawyer and your accountant.** I (the AI that helped build this) am not a lawyer or a tax adviser and cannot give legal or tax sign-off. Nobody can do that for you except a qualified professional. This pack makes their job fast: it lists exactly what the app does with data and money, what the legal pages claim, what the tax solver calculates, and the specific questions that need an answer. Draft date: November 2026.

## 1. What the app is
A free calculator and 39 solvers that run on the user's device, plus optional online features: Ask AI, private sync, live exchange rates and a paid Pro plan. Operator: Deevah Dev (**confirm the legal entity**: individual, sole proprietor or company; registered name and address).

## 2. Data inventory (what is collected, where, who handles it)
| Feature | What leaves the device | Who receives it | Stored? | Retention |
|---|---|---|---|---|
| Calculator, solvers, scan a sum | Nothing. The scanner reads photos on the device. | – | Settings and history in the browser only | Until the user clears them |
| Live exchange rate (optional button) | Currency codes, plus the user's IP address (by nature of any web request) | ExchangeRate-API (open.er-api.com) | Rates cached on device 24 h | – |
| Ask AI (optional) | Question text and/or one photo (shrunk to 1280 px) | Operator's server, then Anthropic (US) as AI provider | Operator's server keeps only in-memory counters; nothing written to disk or logs by design. Anthropic's own retention applies. | Counters reset daily |
| Private sync (optional) | An encrypted blob and a random vault id. The key never leaves the user's devices. | Operator's server (hosting provider also processes) | Encrypted blob on server disk | Deleted by user, or after 400 days without use |
| Pro purchase (optional) | Payment details go to Paystack, not to the operator. Paystack sends the operator a payment reference, amount and currency. | Paystack | Payment reference and Pro code on the server | **Decide**: how long to keep payment references (tax and dispute needs) |
| Hosting (website, server) | IP address and request metadata in the host's logs | Hosting providers | Per provider | Per provider |
No accounts, no analytics, no advertising, no cookies, no email addresses collected by the app.

## 3. Questions for the lawyer
1. **Entity and liability.** What entity should operate this and sign the Terms? Do we need to register a business (CAC) before taking payments or listing on app stores?
2. **Data protection law.** Is the operator a data controller under the Nigeria Data Protection Act 2023 for Ask AI, sync and Pro data? Is registration with the NDPC, a data-protection officer or an annual audit required at this scale? Does GDPR/UK GDPR apply to European or British users (stores are global)? Do we need Standard Contractual Clauses or similar for sending Ask AI content to Anthropic (US)?
3. **Privacy policy.** Does `legal/privacy.html` contain every required element (controller identity and contact, lawful basis, purposes, recipients, international transfers, retention, user rights and how to exercise them, complaint route, children)? Are statements such as "stores nothing" accurate given hosting-provider logs?
4. **Children.** The app suits students. Is an age limit or parental-consent wording needed for Ask AI, and what do the Play Store and App Store require (Families policy, age rating)?
5. **Sensitive content.** Users may photograph documents. Is the "do not photograph IDs or bank details" warning enough?
6. **Terms of Use.** Review the AI disclaimer, "estimates not advice" clauses, limitation of liability, governing law, and enforceability for consumers in Nigeria and abroad.
7. **Pro plan and consumers.** Required price display, refund and cancellation rules (Federal Competition and Consumer Protection Act), the "no automatic renewal" wording, and what happens to a code that is shared or resold. Complete the refund policy text for the build (`REFUND_POLICY`).
8. **Taxes on the operator's own income.** VAT on digital services, income tax, and whether Paystack's records are enough.
9. **Tax tools disclaimer.** Is the current disclaimer enough for a PAYE calculator under Nigerian rules, or must the app say more (for example that it is not a tax filing tool)? Any rule on publishing tax-rate information without a licence?
10. **Name and marks.** Trademark search for "Rough It Out" (Nigeria, and markets you will sell in) and for the app icon. Domain ownership.
11. **Third-party terms.** Compliance with Anthropic's usage policies for an AI feature aimed at the public (including minors), Paystack's merchant terms, and ExchangeRate-API's attribution requirement (already shown as "Rates By Exchange Rate API").
12. **App stores.** Google Play and Apple policies on external payment for digital features, data-safety and privacy-label answers (see `store/LISTING.md`), and the iPhone in-app-purchase rule.
13. **Crypto and export.** The sync feature uses standard encryption (AES-256-GCM, HKDF). Any local rules on shipping encryption? Typically none for consumer apps, but confirm.
14. **Open-source and fonts.** The app ships no third-party code or fonts. The scanner model was trained on fonts that exist only on the build machine; the model contains no font files. Confirm there is no licence issue with that training process.
15. **Disclosure to users of beta translations.** Is labelling Hausa, Yorùbá, Igbo and Pidgin as "beta" enough?

## 4. Nigerian PAYE sign-off for the accountant
**Rules implemented** (from secondary sources, November 2026; **not** checked against the Act's text): Nigeria Tax Act 2025 in force 1 January 2026. Yearly taxable income bands: 0% to ₦800,000; 15% next ₦2.2m; 18% next ₦9m; 21% next ₦13m; 23% next ₦25m; 25% above ₦50m. No consolidated relief allowance. Rent relief = lower of 20% of annual rent and ₦500,000. Pay at or below the national minimum wage (₦70,000 per month; editable) is exempt. Pension = employee percentage (default 8%) of pensionable pay (basic + housing + transport; defaults to gross). Other deductions (NHF, NHIS, and so on) are entered by the user from the payslip.

**Please confirm each of these**, and mark anything wrong:
- [ ] The six bands and their rates and widths.
- [ ] Rent relief formula and the ₦500,000 cap, and who may claim it.
- [ ] Minimum-wage exemption: threshold, whether it is tested on gross pay, and its legal basis.
- [ ] Which deductions reduce taxable income (pension, NHF, NHIS, life insurance, mortgage interest, others) and their caps, so the form can name them correctly.
- [ ] Whether employer pension or other contributions affect the calculation.
- [ ] Anything missing that a typical employee would need (for example development levy, benefits in kind, bonuses, irregular income, part-year employment).
- [ ] The wording of the on-screen note and of the "estimate only" disclaimer.

**Worked examples produced by the app** (compare each against an independent calculation):

| Scenario | Monthly gross | Pensionable pay | Pension % | Other yearly deductions | Yearly rent | Taxable income / year | PAYE / year | PAYE / month |
|---|---|---|---|---|---|---|---|---|
| Minimum wage earner | ₦70,000 | same as gross | 8% | ₦0 | ₦0 | n/a (exempt) | ₦0.00 | ₦0.00 |
| Just above minimum wage | ₦80,000 | same as gross | 8% | ₦0 | ₦0 | ₦883,200.00 | ₦12,480.00 | ₦1,040.00 |
| Mid salary, no rent claim | ₦250,000 | same as gross | 8% | ₦0 | ₦0 | ₦2,760,000.00 | ₦294,000.00 | ₦24,500.00 |
| Published example (rent + NHF/NHIS) | ₦500,000 | same as gross | 8% | ₦180,000 | ₦1,500,000 | ₦5,040,000.00 | ₦697,200.00 | ₦58,100.00 |
| Pension on part of pay | ₦500,000 | ₦300,000 | 8% | ₦180,000 | ₦1,500,000 | ₦5,232,000.00 | ₦731,760.00 | ₦60,980.00 |
| High earner | ₦2,500,000 | same as gross | 8% | ₦0 | ₦6,000,000 | ₦27,100,000.00 | ₦5,163,000.00 | ₦430,250.00 |

Arithmetic check I did by hand: ₦250,000 a month → ₦3,000,000 a year, less pension ₦240,000 = ₦2,760,000 taxable → 15% × ₦1,960,000 = ₦294,000. ₦2.5m a month → ₦27.1m taxable → ₦330,000 + ₦1,620,000 + ₦2,730,000 + 23% × ₦2.1m = ₦5,163,000. These match the app. They prove the arithmetic, **not** that the rules are right.

## 5. Where the code and text are
Privacy: `legal/privacy.html`. Terms: `legal/terms.html`. PAYE: `tools.js` (search "paye"). Tests that pin the numbers: `tests/test.js` (search "paye"). Data flows: `server/server.js`, `sync.js`, `ask.js`, `scan.js`. Store answers: `store/LISTING.md`.
