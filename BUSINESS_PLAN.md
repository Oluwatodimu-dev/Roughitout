# Rough It Out: business plan (honest version)

**By Deevah Dev.** Nobody can guarantee a billion-dollar outcome, and this document does not pretend to. It shows how a product like this could become a large business, what has to be true for that, and how to test each step cheaply. Every number below is an assumption to replace with your own measurements. Competitor facts were checked once (see `MARKET.md`) and must be re-checked before any pitch.

## Update: what was added since the first draft
Offline photo scanning of printed sums (free to run, no AI cost), private end-to-end-encrypted sync, four more languages plus French, Spanish and Portuguese, a live-deployment test script, a device test sheet and a legal/tax review pack. Offline scanning matters commercially: it removes AI cost for the most common photo task, and the AI is kept for word problems and handwriting.

## What exists today
A free, offline, installable calculator with a Casio-style scientific mode, 39 solvers (loans, Nigeria PAYE, matrices, statistics, graphing, finance), AI help for photo and word problems, a Pro plan, a hardened deploy pipeline and store listings. The cost to run it is small and capped by design.

## Why it can grow
1. **Daily-use habit.** A calculator is opened many times a week. Utilities with habits are cheap to retain.
2. **Money questions people already have.** Loans, PAYE take-home pay, VAT, break-even and fuel/generator cost are searched constantly. Solvers that answer "what will this cost me" are shareable (the Copy results button) and rank in search.
3. **Students.** Maths homework is a huge, recurring need. Photo-solving is proven demand (competitors charge for it).
4. **Low marginal cost.** Everything except Ask AI runs on the user's phone, so free users cost almost nothing.

## Path (each step has a stop/go test)
| Stage | Goal | How | Go signal |
|---|---|---|---|
| 1. Launch | 1,000 weekly users | Deploy, share in student and small-business WhatsApp/Facebook groups, TikTok demos of the PAYE and photo solver | 30%+ come back within 7 days |
| 2. Prove value | 50+ paying users | Pro plan at a local price, with the Upgrade button | 2%+ of weekly users pay; AI cost per paying user under 40% of price |
| 3. Scale distribution | 100,000 monthly users | Search pages per solver, Play Store, referrals, campus ambassadors | Cost to acquire a user below one month of Pro margin |
| 4. B2B | First 3 paying partners | White-label loan, savings and PAYE calculators for banks, fintechs, HR/payroll tools; schools licences | Signed pilot with a named customer |
| 5. Expand | New countries | Local tax tools (Ghana, Kenya, South Africa, UK), translations, local payments | Same retention and payment rates as Nigeria |

## What the numbers say (November 2026 inputs)
With one strong model for everyone the free tier loses money. With `MODEL_FREE` (a cheap model) and a small free daily limit, the default example earns about a 40% margin; run `node scripts/economics.js` with your own exchange rate, price and measured usage. Competitor maths apps charge about $40–$100 a year (see `MARKET.md`), so a Pro price of a few hundred to a couple of thousand naira a month is plausible, but it must be tested with real buyers.

## Money model
- **Free:** everything offline, plus a small daily number of AI questions.
- **Pro (monthly code):** higher AI limit, later: step-by-step exports, saved plans, no ads.
- **B2B licences:** per-seat or per-embed pricing for organisations.
- Use `node scripts/economics.js '{"mau":50000,"price":1500}'` to test pricing, AI cost per question, free-question limits and break-even before you change anything. The script also prints how many monthly users a billion a year would need at your numbers, as a reality check, not a forecast.

## Risks to manage
- **AI cost spikes:** hard daily caps per person and in total are built in; refunds on failed calls prevent unfair limits.
- **Copycats:** calculators are easy to copy. Defence: distribution, local tax know-how, brand, and B2B relationships.
- **Accuracy and liability:** results are estimates with disclaimers; tax rules change. Keep a dated "rules verified" note per country solver and re-verify each tax year.
- **Platform rules:** app stores restrict in-app payments (see `capacitor/README.md`).
- **Privacy:** no accounts, no ads, no analytics today. If you add analytics or ads, update the privacy policy first.
- **Single founder:** automate tests (done), document deploys (done), and plan support time.

## Next 30 days
1. Deploy (see `DEPLOY.md`), do the real-photo test, get legal review.
2. Recruit 20 testers (students, traders, a bookkeeper). Watch them use it; fix what confuses them.
3. Ship a Paystack payment page and test a real purchase end to end.
4. Publish 5 solver landing pages (PAYE, loan repayment, VAT, break-even, generator fuel cost) and 5 short demo videos.
5. Measure: weekly returners, Ask AI questions per user, Pro conversion, AI cost per question. Feed these into `scripts/economics.js`.
