// Tests the "am I ready?" script. Run: node tests/preflight.test.js
const { spawnSync } = require("child_process"), path = require("path"), root = path.resolve(__dirname, ".."); let pass = 0, fail = 0;
const ok = (n, c, x = "") => { c ? pass++ : (fail++, console.log("FAIL:", n, x)); };
const run = (env, ...a) => spawnSync("node", ["scripts/preflight.js", "--quick", ...a], { cwd: root, encoding: "utf8", env: { PATH: process.env.PATH, ...env } });
const full = { SITE_URL: "https://roughitout.test", CONTACT_EMAIL: "hello@roughitout.test", LEGAL_COUNTRY: "Nigeria", LOG_RETENTION_DAYS: "30", REFUND_POLICY: "Contact us within 7 days of buying if you have not used it." };
let r = run({}); ok("nothing set → NOT READY, exit 1", r.status === 1 && /NOT READY/.test(r.stdout), r.stdout.slice(-200)); ok("says exactly what to set", ["SITE_URL", "CONTACT_EMAIL", "LEGAL_COUNTRY", "REFUND_POLICY", "API_URL", "PRO_URL"].every(k => r.stdout.includes(k + "  → ")), r.stdout.slice(0, 600));
r = run(full); ok("full launch without API/PRO is not ready", r.status === 1 && /API_URL/.test(r.stdout));
r = run(full, "--no-pro"); ok("free-only launch passes with just the basics", r.status === 0 && /Automatic checks all pass/.test(r.stdout) && /release build succeeds/.test(r.stdout), r.stdout.slice(-300));
ok("free-only run says AI and sync stay off", /no API_URL/.test(r.stdout)); ok("prints the human checklist", /☐ Decide who operates/.test(r.stdout) && /☐ Give `LEGAL_REVIEW_PACK.md`/.test(r.stdout) || /☐ Give/.test(r.stdout));
r = run({ ...full, API_URL: "https://api.roughitout.test", PRO_URL: "https://paystack.shop/pay/x" }); ok("full launch passes with everything set", r.status === 0, r.stdout.slice(-300));
r = run({ ...full, API_URL: "http://insecure.test" }, "--no-pro"); ok("an http API address is refused", r.status === 1 && /API_URL/.test(r.stdout));
r = run({ ...full, SITE_URL: "https://example.com" }, "--no-pro"); ok("a placeholder site address is refused", r.status === 1 && /SITE_URL/.test(r.stdout));
r = run({ ...full, CONTACT_EMAIL: "not-an-email" }, "--no-pro"); ok("a bad email is refused", r.status === 1 && /CONTACT_EMAIL/.test(r.stdout));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
