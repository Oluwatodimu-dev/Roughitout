"""Builds every logo and icon file from the original artwork (brand/logo-original.png). Run: python3 scripts/make-brand.py
Needs: pip install pillow numpy"""
import os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = lambda *a: os.path.join(ROOT, *a)
INK = (31, 32, 36); TILE_TOP, TILE_BOT = (26, 27, 32), (26, 27, 32)   # flat charcoal tile: clean, and no gradient banding after compression; ORANGE = (255, 138, 0)
src = Image.open(P("brand", "logo-original.png")).convert("RGBA"); a = np.asarray(src).copy()
# 1. Crisp edges: the original has a soft white glow around everything; drop the faint part, keep antialiased edges
al = a[..., 3].astype(float); a[..., 3] = (np.clip((al - 110) / (215 - 110), 0, 1) * 255).astype(np.uint8); clean = Image.fromarray(a, "RGBA")
def trim(im, rows=None, pad=0):
    arr = np.asarray(im)[..., 3]; sub = arr if rows is None else arr[rows[0]:rows[1]]; ys, xs = np.nonzero(sub > 40); y0 = ys.min() + (rows[0] if rows else 0); y1 = ys.max() + (rows[0] if rows else 0)
    box = (max(0, xs.min() - pad), max(0, y0 - pad), min(im.width, xs.max() + 1 + pad), min(im.height, y1 + 1 + pad)); return im.crop(box)
mark = trim(clean, (100, 600)); word = trim(clean, (600, 880)); full = trim(clean)
def to_ink(im):   # white/grey letters -> charcoal, orange stays: the wordmark for light backgrounds
    b = np.asarray(im).copy(); rgb = b[..., :3].astype(int); sat = rgb.max(axis=2) - rgb.min(axis=2); m = sat < 70; b[m, 0], b[m, 1], b[m, 2] = INK; return Image.fromarray(b, "RGBA")
word_dark, word_light = word, to_ink(word)
def fit(im, w=None, h=None):
    if w: h = round(im.height * w / im.width)
    else: w = round(im.width * h / im.height)
    return im.resize((w, h), Image.LANCZOS)
def tile(size, radius=0.22, full_bleed=False):
    t = Image.new("RGBA", (size, size)); g = np.zeros((size, size, 4), np.uint8)
    for c in range(3): g[..., c] = np.linspace(TILE_TOP[c], TILE_BOT[c], size)[:, None]
    g[..., 3] = 255; t = Image.fromarray(g, "RGBA")
    if not full_bleed:
        m = Image.new("L", (size * 4, size * 4), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * radius), fill=255); t.putalpha(m.resize((size, size), Image.LANCZOS))
    return t
def icon(size, frac=0.74, full_bleed=False):
    t = tile(size * 4, full_bleed=full_bleed); m = fit(mark, w=int(size * 4 * frac)); t.alpha_composite(m, ((t.width - m.width) // 2, (t.height - m.height) // 2 + int(size * 4 * 0.01))); return t.resize((size, size), Image.LANCZOS)
os.makedirs(P("brand"), exist_ok=True); os.makedirs(P("icons"), exist_ok=True); os.makedirs(P("store"), exist_ok=True)
fit(full, w=640).save(P("brand", "logo-clean.webp"), quality=92, method=6)
fit(mark, w=480).save(P("brand", "mark.png"), optimize=True); fit(word_dark, h=96).save(P("brand", "wordmark-on-dark.png"), optimize=True); fit(word_light, h=96).save(P("brand", "wordmark-on-light.png"), optimize=True)
def lockup(wm, name, H=112):   # [app-icon tile] Roughitout
    t = icon(H, 0.78); w = fit(wm, h=int(H * 0.52)); gap = int(H * 0.2); im = Image.new("RGBA", (H + gap + w.width, H), (0, 0, 0, 0)); im.alpha_composite(t, (0, 0)); im.alpha_composite(w, (H + gap, (H - w.height) // 2)); im.save(P("brand", name), optimize=True); return im
lockup(word_dark, "lockup-on-dark.png"); lockup(word_light, "lockup-on-light.png")
def small(im): return im.quantize(colors=192, method=Image.Quantize.FASTOCTREE).convert("RGBA") if im.mode == "RGBA" else im
icon(192).save(P("icons", "icon-192.png"), optimize=True); icon(512).save(P("icons", "icon-512.png"), optimize=True)
icon(512, 0.62, full_bleed=True).convert("RGB").save(P("icons", "icon-maskable-512.png"), optimize=True); icon(180, 0.72, full_bleed=True).convert("RGB").save(P("icons", "apple-touch-icon.png"), optimize=True)
icon(256, 0.8).save(P("favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
def font(sz, bold=True):
    p = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"; return ImageFont.truetype(p, sz) if os.path.exists(p) else ImageFont.load_default()
def banner(w, h, path, tagline):
    bg = Image.new("RGBA", (w, h), (15, 16, 19, 255)); big = Image.new("RGBA", (w * 2, h * 2), (0, 0, 0, 0)); ImageDraw.Draw(big).ellipse([w * 0.9, h * 0.1, w * 1.9, h * 1.3], fill=(255, 138, 0, 34)); big = big.filter(ImageFilter.GaussianBlur(h * 0.28)); bg.alpha_composite(big.crop((w // 2, h // 2, w // 2 + w, h // 2 + h)))
    lg = fit(full, h=int(h * 0.66)); bg.alpha_composite(lg, ((w - lg.width) // 2, int(h * 0.07))); d = ImageDraw.Draw(bg); f = font(int(h * 0.05), False); tw = d.textlength(tagline, font=f); d.text(((w - tw) / 2, int(h * 0.86)), tagline, font=f, fill=(165, 168, 179)); bg.convert("RGB").save(path, quality=88, optimize=True)
banner(1200, 630, P("icons", "og-image.jpg"), "Calculator, solvers and AI help. Works offline."); banner(1024, 500, P("store", "feature-graphic.jpg"), "Calculator, solvers and AI help. Works offline.")
for f in ["brand/logo-clean.webp", "brand/mark.png", "brand/wordmark-on-dark.png", "brand/wordmark-on-light.png", "brand/lockup-on-dark.png", "brand/lockup-on-light.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png", "favicon.ico", "icons/og-image.jpg", "store/feature-graphic.jpg"]: print(f, os.path.getsize(P(f)) // 1024, "KB", Image.open(P(f)).size)
