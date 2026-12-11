# Response to "Rough It Out v2 – Full Audit Report" (24 Nov 2026)

I reproduced the findings before changing anything. Every server and maths finding I tested was **real** (for example: all 12 forged-header requests got through a limit of 5; 20 of 20 bad-image requests reached upstream against a limit of 5; `1 ÷ 5 EXP 3` gave 200). Each fix below has an automated test that failed before and passes now.

**Status words:** **Fixed** = changed and tested. **Partly** = the main risk is fixed, a stated piece is not. **Not done** = still open (reason given). **Declined** = I disagree or it is out of scope (reason given). **You** = needs a person, an account or a real device, so it cannot be done here.

## The 12 launch blockers
| # | Status | Result |
|---|---|---|
| 1 Forged `X-Forwarded-For` (S1) | **Fixed** | Address is now the one *your* proxy added, counted from the right (`TRUST_PROXY_HOPS`), or a CDN header (`IP_HEADER`); IPv6 grouped by /64; `GET /api/whoami` + `scripts/smoke.js` check your real host. Optional human check (Cloudflare Turnstile) written on both sides. **Not tested against Cloudflare itself.** |
| 2 Refund abuse (S2) | **Fixed** | Only upstream 5xx/429/timeout refunds, max 3 an hour, never the per-minute slot; image bytes checked (JPEG/PNG/WebP magic) before any upstream call. |
| 3 No persistent disk (D1) | **Fixed** | `render.yaml` has a disk and `DATA_DIR`; the server refuses to start in production without it; `/health` reports real persistence; atomic writes. **Needs a paid Render plan.** Test: data survives a restart. |
| 4 Vault id is the only credential (D2) | **Fixed** | Separate write token (HKDF, 256-bit) sent in a header; server stores only its hash; last two versions kept. |
| 5 `ALLOWED_ORIGIN` defaults to `*` (S3) | **Fixed** | Production refuses to start without it; requests with no Origin are refused when it is set. The README no longer overstates it: it stops other *websites*, not scripts. |
| 6 Quadratic cancellation (M1) | **Fixed** | Stable formula; test against `mpmath`. |
| 7 Normal/binomial upper tails (M2, M3) | **Fixed** | Tails computed directly; probabilities show 8 significant digits; tests against `scipy`. |
| 8 No input validation (M4–M8) | **Partly** | Ranges and clear messages added to every money tool, BMI, VAT/discount, split, fuel, simple interest, savings, growth, amortisation, break-even and percent-change. Other solvers keep their existing checks; I did not audit all 39. |
| 9 No indexable solver pages (E1) | **Not done** | Needs a build-time prerender of ~39 pages with real copy. Largest remaining item (see "Not done"). |
| 10 Legal placeholders and inaccurate text (L1) | **Partly / You** | Privacy and Terms rewritten to match what the app does (L2–L5). Placeholders stay on purpose (the release build refuses to ship them). A lawyer must review. |
| 11 Sync conflicts and write volume (D6, D7) | **Fixed** | Deletions travel as tombstones (and "Clear history"); server clock offset corrects fast/slow phones; one write a minute; "recent" no longer triggers a sync; limits per vault as well as per address. |
| 12 No monitoring (G5) | **Partly** | `/metrics`, structured JSON logs with request ids, a hard daily token budget, opt-in error reports. **You:** uptime monitor, Sentry-style tracking, spend alerts at the AI provider. |

## Server (S)
| ID | Status | Note |
|---|---|---|
| S4 hits stop at 50,000 | **Fixed** | Oldest entries are evicted; new visitors never locked out. |
| S5 counters reset on restart | **Partly** | Global daily counters are saved to disk. Per-address counters stay in memory (a restart forgives them). Redis for several instances: **Not done**. |
| S6 body buffering / dropped connection | **Fixed** | Early `Content-Length` check, streaming cap, a clean 413 (tested with an 8 MB body). |
| S7 free users on the strong model | **Fixed** | `MODEL_FREE` defaults to `claude-haiku-5-5`, shorter answers (700 tokens), token budget. |
| S8 off-topic / injection screening | **Partly** | Metrics and token budget added. A pre-classifier and output checks: **Not done**. |
| S9 licence tokens | **Partly** | 32-character minimum, key id, rotation (`LICENSE_SECRET_PREV`), persistent revocations, admin issue/revoke. Device binding: **Declined** (breaks legitimate multi-device use). |
| S10 204 / headers / logs / reset hour | **Fixed** | No body on 204, `Access-Control-Max-Age`, HSTS/CSP/nosniff on API replies, request ids, JSON logs, reset at midnight in `DAY_OFFSET_HOURS` (default Lagos). |
| S11 user-set AI server address | **Fixed** | Release builds pin the address; the field is hidden. |
| D3 memory and synchronous I/O | **Fixed** | LRU cache, async I/O, atomic temp-file + rename, vault count kept incrementally, size cap in memory mode. |
| D4 claim endpoint / any charge ≥ price | **Fixed** | Exact price and currency, optional product match (`PAYSTACK_REQUIRE`), re-check with Paystack's API, code collected once (10-minute grace for the same buyer). **Verify in Paystack test mode:** how your payment page carries product data. |
| D5 refunds and disputes | **Fixed** | `refund.processed` and `charge.dispute.create` cancel the code; payment records purged after 90 days. **Verify the event payloads in test mode.** |
| D8 secrets in localStorage | **Partly** | Confirmation before "turn off" (the only local copy), Pro code excluded from export, import ignores it. Non-extractable keys: **Declined** (the key must be readable so the person can write it down; the strict CSP is the protection against script injection). |
| D9 key typos | **Fixed** | 2-character check: every single wrong character and every swap of neighbours is caught (tested exhaustively); clear message before any request. Keys are now 28 characters. |

## Maths (M)
M1–M10, M12–M14, M17, M18 **Fixed** (M11 below). M16 **Fixed**: numbers follow the language (`1 234,56` in French). The "structural" advice to use decimals everywhere is **Declined** for now: binary floats are accurate to ~15 digits and money is displayed to 2 places; instead, `tests/golden/` compares loans, growth, savings, PAYE, normal/binomial/Poisson tails, quadratics and rounding with independent Python `decimal`/`mpmath`/`scipy` values, and `tests/maths.test.js` adds random-input property tests and a 6,000-string fuzz test.
- **M11 EXP and engineering keys: Fixed.** `5 EXP 3` is now the number 5000 (`1÷5e3 = 0.0002`); prefix keys behave the same.
- **M12 `2 3`: Fixed** (error "Missing operator between numbers").
- **M13 `1,5`: Fixed** in French/Spanish/Portuguese; commas inside functions stay separators, or write `round(3,14159;2)` with `;`.
- **M14 `x²` after `2^3`: Fixed**; `x²`, `x³` and `1/x` act on the last operand.
- **M17 PAYE below minimum wage: Fixed.** (The report's break-even item was already withdrawn.)

## Interface (U)
| ID | Status | Note |
|---|---|---|
| U0 `fitResult` | **Fixed** | One measurement (plus one correction), no loop; runs when the calculator is shown and on resize. A bug of mine found while testing: tabular digits are wider than the canvas measures, hence the correction. |
| U1 key names | **Fixed** | Every key has a spoken name (translated in fr/es/pt). |
| U2 live region | **Fixed** | Screen readers hear the answer on `=` and errors only. |
| U3 tab roles | **Fixed** | Bottom bar is a `nav` with `aria-current`; key pages are a toggle group. |
| U4 small text, 100vh, focus | **Partly** | Smallest text raised to 12–13 px; `100dvh`. Focus rings: the global rule is kept; I did not audit every control. |
| U5 history | **Fixed** | Delete one entry, clear all, synced as deletions. Pinning: **Not done**. |
| U6 error visibility | **Fixed** | Opt-in anonymous reports (text, version, language). |
| U7 beta languages | **Partly** | Release builds leave them out unless `SHOW_BETA_LANGS=1`. Stable string ids / ICU plurals: **Not done**; the test suite already fails on any missing or orphaned translation. |
| U8 Ask AI features | **Partly** | 90-second timeout and a "server may be waking up" message. Streaming, follow-ups, maths rendering, crop: **Not done**. |
| U9 sharing | **Partly** | Share button on results (where the device supports it). Saved scenarios, PDF: **Not done**. |
| U10 keyboard scope | **Fixed** | Shortcuts apply only while you are using the calculator. |
| U11 version / 404 | **Fixed / Declined** | Footer version and year come from the build. The 404 page's absolute `/legal/legal.css` is right for a site at the domain root: a relative path would break on nested URLs. |
| U12 graph | **Partly** | Second curve dashed, legend added. Pan/zoom: **Not done**. |

## Search (E), delivery (P)
| ID | Status | Note |
|---|---|---|
| E1, E2, E3, E4, E6 | **Not done** | One prerendered page per solver with real copy, FAQ, schema and sources, language URLs, and sourced/versioned tax rules (also L6). This is a feature-sized piece of work. |
| E5 | **Not done** | Sitemap `lastmod`, richer social tags. (Legal pages now have description and canonical.) |
| E7, E8, E10 | **Not done** | Bundling, fingerprinted assets, manifest id. |
| E9 | **You** | Search Console and analytics are accounts. |
| P1 | **Fixed** | A new version waits until you tap Reload. |
| P2 | **Fixed** | Offline, any page opens the app; running from source always fetches fresh files. |
| P3, P4 | **Not done** | One source for `_headers` and `vercel.json`; `upgrade-insecure-requests`, CORP, Trusted Types. |
| P5 | **Not done** | The regex minifier is still used. (Tested on every build; replace it with esbuild when you have a network.) |
| P6 | **Fixed** | Manifest says 39 solvers, TWA colour matches, listing no longer says 16 conversions or lists the currency tool twice. |
| P7 | **Fixed / You** | 90-second timeout + wake message; the Render blueprint now uses an always-on paid plan. |
| P8 | **You** | Real devices, a live AI call and a real payment (`DEVICE_TEST.md`, `scripts/smoke.js --ask --pay`). The Ask AI screenshot still shows a pretend answer. |
| P9 | **Fixed** | No Upgrade link inside the Android/iOS wrapper apps. |

## Legal (L), engineering (G)
| ID | Status | Note |
|---|---|---|
| L1 | **You** | Placeholders remain; a lawyer reviews (LEGAL_REVIEW_PACK.md). New placeholder: `LOG_RETENTION_DAYS`. |
| L2, L4 | **Fixed** | Early claims now match reality (sync, Pro, reports, logs); garbled text removed. |
| L3 | **Partly / You** | Retention, lawful basis, transfers (Anthropic, Paystack, host), breach statement added. Whether you must register with the NDPC is a question for your lawyer. |
| L5 | **Partly / You** | Terms now cover eligibility, acceptable use, AI output, Pro lapse, refunds, consumer-law carve-out, disputes. Drafts: counsel should confirm. |
| L6 | **Not done** | PAYE rules are not yet a versioned, sourced file with a verified-on date. |
| L7 | **Partly** | `SECURITY.md` and `THIRD_PARTY_NOTICES.md` (with the licences named by the font packages) added. `LICENSE` is your choice and is not added. Trademark search: **You**. |
| L8 | **Fixed** | Notice beside the photo buttons. |
| G1 | **Fixed** | Golden, property, fuzz and server abuse tests (see above). |
| G2 | **Declined** | A TypeScript/ES-module rewrite is a separate project and would put 700+ passing checks at risk; worth doing when a second developer joins. |
| G3 | **Fixed** | Store listing now states the scanner's limits and measured accuracy. A real-photo test set still needs real photos (**You**). |
| G4 | **Not done** | CI hardening (pinned actions, CodeQL, Dependabot, coverage, axe/Lighthouse, Firefox/WebKit runs). |
| G6 | **Fixed** | `tini`, non-root user, volume, 60-second graceful drain; read-only filesystem command documented. |
| G7 | **Partly** | README start instructions still say to open `index.html`; the service worker and sync need HTTP (use `node scripts/serve.js`). CHANGELOG/CODEOWNERS: **Not done**. |
| G8 | **Partly** | The fit test now covers 12 cases; image diffs: **Not done**. |

## Next, in order
1. Prerendered solver pages (E1–E6, L6) – the biggest growth item.
2. Shared header source, hashed assets, replace the minifier (P3–P5, E7–E8).
3. CI hardening (G4), CHANGELOG, LICENSE choice (G7, L7).
4. Everything marked **You**: lawyer, accountant, real devices, live payment test, uptime and spend alerts.
