# Deploying Rough It Out (by Deevah Dev)

Two parts: **the app** (static files, free hosting) and **the AI server** (tiny Node service, only needed for Ask AI). The app works fully without the server.

## 0. What you need
- A domain, for example `roughitout.app` (optional but recommended; hosts give a free address too).
- A free account on a static host: **Cloudflare Pages**, **Netlify** or **Vercel**.
- For Ask AI: an Anthropic API key and a Node host (**Render** blueprint included).
- Node 18+ on your computer to run the build.

## 1. Deploy the AI server first (skip if you don't want Ask AI yet)
1. Push this folder to a private GitHub repo.
2. Render → New → Blueprint → pick the repo (it reads `server/render.yaml`).
3. In Render's dashboard set `ANTHROPIC_API_KEY` (your key) and `ALLOWED_ORIGIN` (your app address, e.g. `https://roughitout.app`, no trailing slash).
4. Keep `LIMIT_GLOBAL_PER_DAY` low at first. Cost per question depends on the model price on Anthropic's pricing page; set the cap so the worst day fits your budget.
5. Open `https://YOUR-SERVER/health`. You should see `"configured": true`.
6. **Send one real photo question** from the app. Automated tests used a fake AI, so this is the one check only you can do.

## 1b. Turn on Pro payments (optional, Paystack)
Everything below is built and tested against a simulated Paystack; **make one real test payment** before you announce Pro.
1. In Paystack, create a **Payment Page** for your Pro price. Set its callback/redirect to your site address (for example `https://roughitout.app/`). Paystack adds `?reference=...` when sending the buyer back; the app swaps that for their Pro code automatically.
2. In Paystack settings, set the **webhook URL** to `https://YOUR-SERVER/api/paystack/webhook`.
3. In the server settings add: `LICENSE_SECRET` (a long random string; keep it secret, changing it invalidates all codes), `PAYSTACK_SECRET` (your Paystack secret key), `PRO_PRICE_MINOR` (price in kobo, e.g. `150000` for ₦1,500), `PRO_DAYS` (default 31), `PRO_LIMIT_PER_DAY` (default 200).
4. Build the app with `PRO_URL=https://your-paystack-page-link` so the Upgrade button appears.
5. `GET /health` should show `"pro": true, "payments": true`.
- Give a code by hand (gift, bank transfer): `cd server && LICENSE_SECRET=... node issue-license.js 31 "note"`.
- Cancel a code: add its id to `REVOKED_LICENSES` (comma separated) and redeploy.
- The server stores only payment references and codes in `claims.json` (set `DATA_DIR` to a persistent disk, or accept that codes can be re-issued by hand if the free host restarts; buyers already hold their code on their device).
- Apple blocks selling digital features by other means inside iPhone apps; see `capacitor/README.md`.

## 2. Build the app
```
SITE_URL=https://roughitout.app \
API_URL=https://roughitout-api.onrender.com \
CONTACT_EMAIL=you@yourmail.com \
LEGAL_COUNTRY=Nigeria \
REFUND_POLICY="Contact us within 7 days of buying if you have not used it." \
PRO_URL=https://paystack.shop/pay/your-page \
RELEASE=1 node scripts/build.js
```
- `RELEASE=1` stops the build if anything is unfinished (placeholders, non-https addresses).
- Leave `API_URL` out if you are not using Ask AI yet, and `PRO_URL` out if you are not selling Pro.
- The build writes `dist/`: the files, your legal pages with your details, security headers with your server's address, and a fresh cache version so users always get updates.

## 3. Upload `dist/`
- **Cloudflare Pages / Netlify:** drag-and-drop `dist/` (or connect the repo with build command `RELEASE=1 node scripts/build.js`, publish directory `dist`, and the same variables). `_headers` is picked up automatically.
- **Vercel:** deploy `dist/`; `vercel.json` carries the headers.
- Turn on HTTPS and attach your domain. HTTPS is required for installing and offline mode.

## 4a. Run the automatic live check
```
node scripts/smoke.js https://YOUR-SITE --api https://YOUR-SERVER --ask
PAYSTACK_SECRET=... PRO_PRICE_MINOR=... node scripts/smoke.js https://YOUR-SITE --api https://YOUR-SERVER --pay
```
It checks security headers, every file the app needs offline, your legal pages (no placeholders), the AI server, that other websites are refused, private sync, one real AI answer, and a simulated payment. Fix every FAIL. Then do `DEVICE_TEST.md` on real phones, and give `LEGAL_REVIEW_PACK.md` to your lawyer and accountant.

## 4. After it is live (10-minute check)
- [ ] Open the site on a phone: install it ("Add to Home Screen" / Install app), switch to airplane mode, open it: it must still work.
- [ ] Try: `7×6=`, a loan solver, the matrix solver, and Ask AI with a real photo.
- [ ] `https://YOUR-SITE/legal/privacy.html` shows your email and country (no brackets).
- [ ] Check headers at securityheaders.com (expect A or A+).
- [ ] Submit `https://YOUR-SITE/sitemap.xml` in Google Search Console.
- [ ] Paste your link into WhatsApp: the preview image and title should appear.

## 5. Updating later
Change files → `RELEASE=1 node scripts/build.js` → upload `dist/` again. Visitors get a "A new version is ready" prompt.

## 6. Google Play (Android app)
1. Install Bubblewrap: `npm i -g @bubblewrap/cli`, then `bubblewrap init --manifest https://YOUR-SITE/manifest.webmanifest` (package name suggestion: `com.deevahdev.roughitout`).
2. `bubblewrap build`, upload the `.aab` to Play Console (one-time developer fee applies; check current price).
3. Copy the app-signing SHA-256 fingerprint from Play Console into `twa/assetlinks.json.template`, save it as `.well-known/assetlinks.json` in your site, redeploy. This removes the browser address bar.
4. Fill the store listing from `store/LISTING.md` and upload `store/screenshots/` (retake `9-ask-ai` with your real server).
5. Data-safety form: see `store/LISTING.md` (Ask AI sends text/photos for processing; nothing stored by you).

## 7. Apple App Store
Needs a Mac, an Apple developer account and a native wrapper (Capacitor). Not required for launch: iPhone users can install from Safari (Share → Add to Home Screen).

## 8. Running costs and safety
- Static hosting: free tiers are enough to start.
- Ask AI is your only variable cost. Daily caps (per person and global) are in the server settings; raise them only as revenue grows.
- Never put the API key in the app or in git. Rotate it in the Anthropic console if it leaks.
- The AI server keeps no questions or photos and sets no cookies.

## 9. Before you tell the public
- [ ] Have a lawyer review `legal/privacy.html` and `legal/terms.html`.
- [ ] Confirm PAYE bands against the Nigeria Tax Act 2025 (rates change; the solver says so).
- [ ] Decide your Pro tier (payments are not built).
- [ ] Re-verify competitor pricing in `MARKET.md` before using it in any pitch.

## Testing commands
| Command | What it checks |
|---|---|
| `npm test` | 280+ math checks, AI server + Pro + payments (simulated), money model, project lint |
| `node tests/build.test.js` | the release build |
| `python3 tests/ui_test.py` | clicks through the app in Chromium (70 checks) |
| `APP_DIR=dist python3 tests/ui_test.py` | the same on the built site with real security headers |
| `python3 tests/pwa_and_shots.py` | offline install + regenerates screenshots |
| `python3 tests/contrast.py` | accessibility colour contrast |
Browser tests need `pip install playwright pillow && playwright install chromium`.

## What changed after the independent audit (read this before deploying)
The server now **refuses to start in production** without `ALLOWED_ORIGIN` and a persistent `DATA_DIR`, and it needs a paid Render plan (or any host with a disk). Set `TRUST_PROXY=1` and `TRUST_PROXY_HOPS`, then check `GET /api/whoami` ignores a forged `X-Forwarded-For`. Build the site with `LOG_RETENTION_DAYS` (how long your host keeps logs; shown in the privacy policy). Beta languages are **left out of release builds** unless you set `SHOW_BETA_LANGS=1`. See `server/README.md` and `AUDIT_RESPONSE.md`.

## Cost-saving setup (recommended)
`MODEL_FREE` now defaults to `claude-haiku-5-5` and free answers are capped (`FREE_MAX_TOKENS`); keep `MODEL` as the strong one for Pro. With free questions on the strong model the default numbers in `scripts/economics.js` lose money; with this split they earn a margin. Keep `LIMIT_PER_IP_PER_DAY` small (default 5) and set `LIMIT_GLOBAL_PER_DAY` to your daily budget.

## Private sync on the server
Sync needs no extra setup: the same server stores encrypted vaults. On a free host the disk is wiped on restart, so set `DATA_DIR` to a persistent disk, or users will have to turn sync on again (their devices keep their data). Limits: `SYNC_MAX_BYTES` (256 KB per vault), `SYNC_PER_HOUR`, `SYNC_CREATES_PER_DAY`, `SYNC_MAX_VAULTS`, `SYNC_RETAIN_DAYS` (400).
