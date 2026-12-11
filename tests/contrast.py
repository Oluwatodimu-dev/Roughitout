# WCAG colour-contrast check of the design tokens (needs 4.5:1 for normal text). Run: python3 tests/contrast.py
import re, pathlib, sys
css = (pathlib.Path(__file__).resolve().parent.parent / "calculator.css").read_text()
def tokens(block): return dict(re.findall(r"--([\w-]+):(#[0-9a-fA-F]{6})", block))
dark = tokens(re.search(r":root\{(.*?)\}", css, re.S).group(1)); light = {**dark, **tokens(re.search(r"prefers-color-scheme:light\)\{:root\{(.*?)\}", css, re.S).group(1))}
def lum(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]; c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]; return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def ratio(a, b): la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + .05) / (lb + .05)
def mix(a, b, t): return "#" + "".join("%02x" % round(int(a[i:i+2], 16) * (1 - t) + int(b[i:i+2], 16) * t) for i in (1, 3, 5))
fail = 0
for name, t in [("dark", dark), ("light", light)]:
    for fg in ["ink", "mute", "acc", "acc2", "bad"]:
        for bgname in ["bg", "surface", "surface2"]:
            r = ratio(t[fg], t[bgname]); ok = r >= 4.5; fail += not ok; print(("PASS" if ok else "FAIL"), f"{name:5} {fg:5} on {bgname:8} {r:5.2f}")
    r = ratio(t["onacc"], t["accfill"]); ok = r >= 4.5; fail += not ok; print(("PASS" if ok else "FAIL"), f"{name:5} button text on orange {r:5.2f}")
sys.exit(1 if fail else 0)
