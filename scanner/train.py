"""Trains the on-device recognizer on synthetic printed text. Run: python3 scanner/train.py  (about 2-4 minutes)"""
import os, sys, random, base64, json, time
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__))
from common import CLASSES, NFEAT, features, line_band
from fonts import all_fonts
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HELD = ("Carlito", "Poppins", "FreeSerif", "Loma", "ipag", "LiberationMono")   # never used for training: they measure real accuracy
ALIAS = {"×": ["×", "x", "X", "*"], "-": ["-", "−", "–"], "÷": ["÷"], "/": ["/"], "0": ["0", "0", "0", "O"], "1": ["1", "1", "1", "l", "I"]}   # O looks like 0 and l/I like 1 in many fonts, so they count as those digits
JUNK = list("abcdeghkmnpqsuvwyzABCDEGHKMNPQRSTUVWYZ;:!?\"'_#&@~<>$€£[]{}\\^")   # letters that can pass for a digit or symbol (i j l I t f r | O) are NOT junk
def split_fonts():
    fs = all_fonts(); tr = [f for f in fs if not os.path.basename(f).startswith(HELD)]; te = [f for f in fs if os.path.basename(f).startswith(HELD)]; return tr, te
def degrade(layer, rnd):
    """layer: PIL 'L' image, white ink on black -> bool mask after blur / pixelation / threshold / thickness changes."""
    if rnd.random() < .5:
        f = rnd.uniform(.35, .9); w, h = layer.size; layer = layer.resize((max(2, int(w * f)), max(2, int(h * f))), Image.BILINEAR).resize((w, h), Image.BILINEAR)
    r = rnd.choice([0, 0, .5, .8, 1.2, 1.8]); 
    if r: layer = layer.filter(ImageFilter.GaussianBlur(r))
    a = np.asarray(layer, dtype=np.float32); m = a > rnd.uniform(70, 175)
    k = rnd.random()
    if k < .18: m = ndimage.binary_dilation(m)
    elif k < .30: m = ndimage.binary_erosion(m) if m.sum() > 60 else m
    if rnd.random() < .15:  # a small break in the stroke
        ys, xs = np.nonzero(m)
        if len(ys) > 40: i = rnd.randrange(len(ys)); m[max(0, ys[i] - 1):ys[i] + 1, max(0, xs[i] - 1):xs[i] + 1] = False
    return m
def render_line(font_path, text_chars, size, rnd):
    """Returns list of (label, mask, box) for each char, drawn along a baseline with the same tilt/shear."""
    font = ImageFont.truetype(font_path, size); pad = size; x = pad; base = int(size * 1.6); layers = []
    ang = max(-3.0, min(3.0, rnd.gauss(0, 1.2))); shear = rnd.uniform(-.05, .05); W = int(sum(font.getlength(c) * 1.5 + 3 for c, _ in text_chars) + 2 * pad); H = int(size * 2.6)
    for ch, label in text_chars:
        img = Image.new("L", (W, H), 0); ImageDraw.Draw(img).text((x, base), ch, fill=255, font=font, anchor="ls"); layers.append((label, img)); x += font.getlength(ch) * rnd.uniform(.95, 1.45) + rnd.uniform(1, size * .12)
    out = []; cx, cy = W / 2, H / 2; a = np.deg2rad(ang); c, s = np.cos(a), np.sin(a)
    for label, img in layers:
        img = img.transform((W, H), Image.AFFINE, (c, s + shear, cx - c * cx - (s + shear) * cy, -s, c, cy + s * cx - c * cy), resample=Image.BILINEAR)
        m = degrade(img, rnd)
        ys, xs = np.nonzero(m)
        if len(ys) < 3: continue
        box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1); out.append((label, m[box[1]:box[3], box[0]:box[2]], box))
    return out
def sample_text(rnd):
    n = rnd.randint(4, 11); chars = []
    for _ in range(n):
        r = rnd.random()
        if r < .55: label = rnd.choice("0123456789" + "1111")                    # thin digits are the hardest: show many 1s
        elif r < .9: label = rnd.choice("+-×÷=().,%/" + "%%+××-")               # and the rarer symbols more often
        else: label = "junk"
        if label == "junk": ch = rnd.choice(JUNK); chars.append((ch, "junk"))
        else: ch = rnd.choice(ALIAS.get(label, [label])); chars.append((ch, label))
    return chars
def make_dataset(fonts, n_lines, seed):
    rnd = random.Random(seed); X, Y = [], []
    for _ in range(n_lines):
        f = rnd.choice(fonts); size = rnd.choice([28, 36, 44, 56, 72, 96])
        try: items = render_line(f, sample_text(rnd), size, rnd)
        except Exception: continue
        if len(items) < 2: continue
        boxes = [b for _, _, b in items]; band = line_band(boxes)
        for label, m, box in items: X.append(features(m, box, band)); Y.append(CLASSES.index(label))
        # stray specks and rules that must be ignored
        for _ in range(rnd.choice([0, 0, 1, 2])):
            kind = rnd.random(); h = max(2, int(size * rnd.uniform(.03, .1)))
            if kind < .5: m = np.ones((h, h), bool); y0 = int(band[0] - size * rnd.uniform(.3, 1))
            else: wlen = int(size * rnd.uniform(1.5, 6)); m = np.ones((max(1, h // 2), wlen), bool); y0 = int(band[1] + size * rnd.uniform(.1, .5))
            box = (0, y0, m.shape[1], y0 + m.shape[0])
            X.append(features(m, box, band)); Y.append(CLASSES.index("junk"))
    return np.array(X), np.array(Y)
if __name__ == "__main__":
    from sklearn.neural_network import MLPClassifier
    tr, te = split_fonts(); print("train fonts", len(tr), "held-out fonts", len(te)); t0 = time.time()
    Xtr, Ytr = make_dataset(tr, int(os.environ.get("LINES", 9000)), 1); Xte, Yte = make_dataset(te, int(os.environ.get("TEST_LINES", 1500)), 2); print("samples", len(Xtr), len(Xte), "in %.0fs" % (time.time() - t0))
    clf = MLPClassifier(hidden_layer_sizes=(96,), activation="relu", alpha=1e-4, batch_size=256, learning_rate_init=2e-3, max_iter=45, early_stopping=True, validation_fraction=.08, n_iter_no_change=6, random_state=3, verbose=False)
    clf.fit(Xtr, Ytr); acc = clf.score(Xte, Yte); print("held-out-font glyph accuracy: %.4f" % acc, "iters", clf.n_iter_)
    pred = clf.predict(Xte); per = {}
    for k, c in enumerate(CLASSES):
        m = Yte == k
        if m.sum(): per[c] = round(float((pred[m] == k).mean()), 3)
    print("per class", per)
    def q(a):
        s = float(np.abs(a).max()) / 32767 or 1e-9; return {"s": s, "d": base64.b64encode((np.round(a / s)).astype("<i2").tobytes()).decode(), "shape": list(a.shape)}
    model = {"classes": CLASSES, "side": 16, "nfeat": int(NFEAT), "W1": q(clf.coefs_[0]), "b1": q(clf.intercepts_[0]), "W2": q(clf.coefs_[1]), "b2": q(clf.intercepts_[1])}
    open(os.path.join(ROOT, "scan-model.js"), "w").write("// Generated by scanner/train.py. Recognizer for printed digits and + - × ÷ = ( ) . / %\nwindow.RIO_SCAN_MODEL = " + json.dumps(model, separators=(",", ":"), ensure_ascii=False) + ";\n")
    json.dump({"heldOutGlyphAccuracy": round(float(acc), 4), "perClass": per, "trainFonts": len(tr), "heldOutFonts": len(te), "trainSamples": int(len(Xtr)), "heldOutPrefixes": list(HELD)}, open(os.path.join(os.path.dirname(__file__), "train_report.json"), "w"), indent=1, ensure_ascii=False)
    print("wrote scan-model.js", os.path.getsize(os.path.join(ROOT, "scan-model.js")) // 1024, "KB")
