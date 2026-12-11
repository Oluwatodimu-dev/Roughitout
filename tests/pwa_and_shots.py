# Checks offline install behaviour and makes store screenshots (1080x1920).
# Needs: pip install playwright && playwright install chromium   Run: python3 tests/pwa_and_shots.py
import pathlib, subprocess, time, sys, json, os, re
from playwright.sync_api import sync_playwright
proj = pathlib.Path(__file__).resolve().parent.parent; root = pathlib.Path(os.environ.get("APP_DIR", proj)).resolve(); out = proj / "store" / "screenshots"; out.mkdir(exist_ok=True)
srv = subprocess.Popen(["node", str(proj / "scripts" / "serve.js"), str(root), "8765"], env={**os.environ, "API_ORIGIN": "https://mock.example"}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
U = "http://127.0.0.1:8765/index.html"; errors = []; results = []
def check(name, cond): results.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name)
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 360, "height": 640}, device_scale_factor=3, color_scheme="dark", service_workers="allow")
    pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e))); pg.on("console", lambda m: m.type == "error" and "ERR_INTERNET_DISCONNECTED" not in m.text and errors.append(m.text))
    pg.goto(U); pg.evaluate("navigator.serviceWorker.ready.then(()=>1)"); pg.wait_for_timeout(1500)
    check("service worker active", pg.evaluate("navigator.serviceWorker.controller!==null || navigator.serviceWorker.ready.then(r=>!!r.active)"))
    cached = pg.evaluate("caches.keys().then(async k=>{const c=await caches.open(k[0]);return (await c.keys()).length})")
    NF = len(re.findall(r'"[^"]+"', re.search(r"\bF=\[([^\]]*)\]", (root / "sw.js").read_text()).group(1))); check("all %d files cached for offline (%s)" % (NF, cached), cached == NF)
    man = json.loads(pg.evaluate("fetch('manifest.webmanifest').then(r=>r.text())"))
    check("manifest name = Rough It Out", man["name"].startswith("Rough It Out") and man["display"] == "standalone")
    for ic in man["icons"]: check("icon loads " + ic["src"], pg.evaluate("fetch('%s').then(r=>r.ok)" % ic["src"]))
    ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(800)
    check("offline reload shows app", "Rough It Out" in pg.title())
    for k in "7*6": pg.keyboard.press(k)
    pg.keyboard.press("Enter"); check("offline calculation 7*6=42", pg.inner_text("#result") == "42")
    pg.click("text=Solvers"); pg.locator("#groups .picker button", has_text="Currency converter").click(); pg.click("text=Get live rate"); pg.wait_for_timeout(600)
    check("live rate offline gives friendly message", "Could not reach" in pg.inner_text("#tool") or "saved" in pg.inner_text("#tool"))
    ctx.set_offline(False); pg.reload(); pg.wait_for_timeout(500)
    def shot(name, scheme="dark", w=360, h=640, dpr=3, prep=None, locale="en-US"):
        c2 = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, color_scheme=scheme, service_workers="block", locale=locale); q = c2.new_page(); q.goto(U)
        if prep: prep(q)
        q.screenshot(path=str(out / name)); c2.close()
    def calc(q):
        for k in "(12+8)*3": q.keyboard.press(k)
        q.keyboard.press("Enter")
    def tool(i, fn=None):
        def f(q):
            q.click("text=Solvers"); q.locator("#groups .picker button", has_text=i).click()
            if fn: fn(q)
            q.evaluate("window.scrollTo(0,0)")
        return f
    shot("1-calculator.png", prep=calc)
    shot("2-solvers.png", prep=lambda q: q.click("text=Solvers"))
    shot("3-loan-steps.png", prep=tool("Loan repayment", lambda q: (q.click("summary"), q.evaluate("document.querySelector('.out').scrollIntoView()"))))
    shot("4-paye.png", scheme="light", prep=tool("Nigeria PAYE", lambda q: q.evaluate("document.querySelector('.out').scrollIntoView()")))
    shot("5-graph.png", prep=lambda q: (tool("Graph plotter")(q), q.fill("#f-f", "sin(x)"), q.fill("#f-g", "cos(x)"), q.fill("#f-a", "-360"), q.fill("#f-b", "360"), q.evaluate("document.querySelector('.plot').scrollIntoView({block:'center'})")))
    shot("6-calculator-light.png", scheme="light", prep=calc)
    def funcpage(q): q.click("#pages button:text-is('Func')")
    shot("8-functions.png", prep=funcpage)
    def askprep(q):
        preset = q.evaluate("window.ROUGH_API_URL") or ""; q.route((preset or "https://mock.example") + "/api/solve", lambda r: r.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps({"answer": "I read: A shop buys 20 bags at N45,000 and sells at N52,000.\n\n1. Profit per bag = 52,000 - 45,000 = 7,000\n2. Total profit = 7,000 x 20 = 140,000\n\nAnswer: N140,000 profit"})))
        q.click("#tabs button:has-text('Ask AI')"); (q.fill("#ask-url", "https://mock.example"), q.dispatch_event("#ask-url", "change")) if not preset else None; q.fill("#ask-q", "A shop buys 20 bags of rice at N45,000 each and sells each at N52,000. What is the profit?"); q.click("#ask-go"); q.wait_for_selector(".ai-answer"); q.evaluate("document.querySelector('h2').scrollIntoView()")
    shot("9-ask-ai.png", prep=askprep)
    shot("10-statistics.png", scheme="light", prep=tool("Statistics (1 variable)", lambda q: q.evaluate("document.querySelector('.out').scrollIntoView()")))
    shot("11-matrix.png", prep=lambda q: (tool("Det, inverse")(q), q.select_option("#f-o", "11"), q.evaluate("document.querySelector('.out').scrollIntoView({block:'center'})")))
    shot("12-spreadsheet.png", prep=tool("Spreadsheet", lambda q: (q.fill('input[aria-label="Cell A1"]', "120"), q.fill('input[aria-label="Cell A2"]', "80"), q.fill('input[aria-label="Cell A3"]', "=SUM(A1:A2)"), q.fill('input[aria-label="Cell B1"]', "=A1*2"))))
    shot("13-converter.png", scheme="light", prep=tool("Unit converter (all)", None))
    import io as _io
    from PIL import Image as _I, ImageDraw as _D, ImageFont as _F, ImageFilter as _Fl
    def _png(text):
        f = _F.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 70); w = int(f.getlength(text)) + 140; im = _I.new("RGB", (w, 220), (236, 233, 226)); _D.Draw(im).text((w // 2, 110), text, fill=(30, 30, 40), font=f, anchor="mm"); im = im.rotate(2.5, expand=True, fillcolor=(236, 233, 226), resample=_I.BICUBIC).filter(_Fl.GaussianBlur(.8)); bb = _io.BytesIO(); im.save(bb, "JPEG", quality=75); return bb.getvalue()
    def scanprep(q): q.click("#tabs button:has-text('Scan')"); q.set_input_files("#scan-file", {"name": "s.jpg", "mimeType": "image/jpeg", "buffer": _png("(1250 − 340) × 3,5")}); q.wait_for_selector("#scan-text", timeout=15000); q.evaluate("document.querySelector('#scan-canvas').scrollIntoView({block:'start'})")
    shot("14-scan.png", prep=scanprep)
    shot("15-settings-sync.png", prep=lambda q: q.click("#settingsBtn"))
    shot("16-francais.png", locale="fr-FR", prep=lambda q: (q.click("#tabs button:has-text('Outils')"), q.locator("#groups .picker button", has_text="Remboursement de prêt").click(), q.evaluate("document.querySelector('.out').scrollIntoView({block:'center'})")))
    shot("7-desktop.png", w=1280, h=800, dpr=1, prep=lambda q: q.locator("#groups .picker button").first.click())
    b.close()
finally:
  srv.terminate()
check("no console/page errors %s" % errors[:2], not errors)
sys.exit(0 if all(ok for _, ok in results) else 1)
