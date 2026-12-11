# Security

## Reporting a problem
Please email **[your contact email]** with the details and, if you can, steps to reproduce. Do not post security problems in public. We aim to reply within 3 working days and to fix confirmed problems quickly. Please give us reasonable time to fix a problem before sharing it.

## What is in scope
The website, the service worker, the AI/Pro/sync server in `server/`, and the build and deployment files. The server spends money (the AI), so abuse of limits, bypasses of the rate limiter, and anything that exposes the API key, Pro codes or payment records are especially important.

## How the project protects itself
- Strict content security policy; no `eval`; user text is written with `textContent`.
- Sync is end-to-end encrypted; the server holds only ciphertext and a hash of a write token.
- The server trusts only the proxy address it is told to, applies per-address, per-vault and global limits and a daily token budget, and refuses to start in production without a persistent disk and an allowed origin.
- Payments are checked against Paystack's own API, at exactly the price, before a code is issued.
- Automated tests cover forged headers, refund abuse, oversized bodies, restart durability and permissions (`node tests/server.test.js`).

## Operating it safely
See DEPLOY.md: set `ALLOWED_ORIGIN`, `TRUST_PROXY`/`TRUST_PROXY_HOPS`, a persistent `DATA_DIR`, a token budget and a spend alert at your AI provider; run `node scripts/smoke.js` after every deploy.
