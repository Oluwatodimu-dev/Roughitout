import glob, os
from PIL import ImageFont, Image, ImageDraw
CHARS = "0123456789+-×÷=().,/%"
def usable(path):
    try:
        f = ImageFont.truetype(path, 48)
    except Exception: return False
    # must draw every needed symbol and not just a "missing glyph" box
    miss = f.getmask("\uFFFF"); mb = miss.getbbox()
    for ch in "0123456789+-×÷=()./%":
        m = f.getmask(ch); b = m.getbbox()
        if not b: return False
        if mb and m.size == miss.size and bytes(m) == bytes(miss): return False
    return True
def all_fonts():
    pats = ["/usr/share/fonts/truetype/**/*.ttf", "/usr/share/fonts/opentype/**/*.otf", "/usr/share/fonts/**/*.ttf"]
    seen, out = set(), []
    for p in pats:
        for f in sorted(glob.glob(p, recursive=True)):
            n = os.path.basename(f)
            if n in seen or "CJK" in n or "Emoji" in n or "Symbol" in n or "unifont" in n.lower() or "Dingbat" in n or "wqy" in f.lower(): continue
            seen.add(n)
            if usable(f): out.append(f)
    return out
if __name__ == "__main__":
    fs = all_fonts(); print(len(fs))
    for f in fs: print(os.path.basename(f))
