# Two devices, the real app screens, the real server: turn on sync, link, change, sync back, delete.
# Source only (it needs the CSP to allow http://127.0.0.1:8790). Run: python3 tests/sync_ui_test.py
import pathlib, subprocess, sys, time, os, json, tempfile, urllib.request, urllib.error
from playwright.sync_api import sync_playwright
proj = pathlib.Path(__file__).resolve().parent.parent; tmp = tempfile.mkdtemp(); res = []
def check(n, c, x=""): res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ("" if c else "  " + str(x)))
app = subprocess.Popen(["node", str(proj / "scripts" / "serve.js"), str(proj), "8789"], env={**os.environ, "API_ORIGIN": "http://127.0.0.1:8790"}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
api = subprocess.Popen(["node", str(proj / "server" / "server.js")], env={**os.environ, "PORT": "8790", "ALLOWED_ORIGIN": "http://127.0.0.1:8789", "DATA_DIR": tmp}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.5)
URL = "http://127.0.0.1:8789/index.html"; errors = []
def new_device(b):
    c = b.new_context(viewport={"width": 390, "height": 844}, service_workers="block"); c.add_init_script("if(!localStorage.getItem('roughitout-api')) localStorage.setItem('roughitout-api','\"http://127.0.0.1:8790\"')")
    p = c.new_page(); p.on("pageerror", lambda e: errors.append(str(e))); p.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errors.append(m.text)); p.goto(URL); return c, p
try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(); cA, A = new_device(b)
    def calc(p, s):
        for ch in s: p.click(f'#pad button:text-is("{ch}")')
    calc(A, "6×7="); A.click("#settingsBtn"); A.click("#sync-on"); key = A.inner_text("#sync-key").strip()
    check("recovery key is shown in the right format", len(key.replace("-", "")) == 28 and key.count("-") == 6, key)
    check("start button waits for the 'I saved it' box", A.is_disabled("#sync-go")); A.check("#sync-saved"); check("…and unlocks after ticking it", not A.is_disabled("#sync-go"))
    A.click("#sync-go"); A.wait_for_selector("#sync-status"); check("device A: sync is on", "Sync is on" in A.inner_text("#sync-box") and "Last synced" in A.inner_text("#sync-box"))
    vault_files = [f for f in os.listdir(os.path.join(tmp, "sync"))] if os.path.isdir(os.path.join(tmp, "sync")) else []
    check("server holds exactly one encrypted vault", len(vault_files) == 1); blob = open(os.path.join(tmp, "sync", vault_files[0])).read()
    check("server copy contains no readable history or key", "6×7" not in blob and "history" not in blob and key.replace("-", "") not in blob and "42" not in json.loads(blob)["blob"])
    cB, B = new_device(b); B.click("#settingsBtn"); B.click("#sync-link"); B.fill("#sync-input", "ABCD-EFGH-IJKL"); B.click("#sync-link-go"); check("device B: short key is refused", "not valid" in B.inner_text("#sync-box"))
    B.fill("#sync-input", key[:-1] + ("B" if key[-1] == "A" else "A")); B.click("#sync-link-go"); check("device B: a single typo is caught before any request", "typing mistake" in B.inner_text("#sync-box"))
    B.fill("#sync-input", "AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA"); B.click("#sync-link-go"); B.wait_for_selector("#sync-msg"); check("device B: typo'd key does not create an empty vault", len(os.listdir(os.path.join(tmp, "sync"))) == 1 and B.evaluate("localStorage.getItem('roughitout-sync')") is None)
    B.fill("#sync-input", key.lower().replace("-", " ")); B.click("#sync-link-go"); B.wait_for_selector("#sync-status"); check("device B: linked (key typed in lower case with spaces)", "Linked" in B.inner_text("#sync-box") or "Sync is on" in B.inner_text("#sync-box"))
    B.click("#tabs button:has-text('Calculator')"); B.click("#pages button:text-is('History')"); check("device B received device A's calculation", "6×7" in B.inner_text("#history"), B.inner_text("#history"))
    B.click("#pages button:text-is('Main')"); B.click("#angle"); calc(B, "9×9="); time.sleep(0.2)
    B.click("#settingsBtn"); B.click("#sync-now"); B.wait_for_selector("#sync-msg:has-text('Synced')"); check("device B: manual sync works", True)
    A.click("#sync-now"); A.wait_for_selector("#sync-msg:has-text('Synced')"); A.click("#tabs button:has-text('Calculator')")
    check("device A got B's angle change (RAD)", A.inner_text("#angle") == "RAD", A.inner_text("#angle")); A.click("#pages button:text-is('History')"); h = A.inner_text("#history"); check("device A has both calculations, none lost", "6×7" in h and "9×9" in h, h)
    A.click("#settingsBtn"); A.click("#sync-show"); check("recovery key can be shown again", A.inner_text("#sync-key").replace("-", "") == key.replace("-", ""))
    A.once("dialog", lambda d: d.dismiss()); A.click("#sync-off"); check("turning sync off asks first, and Cancel keeps it on", "Sync is on" in A.inner_text("#sync-box"))
    A.once("dialog", lambda d: d.accept()); A.click("#sync-off"); check("turning sync off keeps the cloud copy", "off on this device" in A.inner_text("#sync-box") and len(os.listdir(os.path.join(tmp, "sync"))) == 1)
    B.click("#sync-del"); B.once("dialog", lambda d: d.accept()) if False else None
    B.on("dialog", lambda d: d.accept()); B.click("#sync-del"); B.wait_for_selector("#sync-msg:has-text('deleted')"); check("delete removes the server copy", len(os.listdir(os.path.join(tmp, "sync"))) == 0 if os.path.isdir(os.path.join(tmp, "sync")) else True)
    check("no page errors", not errors, errors[:3]); b.close()
finally:
  app.terminate(); api.terminate()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
