# Store listing – Rough It Out (Google Play / App Store)
**Developer name:** Deevah Dev

**App name (30 chars max):** Rough It Out: Smart Calculator
**Subtitle / short description (80 max):** Scientific calculator + 39 solvers + AI help for photo and word problems.
**Category:** Tools (Play) · Utilities or Finance (App Store)
**Price:** Free
**Keywords:** calculator, scientific calculator, loan calculator, PAYE, tax calculator Nigeria, savings goal, break-even, VAT, BMI, unit converter, graphing, offline

## Full description
Rough It Out is a calculator that answers real questions, not only "what is 12 × 7".

**Casio-style scientific calculator**
Brackets, correct order of operations, percentages that work like you expect, sin/cos/tan, logs, powers, factorials, degrees or radians, history and keyboard support.

**Scientific features**
Trig, inverse and hyperbolic functions, DEG/RAD/GRAD, nPr, nCr, GCD, LCM, roots, mod, random numbers, memory and variables (A B C D X Y M), 21 physical constants, fraction (S⇔D) and degrees-minutes-seconds display, FIX/SCI/ENG formats.
Statistics with frequencies, 9 regression models, normal/binomial/Poisson distributions, equations up to degree 4, simultaneous equations, inequalities, equation solver, ratio, matrices (determinant, inverse, rank, eigenvalues), vectors, complex numbers, integrals and derivatives, function tables, spreadsheet, prime factors, CALC/VERIFY formulas, engineering prefixes, base-N and bitwise logic, NPV/IRR, loan schedule, depreciation and a 90+ unit converter.

**Scan a sum (works offline)**
Photograph a printed calculation and the app reads it on your phone. No internet, nothing uploaded.

**Your data, your devices**
Optional private sync with a recovery key only you hold. Backup and restore. Available in English, French, Spanish and Portuguese, with Hausa, Yorùbá, Igbo and Pidgin in beta.

**Ask AI**
Photograph a maths problem or type a word problem and get worked steps and a clear answer. (Needs internet.)

**Solvers for real life**
• Loan repayment: monthly payment, total cost, total interest
• Savings goal: how much to save monthly
• Investment growth with monthly top-ups
• Profit and break-even for small businesses
• Nigeria PAYE take-home pay (2026 tax bands)
• VAT and discount · Split bill and tip · Percentage change
• BMI and healthy weight range · Trip and generator fuel cost
• Quadratic equations · Graph plotter · Days between dates
• Currency converter with live daily rates (or type your own)
• "Show the steps" explains how each answer was worked out
• Binary/hex converter · 93 units to convert between

**About the photo scanner**
Works best with a clear, well-lit photo of a printed calculation, one line at a time. It does not read handwriting. In our tests on fonts it had never seen, 92% of clean printed sums were read exactly right, but stacked damage (blur, glare, tilt and low resolution together) cut that to about half, so the app always shows what it read and the answer for you to check.

**Private and fast**
Works offline. No account. Your history stays on your device.

*Results are estimates. Not financial, tax or medical advice.*

## In-app purchase / pricing note
Pro is a monthly code bought on your website (Paystack). On the Play Store, check Google's current payments policy for digital features before linking to outside payment; on iPhone see `capacitor/README.md`.

## Required answers
- **Data collected:** only if the user turns on a cloud feature. Ask AI: text and photos are sent to process the answer (not stored by us). Private sync: encrypted data we cannot read. Scan a sum: nothing leaves the device. Details: text and photos are sent to process the answer (not stored by us, not used for ads). Otherwise none. **Data shared:** none (the optional live-rate button contacts open.er-api.com; disclose it). (Update if you add ads or analytics.)
- **Content rating:** Everyone. **Contains ads:** No (this version).
- **Privacy policy URL:** host `legal/privacy.html` and paste the link.

## Graphics
`store/feature-graphic.jpg` (1024×500, Google Play feature graphic) and `icons/icon-512.png` (app icon) are generated from your logo by `scripts/make-brand.py`.

## Screenshots (ready, 1080×1920, in store/screenshots/)
1-calculator · 2-solvers · 3-loan-steps · 4-paye (light) · 5-graph · 6-calculator-light · 7-desktop · 8-functions · 9-ask-ai · 10-statistics · 11-matrix · 12-spreadsheet · 13-converter · 14-scan · 15-settings-sync · 16-francais (1280×800, for web listings)
Captions: "Calculate anything" · "Solvers for real life" · "Know your loan cost" · "Your 2026 take-home pay" · "Graph any formula" · "Works offline"

## Packaging to the stores
Wrap this PWA with Capacitor or Bubblewrap (Trusted Web Activity) once it is hosted over HTTPS. Apple needs a developer account and a native wrapper.
