# Captures the main screens at phone, small phone, tablet, desktop and landscape sizes, dark and light, so you can look at them.
#   python3 tests/visual_check.py [output-folder]      (default: visual-check/ inside the project; not shipped)
import subprocess, time, os, sys, io, pathlib
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont, ImageFilter
proj = pathlib.Path(__file__).resolve().parent.parent; out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else proj / "visual-check"); out.mkdir(parents=True, exist_ok=True)
srv = subprocess.Popen(["node", str(proj / "scripts" / "serve.js"), str(proj), "8773"], env={**os.environ, "API_ORIGIN": "https://mock.example"}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1); U = "http://127.0.0.1:8773/index.html"
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 70); t = "(1250 − 340) × 3,5"; w = int(f.getlength(t)) + 140; im = Image.new("RGB", (w, 220), (236, 233, 226)); ImageDraw.Draw(im).text((w // 2, 110), t, fill=(30, 30, 40), font=f, anchor="mm"); im = im.rotate(-3, expand=True, fillcolor=(236, 233, 226), resample=Image.BICUBIC).filter(ImageFilter.GaussianBlur(.8)); bb = io.BytesIO(); im.save(bb, "JPEG", quality=75)
def keys(pg, s):
    for ch in s: pg.click(f'#pad button:text-is("{ch}")')
tab = lambda pg, n: pg.click(f"#tabs button:has-text('{n}')")
def solver(pg, title, find=None): tab(pg, "Solvers"); pg.fill(".find", find or title); pg.locator("#groups .picker button", has_text=title).first.click()
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    def shot(name, prep=None, w=390, h=844, scheme="dark", full=False):
        c = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, color_scheme=scheme, service_workers="block"); pg = c.new_page(); pg.goto(U)
        if prep: prep(pg)
        pg.wait_for_timeout(300); pg.screenshot(path=str(out / (name + ".png")), full_page=full); c.close()
    shot("phone-calculator", lambda pg: keys(pg, "(12+8)×3=")); shot("phone-calculator-light", lambda pg: keys(pg, "(12+8)×3="), scheme="light")
    shot("phone-long-result", lambda pg: keys(pg, "1÷3=")); shot("phone-func-page", lambda pg: pg.click("#pages button:text-is('Func')"))
    shot("phone-history", lambda pg: (keys(pg, "7×6="), pg.click("#pages button:text-is('History')"))); shot("phone-solvers", lambda pg: tab(pg, "Solvers"))
    shot("phone-loan", lambda pg: solver(pg, "Loan repayment"), full=True); shot("phone-matrix", lambda pg: solver(pg, "Det, inverse", "matrix"), full=True)
    shot("phone-spreadsheet", lambda pg: (solver(pg, "Spreadsheet"), pg.fill('input[aria-label="Cell A1"]', "120"), pg.fill('input[aria-label="Cell A2"]', "80"), pg.fill('input[aria-label="Cell A3"]', "=SUM(A1:A2)")))
    def graph(pg): solver(pg, "Graph plotter", "graph"); pg.fill("#f-f", "sin(x)"); pg.fill("#f-g", "cos(x)"); pg.fill("#f-a", "-360"); pg.fill("#f-b", "360")
    shot("phone-graph", graph, full=True)
    def scan(pg): tab(pg, "Scan"); pg.set_input_files("#scan-file", {"name": "s.jpg", "mimeType": "image/jpeg", "buffer": bb.getvalue()}); pg.wait_for_selector("#scan-text", timeout=15000)
    shot("phone-scan", scan, full=True); shot("phone-ask-ai", lambda pg: tab(pg, "Ask AI")); shot("phone-settings", lambda pg: pg.click("#settingsBtn"), full=True)
    shot("small-phone-calculator", lambda pg: keys(pg, "2+2="), w=360, h=640); shot("tablet-calculator", lambda pg: keys(pg, "2+2="), w=768, h=1024); shot("tablet-solvers", lambda pg: tab(pg, "Solvers"), w=768, h=1024)
    shot("landscape-phone", lambda pg: keys(pg, "2+2="), w=844, h=390)
    shot("desktop-loan", lambda pg: solver(pg, "Loan repayment"), w=1280, h=800); shot("desktop-light-loan", lambda pg: solver(pg, "Loan repayment"), w=1280, h=800, scheme="light"); shot("desktop-solvers", w=1280, h=800)
    b.close()
finally: srv.terminate()
print("saved", len(list(out.glob("*.png"))), "screens in", out)
