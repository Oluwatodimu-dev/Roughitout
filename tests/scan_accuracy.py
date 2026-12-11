# Measures the offline scanner on fonts it never saw in training, under camera-like damage. Run: python3 tests/scan_accuracy.py
import os, sys, json, random, subprocess, tempfile, base64, io
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
proj = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(proj, "scanner"))
from fonts import all_fonts
from train import HELD
from common import square_crop, line_band, features
res = []
def check(n, c, x=""): res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ("" if c else "  " + str(x)))
def expr(rnd):
    num = lambda: (str(rnd.randint(1, 99999)) if rnd.random() < .6 else str(rnd.randint(0, 999)) + "." + str(rnd.randint(0, 99)))
    s = num()
    for _ in range(rnd.choice([1, 1, 2, 2, 3])): s += rnd.choice("+-×÷/") + num()
    r = rnd.random()
    if r < .2: s = "(" + s + ")" + rnd.choice("×+") + num()
    elif r < .3: s = num() + "%"
    if rnd.random() < .25: s += "="
    return s
def render(font_path, text, rnd, tag):
    size = rnd.choice([36, 44, 56, 72, 96]); font = ImageFont.truetype(font_path, size); w = int(font.getlength(text)) + 2 * rnd.randint(30, 90); h = int(size * 1.9) + rnd.randint(20, 80)
    img = Image.new("L", (w, h), rnd.randint(225, 255)); ink = rnd.randint(10, 70); ImageDraw.Draw(img).text((w // 2, h // 2), text, fill=ink, font=font, anchor="mm")
    if tag in ("tilt", "photo"): img = img.rotate(rnd.uniform(-5, 5), expand=True, fillcolor=int(np.asarray(img)[0, 0]), resample=Image.BICUBIC)
    a = np.asarray(img, dtype=np.float32)
    if tag in ("photo", "shadow"):   # uneven light: a soft dark gradient across the page
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; ang = rnd.uniform(0, 6.28); g = (np.cos(ang) * xx / a.shape[1] + np.sin(ang) * yy / a.shape[0]); g = (g - g.min()) / (np.ptp(g) + 1e-6); a = a * (1 - rnd.uniform(.15, .45) * g)
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if tag in ("lowres", "photo"): f = rnd.uniform(.4, .7); img = img.resize((max(60, int(img.width * f)), max(30, int(img.height * f))), Image.BILINEAR)
    if tag in ("blur", "photo"): img = img.filter(ImageFilter.GaussianBlur(rnd.uniform(.6, 1.4)))
    a = np.asarray(img, dtype=np.float32)
    if tag in ("noise", "photo"): a = a + np.random.default_rng(rnd.randint(0, 9999)).normal(0, rnd.uniform(4, 11), a.shape)
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if tag in ("photo", "noise"): buf = io.BytesIO(); img.save(buf, "JPEG", quality=rnd.randint(45, 80)); img = Image.open(io.BytesIO(buf.getvalue())).convert("L")
    if tag == "inverted": img = Image.eval(img, lambda v: 255 - v)
    return img
def lev(a, b):
    d = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, cb in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (ca != cb))
    return d[-1]
if __name__ == "__main__":
    fonts = [f for f in all_fonts() if os.path.basename(f).startswith(HELD)]; fonts = [f for f in fonts if not any(s in os.path.basename(f) for s in ("Italic", "Oblique"))]; rnd = random.Random(7)
    if len(fonts) < 6: print("SKIP: the held-out test fonts (Carlito, Poppins, FreeSerif, Loma, ipag, Liberation Mono) are not installed on this machine, so the accuracy test cannot run. Install them or run it where they exist."); sys.exit(0)
    N = int(os.environ.get("N", 40)); tags = os.environ["TAGS"].split(",") if os.environ.get("TAGS") else ["clean", "tilt", "shadow", "lowres", "blur", "noise", "inverted", "photo"]; d = tempfile.mkdtemp(); idx = []
    for t in tags:
        for i in range(N):
            truth = expr(rnd); im = render(rnd.choice(fonts), truth, rnd, t); fn = f"{t}{i}.gray"; open(os.path.join(d, fn), "wb").write(np.asarray(im, dtype=np.uint8).tobytes()); idx.append({"id": f"{t}{i}", "tag": t, "truth": truth, "file": fn, "w": im.width, "h": im.height})
    json.dump(idx, open(os.path.join(d, "index.json"), "w"))
    out = json.loads(subprocess.run(["node", os.path.join(proj, "scanner", "run_scan.js"), d], capture_output=True, text=True, check=True).stdout)
    by = {}
    for r in out: by.setdefault(r["tag"], []).append(r)
    rep = {}; print("held-out fonts:", len(fonts), "| images per condition:", N)
    for t in tags:
        rs = by[t]; em = np.mean([r["text"] == r["truth"] for r in rs]); ca = np.mean([1 - lev(r["text"], r["truth"]) / max(1, len(r["truth"])) for r in rs]); rep[t] = (em, ca); print(f"  {t:9} exact {em*100:5.1f}%   per-character {ca*100:5.1f}%")
    tot_em = np.mean([r["text"] == r["truth"] for r in out]); tot_ca = np.mean([1 - lev(r["text"], r["truth"]) / max(1, len(r["truth"])) for r in out]); ms = np.mean([r["ms"] for r in out]); print(f"  ALL       exact {tot_em*100:5.1f}%   per-character {tot_ca*100:5.1f}%   avg {ms:.0f} ms/image (Node)")
    bad = [r for r in out if r["text"] != r["truth"]][:8]; [print("   miss:", r["tag"], repr(r["truth"]), "→", repr(r["text"])) for r in bad]
    json.dump({"images": len(out), "heldOutFonts": len(fonts), "byCondition": {t: {"exact": round(v[0], 3), "char": round(v[1], 3)} for t, v in rep.items()}, "overallExact": round(float(tot_em), 3), "overallChar": round(float(tot_ca), 3), "msPerImage": round(float(ms))}, open(os.path.join(proj, "scanner", "accuracy_report.json"), "w"), indent=1)
    floor = float(os.environ.get("MIN_EXACT", .78)); check(f"overall exact-match ≥ {int(floor*100)}% on unseen fonts", tot_em >= floor, tot_em); check("per-character accuracy ≥ 95%", tot_ca >= .95, tot_ca)
    check("clean prints ≥ 88% exact", "clean" not in rep or rep["clean"][0] >= .88, rep.get("clean")); check("every scan finishes fast (<1.5 s in Node)", max(r["ms"] for r in out) < 1500, max(r["ms"] for r in out))
    # JS and Python must compute identical features
    pr = random.Random(3); cases = []
    for _ in range(25):
        h, w = pr.randint(5, 60), pr.randint(3, 60); m = np.array([[pr.random() < .4 for _ in range(w)] for _ in range(h)]); bx = [(pr.randint(0, 50), pr.randint(0, 50), 0, 0) for _ in range(5)]; bx = [(x, y, x + pr.randint(3, 40), y + pr.randint(8, 60)) for x, y, _, _ in bx]; band = line_band(bx)
        cases.append({"mask": m.astype(int).ravel().tolist(), "w": w, "h": h, "box": [0, 10, w, 10 + h], "boxes": bx, "band": list(band), "feat": features(m, (0, 10, w, 10 + h), band).tolist()})
    js = "const S=require('" + os.path.join(proj, "scan.js") + "');global.window={RIO_SCAN_MODEL:null};global.document={};const fs=require('fs');eval(fs.readFileSync('" + os.path.join(proj, "scan-model.js") + "','utf8').replace('window.RIO_SCAN_MODEL =','global.__M ='));S.setModel(global.__M);const C=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));console.log(JSON.stringify(C.map(c=>({band:S._internals.lineBand(c.boxes),crop:Array.from(S._internals.squareCrop(Uint8Array.from(c.mask),c.w,c.h,16))}))))"
    p = os.path.join(d, "parity.json"); json.dump(cases, open(p, "w")); got = json.loads(subprocess.run(["node", "-e", js, p], capture_output=True, text=True, check=True).stdout)
    mb = max(max(abs(a - b) for a, b in zip(g["band"], c["band"])) for g, c in zip(got, cases)); mc = max(max(abs(a - b) for a, b in zip(g["crop"], c["feat"][:256])) for g, c in zip(got, cases))
    check("line-band code identical in Python and JavaScript", mb < 1e-9, mb); check("glyph-crop code identical in Python and JavaScript", mc < 1e-5, mc)
    print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
