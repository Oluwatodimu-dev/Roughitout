# Launch checklist (in order)

Tick each box when it is really done. `npm run preflight` prints this list and checks everything a computer can check. Two launch paths: **A. free-only web launch** (recommended first) and **B. full launch with Pro and the Play Store**. Do all of A before B.

## A. Free-only web launch
### Decide and register (days)
- [ ] Decide who operates Rough It Out (you or a registered company) and use that name in the Terms
- [ ] Buy the domain and note the exact https address
- [ ] Search that "Rough It Out" is free to use as a name and icon in the countries you will sell in
- [ ] Set up a support inbox and decide who answers it (shown on the legal pages and in Settings)

### Professional review (usually the longest wait: start now)
- [ ] Give `LEGAL_REVIEW_PACK.md` to a lawyer; get the privacy policy and terms reviewed and corrected
- [ ] Give section 4 of the same pack to an accountant; get every PAYE rule and the six worked examples confirmed or corrected
- [ ] Write the refund policy sentence (one line) with the lawyer
- [ ] If either professional changes a rule, ask for the change in `tools.js` (PAYE) or `legal/*.html` and rerun `npm test`

### Deploy (a day)
- [ ] Create the server (DEPLOY.md step 1) on a plan with a **persistent disk**, with your AI key, `ALLOWED_ORIGIN` = your site address, `LICENSE_SECRET` (32+ characters), `DATA_DIR`, `TRUST_PROXY` + `TRUST_PROXY_HOPS`, and `LIMIT_GLOBAL_TOKENS_PER_DAY`
- [ ] Check `curl -H "X-Forwarded-For: 9.9.9.9" https://YOUR-SERVER/api/whoami` does NOT return 9.9.9.9
- [ ] Find out how many days your host keeps server logs and set `LOG_RETENTION_DAYS` when you build (the privacy policy states it)
- [ ] Set a spending limit or alert in your AI provider's dashboard
- [ ] Run `npm run preflight` with your real settings (add `-- --no-pro` for a free-only launch) until it says automatic checks pass
- [ ] Build with `RELEASE=1`, upload `dist/`, turn on https, attach the domain
- [ ] Run `node scripts/smoke.js https://YOUR-SITE --api https://YOUR-SERVER --ask` and fix every FAIL
- [ ] Check the site at securityheaders.com (expect A or A+)

### Real devices (a few hours)
- [ ] Work through `DEVICE_TEST.md` sections A to D and F on at least one low-end Android and one iPhone
- [ ] Install the app, switch to airplane mode, confirm it still works
- [ ] Scan a printed sum with the camera, offline
- [ ] Ask AI with a photo; check the question counter and the plan line
- [ ] Sync between two real devices

### People and wording (a week, in parallel)
- [ ] Get a native speaker to review each beta language you want to keep (Hausa, Yorùbá, Igbo, Pidgin); release builds leave them out by default; add `SHOW_BETA_LANGS=1` only after review
- [ ] Have 15 to 20 real users (students, traders, a bookkeeper) try it while you watch; fix what confuses them
- [ ] Re-check any competitor price before you quote it anywhere (MARKET.md lists what was and was not checked)

### Announce
- [ ] Record the version, date and results of the checks above somewhere you can find them
- [ ] Tell people. Watch the AI bill and the inbox daily for the first two weeks; adjust `LIMIT_GLOBAL_PER_DAY` if needed

## B. Pro payments and the Play Store (only after A is live and stable)
### Payments
- [ ] Open a Paystack account (check whether a registered business is required) and create a Payment Page at your price
- [ ] Set its callback to your site and the webhook to `https://YOUR-SERVER/api/paystack/webhook`
- [ ] Add `PAYSTACK_SECRET`, `PRO_PRICE_MINOR`, `PRO_DAYS` to the server; build with `PRO_URL`
- [ ] Complete `DEVICE_TEST.md` section E in Paystack test mode, then one real small payment and refund it
- [ ] Run `node scripts/economics.js` with real measured usage and today's exchange rate; adjust price and limits

### Google Play
- [ ] Pay the developer fee and create the app; build with Bubblewrap (DEPLOY.md section 6)
- [ ] Add `.well-known/assetlinks.json` with the signing fingerprint; redeploy
- [ ] Retake the Ask AI screenshot with your real server (the current one uses a pretend answer)
- [ ] Complete the data-safety form from `store/LISTING.md`; check Google's current payments policy for digital features
- [ ] Submit; fix review feedback

### iPhone (optional)
- [ ] Needs a Mac, an Apple developer account and Apple's in-app-purchase rules (see `capacitor/README.md`). Safari "Add to Home Screen" already works.
