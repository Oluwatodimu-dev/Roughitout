# Rough It Out
**Rough it out first. Know the numbers fast.** Built by **Deevah Dev**.

A Casio-style scientific calculator, 39 solvers and Ask AI (photo and word problems). Works offline. No sign-up. Run it locally with `npm install` (if dependencies are added in future) and `npm run serve`, or host the folder over HTTPS to install it as an app.

## Features
- Calculator: brackets, correct order of operations, sin/cos/tan, logs, powers, factorials, DEG/RAD, phone-style percent, history, keyboard.
- Casio-style: inverse/hyperbolic trig, DEG/RAD/GRA, nPr/nCr, GCD/LCM, root, mod, Int/Frac, Ran#, memory + variables A B C D X Y M, 21 constants, S⇔D fractions, ° ′ ″, FIX/SCI/ENG.
- Solvers: loan, savings goal, investment growth, profit and break-even, VAT/discount, split bill, % change, BMI, fuel, quadratic, dates, units, **Nigeria PAYE 2026**, currency, graph plotter, number bases + bitwise, statistics with frequencies, regression (7 models, ŷ and x̂), distributions, polynomials to degree 4, simultaneous equations, **inequalities**, **numeric equation solver**, **ratio**, matrices (det, inverse, rank, RREF, A^n, eigenvalues), vectors (dot, cross, unit, projection), complex numbers (powers, roots), integral/derivative/Σ/Π, function table, **spreadsheet** (formulas, SUM/AVG/MIN/MAX/COUNT), **prime factors**, cash flow NPV/IRR, loan schedule, depreciation, angle and polar conversions, and a 90+ unit converter.
- Layout: solvers are grouped into 8 categories with search, filter chips and a "recently used" row; bottom navigation bar on phones, side-by-side on desktop.
- **Scan a sum:** photograph a printed calculation and read it **offline** (no internet, no AI). See `scanner/README.md` for measured accuracy and limits.
- **Private sync and Settings:** keep history, memory, spreadsheet and settings on all your devices, end-to-end encrypted with a recovery key only you hold (no email or password accounts). Backup/restore, erase.
- **Languages:** English, French, Spanish, Portuguese (full) and Hausa, Yorùbá, Igbo, Nigerian Pidgin (beta, need native review). Add or fix text in `lang/tr/*.txt`, then `npm run lang`.
- **Ask AI:** scan a problem with the camera or type a word problem. Needs the small server in `server/` (your key stays on the server).
- **Show the steps** under the main solvers (loan, PAYE, quadratic, VAT and more).
- **Live exchange rates** (tap "Get live rate"; daily rates from ExchangeRate-API, saved 24 h, falls back to the saved or typed rate offline).
- Installable app (PWA) with offline mode, light/dark themes.

## Files
`index.html` · `calculator.css` · `engine.js` (math) · `tools.js` + `tools2.js` (solvers) · `calculator.js` (screens) · `ask.js` + `config.js` + `server/` (AI) · `sw.js` · `manifest.webmanifest` · `icons/` · `legal/` (privacy, terms) · `store/LISTING.md` + `store/screenshots/` · `tests/` · `MARKET.md`

## Run locally

Requires Node.js 18 or newer. From the repository root:

```bash
npm run serve
```

Then open the local address printed in the terminal. Serving over HTTP is recommended because the service worker and private sync require an HTTP(S) origin.

## Test
- `npm test`: math, AI server and project lint. `node tests/test.js`: 280+ checks (engine, every solver, steps, live-rate logic).
- `node tests/server.test.js`: 45 checks of the AI server, Pro codes and simulated payments.
- `python3 tests/ui_test.py`: 70 clicks-through in a real browser (keys, memory, solvers, Ask AI).
- `python3 tests/pwa_and_shots.py`: offline-install checks and store screenshots (needs `pip install playwright && playwright install chromium`).

## Business
`BUSINESS_PLAN.md` (honest plan and risks) and `node scripts/economics.js` (test your pricing and AI cost before launch).

## Design and brand
- Palette comes from the logo: charcoal, white and orange `#ff8a00`. Dark and light themes follow the device setting. Colour tokens are at the top of `calculator.css`; `python3 tests/contrast.py` checks every text/background pair meets WCAG AA (4.5:1).
- Layout: a bottom navigation bar on phones (Calculator, Solvers, Scan, Ask AI) that becomes a top navigation on screens 820 px and wider, where the calculator and the solver panel sit side by side. Tested at 360, 390, 768, 1280 px and landscape phone. Small-height phones get a compact keypad.
- `python3 tests/visual_check.py` captures 20 screens (phone, small phone, tablet, desktop, landscape; dark and light) so you can look at the whole interface after any change.
- Logo files are generated from your original artwork: `brand/logo-original.png` is the source (never shipped); `python3 scripts/make-brand.py` rebuilds the header lockups (dark and light), the clean logo, every app icon, the favicon, the share image and `store/feature-graphic.jpg`. Replace the original and rerun to change the logo everywhere.

## Deploy
See **DEPLOY.md**. Short version: `RELEASE=1 SITE_URL=... API_URL=... CONTACT_EMAIL=... LEGAL_COUNTRY=... node scripts/build.js`, then upload `dist/`.

## (older notes) Publish
1. Upload the folder to any HTTPS host (Netlify, Vercel, Cloudflare Pages, GitHub Pages).
2. Fill `[CONTACT EMAIL]` and `[COUNTRY/STATE]` in `legal/*.html`; have a lawyer review.
3. Confirm the PAYE bands against the Nigeria Tax Act 2025.
4. For Play Store: wrap with Bubblewrap (Trusted Web Activity). For App Store: Capacitor. See `store/LISTING.md`.

## Turn on Ask AI
1. Deploy `server/` (see `server/README.md`) with your `ANTHROPIC_API_KEY`, `ALLOWED_ORIGIN` and daily limits.
2. Put its address in `config.js`.
3. Do one real test with a photo. The build environment had no internet, so the real AI call was tested only against a fake AI.

## Independent audit
An external audit (24 Nov 2026) found 83 issues. `AUDIT_RESPONSE.md` lists every one with its status: what was fixed and tested, what is still open and why, and what needs a person (lawyer, real devices, live payment test). Read it before launch. `server/README.md` documents every server setting.

## Check your live deployment
`node scripts/smoke.js https://YOUR-SITE --api https://YOUR-SERVER --ask --pay` tests headers, files, legal pages, server, sync and payments on the real thing. Then work through `DEVICE_TEST.md` on real phones. `LEGAL_REVIEW_PACK.md` is what to hand your lawyer and accountant. `MARKET.md` has the dated competitor, tax, fee and AI-cost research.

## Not built yet
Email-and-password accounts (sync uses a recovery key instead, by design), handwriting recognition, native-speaker review of the beta languages, and translation of the step-by-step sentences that contain numbers (they stay English).


## Licence and use

Rough It Out is proprietary software. This public repository is provided for viewing only; no rights to copy, modify, redistribute, or commercially use the code are granted. See [`LICENSE`](LICENSE).

**Deployment note:** the privacy and terms pages intentionally contain build-time placeholders. A release build is designed to reject unresolved legal placeholders. Complete the required site, contact, date, and jurisdiction details and obtain appropriate legal review before deploying a public production site. See `LEGAL_REVIEW_PACK.md` and `DEPLOY.md`.
