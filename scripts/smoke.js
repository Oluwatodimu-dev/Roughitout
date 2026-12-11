// Checks a LIVE deployment. Run it right after you deploy (and after every update).
//   node scripts/smoke.js https://roughitout.app --api https://roughitout-api.onrender.com
// Options:  --api URL     also test the AI/Pro/sync server
//           --ask         send ONE real Ask AI question (costs a fraction of a cent) and check the answer
//           --pay         simulate a Paystack payment webhook (needs PAYSTACK_SECRET and PRO_PRICE_MINOR in the environment)
//           --local       allow http:// and skip the https-only checks (for testing on your own computer)
const args = process.argv.slice(2), flag = n => args.includes("--" + n), val = n => { const i = args.indexOf("--" + n); return i > -1 ? args[i + 1] : ""; };
const site = (args.find(a => /^https?:\/\//.test(a)) || "").replace(/\/+$/, ""), api = val("api").replace(/\/+$/, ""), local = flag("local");
if (!site) { console.log("Usage: node scripts/smoke.js https://your-site [--api https://your-server] [--ask] [--pay] [--local]"); process.exit(2); }
let pass = 0, fail = 0, warn = 0; const ok = (n, c, x = "") => { if (c) { pass++; console.log("PASS " + n); } else { fail++; console.log("FAIL " + n + (x ? "  → " + x : "")); } }, note = m => { warn++; console.log("WARN " + m); };
const get = async (u, o) => { try { return await fetch(u, { redirect: "manual", ...o }); } catch (e) { return { status: 0, headers: new Headers(), text: async () => "", json: async () => ({}), err: e.message }; } };
(async () => {
  console.log("Checking " + site + (api ? " and " + api : "") + "\n");
  const home = await get(site + "/"), html = await home.text(), h = n => home.headers.get(n) || "";
  ok("home page loads", home.status === 200 && /Rough It Out/.test(html), "status " + home.status + (home.err ? " " + home.err : ""));
  if (!local) { ok("site uses https", site.startsWith("https://")); const insecure = await get(site.replace(/^https:/, "http:") + "/"); ok("http redirects to https (or is closed)", [0, 301, 302, 307, 308].includes(insecure.status), "status " + insecure.status); ok("HSTS header", /max-age=\d{6,}/.test(h("strict-transport-security"))); }
  const csp = h("content-security-policy"); ok("security policy present and strict", /default-src 'self'/.test(csp) && /script-src 'self'/.test(csp) && !/script-src[^;]*unsafe/.test(csp) && /frame-ancestors 'none'/.test(csp) && /object-src 'none'/.test(csp), csp.slice(0, 80));
  if (api) { let origin; try { origin = new URL(api).origin; } catch (e) {} ok("security policy allows your AI server", !!origin && csp.includes(origin), "connect-src is missing " + origin); }
  ok("nosniff + referrer policy", /nosniff/i.test(h("x-content-type-options")) && !!h("referrer-policy"));
  ok("camera allowed only for this site", /camera=\(self\)/.test(h("permissions-policy")), h("permissions-policy"));
  ok("page has title, description, canonical and share image", /<title>[^<]+<\/title>/.test(html) && /name="description"/.test(html) && /rel="canonical" href="https?:\/\/[^"{]+\//.test(html) && /og:image" content="https?:\/\/[^"{]+"/.test(html));
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]); ok("all " + scripts.length + " scripts load", (await Promise.all(scripts.map(s => get(site + "/" + s)))).every(r => r.status === 200 && /javascript/.test(r.headers.get("content-type") || "")));
  const css = await get(site + "/calculator.css"); ok("stylesheet loads", css.status === 200 && /text\/css/.test(css.headers.get("content-type") || ""));
  const mr = await get(site + "/manifest.webmanifest"); let man = {}; try { man = JSON.parse(await mr.text()); } catch (e) {} ok("manifest is valid", mr.status === 200 && man.name && man.start_url && man.icons && man.icons.length >= 3);
  const ic = await Promise.all((man.icons || []).map(i => get(site + "/" + i.src.replace(/^\.?\//, "")))); ok("every app icon loads", ic.length > 0 && ic.every(r => r.status === 200 && /image/.test(r.headers.get("content-type") || "")));
  const sw = await get(site + "/sw.js"); const swt = await sw.text(); ok("service worker loads and is never cached for long", sw.status === 200 && /no-cache|max-age=0|no-store/.test(sw.headers.get("cache-control") || ""), sw.headers.get("cache-control"));
  const files = (swt.match(/\bF=\[([^\]]*)\]/) || ["", ""])[1].match(/"[^"]+"/g) || []; const missing = []; for (const f of files) { const p = f.slice(1, -1); if (p === "./") continue; const r = await get(site + "/" + p); if (r.status !== 200) missing.push(p); } ok("all " + files.length + " offline files exist on the server", files.length > 20 && !missing.length, "missing: " + missing.join(", "));
  const cfg = await (await get(site + "/config.js")).text(); if (api) ok("app is pointed at your AI server", cfg.includes(api), "config.js says: " + cfg.replace(/\s+/g, " ").slice(0, 120)); else note("no --api given: AI, Pro and sync checks skipped");
  for (const p of ["legal/privacy.html", "legal/terms.html"]) { const r = await get(site + "/" + p), t = await r.text(); ok(p + " is live, finished and has no template banner", r.status === 200 && !/\[CONTACT|\[COUNTRY|\[REFUND|\[LOG|\{\{|class="warn"/.test(t), "placeholders still present"); }
  const rb = await (await get(site + "/robots.txt")).text(), sm = await (await get(site + "/sitemap.xml")).text(); ok("robots.txt and sitemap.xml use your real address", rb.includes(site) && sm.includes(site) && !/\{\{/.test(rb + sm));
  const og = await get(site + "/icons/og-image.jpg"); ok("share-preview image loads", og.status === 200 && /jpe?g/.test(og.headers.get("content-type") || ""));
  const nf = await get(site + "/definitely-not-a-page-" + Date.now()); ok("unknown pages return 404", nf.status === 404, "status " + nf.status);
  const langs = ["fr", "es", "pt", "ha", "yo", "ig", "pcm"]; ok("all " + langs.length + " language files load", (await Promise.all(langs.map(l => get(site + "/lang/" + l + ".js")))).every(r => r.status === 200));
  ok("scanner model loads", (await get(site + "/scan-model.js")).status === 200);
  if (api) {
    const hr = await get(api + "/health"), hj = await hr.json().catch(() => ({})); ok("AI server is up", hr.status === 200 && hj.ok === true, "status " + hr.status + (hr.err ? " " + hr.err : "")); ok("AI key is configured on the server", hj.configured === true, "set ANTHROPIC_API_KEY"); if (!hj.pro) note("Pro codes are off (LICENSE_SECRET not set)"); if (!hj.payments) note("payments are off (PAYSTACK_SECRET / PRO_PRICE_MINOR not set)");
    const own = await get(api + "/api/status", { headers: { origin: new URL(site).origin } }); ok("server accepts requests from your site", own.status === 200 && own.headers.get("access-control-allow-origin") === new URL(site).origin, "allow-origin: " + own.headers.get("access-control-allow-origin") + " status " + own.status);
    const evil = await get(api + "/api/status", { headers: { origin: "https://evil.example" } }); ok("server REFUSES other websites (protects your API key)", evil.status === 403, "status " + evil.status + ": set ALLOWED_ORIGIN to your site");
    const id = Buffer.from(require("crypto").randomBytes(32)).toString("base64url"), wt = Buffer.from(require("crypto").randomBytes(32)).toString("base64url"), u = api + "/api/sync/" + id, O = { origin: new URL(site).origin, "content-type": "application/json" };
    const c0 = await get(u, { method: "PUT", headers: O, body: JSON.stringify({ blob: "smoke.test", base: 0 }) }); ok("private sync: creating a vault without the write token is refused", c0.status === 401, "status " + c0.status);
    const c1 = await get(u, { method: "PUT", headers: { ...O, "x-vault-token": wt }, body: JSON.stringify({ blob: "smoke.test", base: 0 }) }), g1 = await get(u, { headers: O }), g1j = await g1.json().catch(() => ({})), d0 = await get(u, { method: "DELETE", headers: O }), d1 = await get(u, { method: "DELETE", headers: { ...O, "x-vault-token": wt } }), g2 = await get(u, { headers: O });
    ok("private sync: save, read, refuse delete without the token, delete with it", c1.status === 200 && g1.status === 200 && g1j.blob === "smoke.test" && d0.status === 401 && d1.status === 200 && g2.status === 404, [c0.status, c1.status, g1.status, d0.status, d1.status, g2.status].join("/"));
    ok("sync data is kept on a persistent disk (restarts keep cloud copies and paid codes)", hj.persistent === true, "set DATA_DIR to a persistent disk"); const w1 = await (await get(api + "/api/whoami", { headers: { "x-forwarded-for": "9.9.9.9" } })).json().catch(() => ({})), w2 = await (await get(api + "/api/whoami", { headers: { "x-forwarded-for": "9.9.9.9, 8.8.8.8" } })).json().catch(() => ({}));
    ok("a forged X-Forwarded-For cannot choose the address the server rate-limits (set TRUST_PROXY / TRUST_PROXY_HOPS or IP_HEADER)", w1.ip && w1.ip !== "9.9.9.9" && w2.ip !== "9.9.9.9" && w2.ip !== "8.8.8.8" || (w1.ip && w1.ip === w2.ip && !/^(9\.9\.9\.9|8\.8\.8\.8)$/.test(w1.ip)), JSON.stringify([w1, w2]));
    if (flag("ask")) { const r = await get(api + "/api/solve", { method: "POST", headers: O, body: JSON.stringify({ question: "What is 12 times 7? Reply briefly." }) }), j = await r.json().catch(() => ({})); ok("REAL Ask AI answers a question", r.status === 200 && /84/.test(j.answer || ""), r.status + " " + (j.error || j.answer || "").slice(0, 100)); if (r.status === 200) console.log("     model tier: " + j.quality + " · " + j.remaining + "/" + j.limit + " left today"); } else note("add --ask to test a real AI answer");
    if (flag("pay")) {
      const secret = process.env.PAYSTACK_SECRET, price = +process.env.PRO_PRICE_MINOR || 0; if (!secret || !price) note("--pay needs PAYSTACK_SECRET and PRO_PRICE_MINOR in the environment"); else {
        const ref = "smoke_" + Date.now(), body = JSON.stringify({ event: "charge.success", data: { status: "success", reference: ref, amount: price, currency: process.env.PRO_CURRENCY || "NGN" } }), sig = require("crypto").createHmac("sha512", secret).update(body).digest("hex");
        const w = await get(api + "/api/paystack/webhook", { method: "POST", headers: { "content-type": "application/json", "x-paystack-signature": sig }, body }); ok("webhook accepts a correctly signed payment", w.status === 200, "status " + w.status + ": check PAYSTACK_SECRET");
        const bad = await get(api + "/api/paystack/webhook", { method: "POST", headers: { "content-type": "application/json", "x-paystack-signature": "0".repeat(128) }, body }); ok("webhook rejects a forged payment", bad.status === 401);
        const cl = await get(api + "/api/claim?ref=" + ref, { headers: O }), cj = await cl.json().catch(() => ({})); ok("paid code can be collected", cl.status === 200 && /^RIO\./.test(cj.token || ""));
        if (cj.token) { const st = await (await get(api + "/api/status", { headers: { ...O, "x-license": cj.token } })).json().catch(() => ({})); ok("the code unlocks Pro limits", st.plan === "pro" && st.limit > 5, JSON.stringify(st)); }
        note("this created a TEST Pro code in your server. Real Paystack test-mode payment is still a manual step (see DEVICE_TEST.md).");
      }
    }
  }
  console.log("\n" + pass + " passed, " + fail + " failed" + (warn ? ", " + warn + " warnings" : "")); process.exit(fail ? 1 : 0);
})();
