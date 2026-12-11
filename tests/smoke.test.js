// Runs scripts/smoke.js against a freshly built site and a real local server, so the smoke test itself is tested. Run: node tests/smoke.test.js
const { spawn, spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path"), root = path.resolve(__dirname, ".."); let pass = 0, fail = 0;
const ok = (n, c, x = "") => { c ? pass++ : (fail++, console.log("FAIL:", n, x)); };
(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "rio-smoke-")), data = fs.mkdtempSync(path.join(os.tmpdir(), "rio-data-"));
  const env = { PATH: process.env.PATH, OUT_DIR: out, SITE_URL: "http://127.0.0.1:8795", API_URL: "https://api.local.test", CONTACT_EMAIL: "t@t.test", LEGAL_COUNTRY: "Nigeria", LOG_RETENTION_DAYS: "30", REFUND_POLICY: "Contact us within 7 days of buying if you have not used it." };
  const b = spawnSync("node", ["scripts/build.js"], { cwd: root, env, encoding: "utf8" }); ok("release build for the smoke test", b.status === 0, b.stdout);
  // the site must point at the local API for the "app is pointed at your server" check
  fs.writeFileSync(path.join(out, "config.js"), 'window.ROUGH_API_URL = "http://127.0.0.1:8796";\nwindow.ROUGH_PRO_URL = "";\n'); fs.writeFileSync(path.join(out, "_headers"), fs.readFileSync(path.join(out, "_headers"), "utf8").split("https://api.local.test").join("http://127.0.0.1:8796"));
  const app = spawn("node", ["scripts/serve.js", out, "8795"], { cwd: root, stdio: "ignore" });
  const api = spawn("node", ["server/server.js"], { cwd: root, stdio: "ignore", env: { PATH: process.env.PATH, PORT: "8796", ALLOWED_ORIGIN: "http://127.0.0.1:8795", ANTHROPIC_API_KEY: "k", LICENSE_SECRET: "smoke-test-secret-smoke-test-secret-12", PAYSTACK_SECRET: "psk", PRO_PRICE_MINOR: "500000", PAYSTACK_VERIFY: "0", DATA_DIR: data } });
  await new Promise(r => setTimeout(r, 1500));
  const run = (...a) => spawnSync("node", ["scripts/smoke.js", "http://127.0.0.1:8795", "--local", "--api", "http://127.0.0.1:8796", ...a], { cwd: root, encoding: "utf8", env: { PATH: process.env.PATH, PAYSTACK_SECRET: "psk", PRO_PRICE_MINOR: "500000" } });
  let r = run("--pay"); ok("smoke test passes on a correct deployment", r.status === 0 && /0 failed/.test(r.stdout), r.stdout.split("\n").filter(l => l.startsWith("FAIL")).join(" | "));
  ok("it covers headers, files, legal pages, server, sync and payments", ["security policy", "scripts load", "offline files", "private sync", "forged payment", "REFUSES other websites"].every(s => r.stdout.includes(s)));
  ok("usage message without a URL", spawnSync("node", ["scripts/smoke.js"], { cwd: root, encoding: "utf8" }).status === 2);
  fs.writeFileSync(path.join(out, "legal", "terms.html"), fs.readFileSync(path.join(out, "legal", "terms.html"), "utf8").replace("Terms of Use", "Terms [CONTACT EMAIL]")); r = run(); ok("smoke test CATCHES an unfinished legal page", r.status === 1 && /terms\.html is live, finished/.test(r.stdout.split("\n").filter(l => l.startsWith("FAIL")).join("\n")));
  fs.rmSync(path.join(out, "lang", "fr.js")); r = run(); ok("smoke test CATCHES a missing language file", r.status === 1 && /language files load/.test(r.stdout.split("\n").filter(l => l.startsWith("FAIL")).join("\n")));
  api.kill(); r = run(); ok("smoke test CATCHES a dead AI server", r.status === 1 && /AI server is up/.test(r.stdout.split("\n").filter(l => l.startsWith("FAIL")).join("\n")));
  app.kill(); fs.rmSync(out, { recursive: true, force: true }); fs.rmSync(data, { recursive: true, force: true }); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
