# Rough It Out server

One small Node process (no dependencies) that provides **Ask AI**, **Pro codes and Paystack payments**, **private sync** and a few operations endpoints. It spends real money (the AI), so read "Before you go live".

## Run it
`ANTHROPIC_API_KEY=... ALLOWED_ORIGIN=https://your-site node server.js` (Node 18 or newer). `PORT=0` picks a free port. Docker: see `Dockerfile`; Render: see `render.yaml`.

## Before you go live (the server refuses to start in production without 1 to 3)
1. `ALLOWED_ORIGIN` = your website address. This stops other **websites** using your key. It cannot stop scripts, which is why the limits below exist.
2. `DATA_DIR` = a **persistent disk** (for example `/data`). Without it every restart erases sync copies and unclaimed Pro codes. (`ALLOW_EPHEMERAL=1` overrides, for testing only.)
3. `LICENSE_SECRET` (32 or more random characters) if you use Pro. Keep a copy: losing it invalidates every Pro code.
4. Behind a proxy or CDN set `TRUST_PROXY=1` and `TRUST_PROXY_HOPS` = the number of proxies in front of the server (or `IP_HEADER=cf-connecting-ip` and so on). **Check it:** `curl -H "X-Forwarded-For: 9.9.9.9" https://YOUR-SERVER/api/whoami` must not return 9.9.9.9. `node scripts/smoke.js` checks this for you.
5. Set a spending ceiling: `LIMIT_GLOBAL_TOKENS_PER_DAY` (hard stop) and a budget alert at your AI provider.
6. Free questions use the cheaper `MODEL_FREE` (default `claude-haiku-5-5`) with short answers (`FREE_MAX_TOKENS`, default 700); Pro uses `MODEL`.

## Settings (environment variables)
| Variable | Default | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | – | Your AI key. Never sent to browsers. |
| `MODEL`, `MODEL_FREE` | `claude-sonnet-5-5`, `claude-haiku-5-5` | Models for Pro and free users |
| `ALLOWED_ORIGIN` | `*` (refused in production) | Your website address |
| `REQUIRE_ORIGIN` | on when `ALLOWED_ORIGIN` is set | Refuse requests that send no Origin header |
| `TRUST_PROXY`, `TRUST_PROXY_HOPS`, `IP_HEADER` | off, 1, – | How to find the visitor's address (right-most trusted hop, or a CDN header). IPv6 is grouped by /64. |
| `LIMIT_PER_IP_PER_DAY`, `LIMIT_PER_IP_PER_MINUTE` | 5, 4 | Free limits per visitor |
| `LIMIT_GLOBAL_PER_DAY`, `LIMIT_PRO_GLOBAL_PER_DAY` | 2000, 5000 | Daily question caps for everyone |
| `LIMIT_GLOBAL_TOKENS_PER_DAY` | 0 (off) | Hard daily cap on AI tokens (counted from the AI's own usage report) |
| `PRO_LIMIT_PER_DAY`, `PRO_LIMIT_PER_MINUTE` | 200, 8 | Pro limits |
| `DAY_OFFSET_HOURS` | 1 | Daily counters reset at midnight in this UTC offset (1 = Lagos) |
| `REFUNDS_PER_HOUR` | 3 | A failed AI call (upstream 5xx/timeout) gives the question back, at most this many times an hour; bad requests never do |
| `DATA_DIR` | – | Persistent folder for sync copies, payment records, revocations and counters |
| `LICENSE_SECRET`, `LICENSE_SECRET_PREV` | – | Signs Pro codes (32+ chars). Put the old secret in `_PREV` while rotating. |
| `ADMIN_TOKEN` | – | 24+ chars; enables `GET /metrics`, `POST /api/admin/issue` and `/api/admin/revoke` (`Authorization: Bearer ...`) |
| `PAYSTACK_SECRET`, `PRO_PRICE_MINOR`, `PRO_CURRENCY`, `PRO_DAYS` | –, 0, NGN, 31 | Payments: a code is issued only for **exactly** this price |
| `PAYSTACK_REQUIRE` | – | Tie payments to this product, e.g. `metadata.product=pro` (a dotted path in Paystack's payment data) |
| `PAYSTACK_VERIFY` | on | Re-check every payment with Paystack's own API before issuing a code |
| `CLAIM_GRACE_MIN` | 10 | A buyer can re-collect their code for this long; after that it is locked |
| `TURNSTILE_SECRET` | – | Optional human check for free questions (also set `TURNSTILE_SITEKEY` when building the site) |
| `SYNC_*` | see source | Size, rate and retention limits for sync |
| `REPORTS_PER_HOUR` | 20 | Limit for opt-in error reports |
| `SHUTDOWN_MS` | 60000 | How long a stopping server waits for in-flight AI calls |

## Endpoints
`GET /health` · `GET /api/whoami` · `POST /api/solve` · `GET /api/status` · `GET /api/claim?ref=` · `POST /api/paystack/webhook` · `GET|PUT|DELETE /api/sync/:id` (PUT/DELETE need the `X-Vault-Token` header) · `GET /api/sync/:id/previous` · `POST /api/report` · admin: `GET /metrics`, `POST /api/admin/issue`, `POST /api/admin/revoke`.

## Monitoring
Logs are one JSON line per request (request id, route, status, time, plan, a daily pseudonymous tag; never questions, photos, keys or raw addresses). `GET /metrics` (with the admin token) shows counts, tokens used today and status codes. Point an uptime monitor at `/health`, and set a spend alert at your AI provider.

## Paystack events handled
`charge.success` (issue a code), `refund.processed` and `charge.dispute.create` (cancel the code). **Check these in Paystack test mode** before relying on them: the shape of their payloads is taken from Paystack's documentation, not from a live account.

## Tests
`node ../tests/server.test.js` starts real server processes and checks limits, forged headers, refunds, oversized bodies, payments, sync permissions, restarts and shutdown.
