"""Independent reference values for the maths tests: Python `decimal` (exact money maths), `mpmath` (high-precision roots) and `scipy` (probability tails).
Run: python3 tests/golden/make_golden.py   (writes golden.json; needs mpmath and scipy)"""
import json, os
from decimal import Decimal as D, getcontext
import mpmath as mp
from scipy import stats
getcontext().prec = 60; mp.mp.dps = 60
out = {"loan": [], "growth": [], "saving": [], "paye": [], "normal": [], "binom": [], "poisson": [], "quad": [], "round": []}
for P, r, y in [(5_000_000, 25, 3), (100_000, 12, 1), (12_345.67, 7.5, 10), (250_000, 0, 5), (1e9, 18, 30), (999.99, 1000, 0.25), (30000, 3.3, 7.5)]:
    n = round(y * 12); i = D(str(r)) / 1200; P_ = D(str(P)); m = P_ / D(n) if i == 0 else P_ * i / (1 - (1 + i) ** (-n)); out["loan"].append({"P": P, "r": r, "y": y, "payment": float(m), "total": float(m * n), "interest": float(m * n - P_)})
for P, a, r, y in [(100000, 10000, 12, 10), (0, 100, 0, 1), (1000, 0, 12, 1), (5e5, 25000, 9.5, 20)]:
    n = round(y * 12); i = D(str(r)) / 1200; g = (1 + i) ** n; fv = D(str(P)) * g + (D(str(a)) * n if i == 0 else D(str(a)) * (g - 1) / i); out["growth"].append({"P": P, "a": a, "r": r, "y": y, "fv": float(fv)})
for G, s, r, y in [(1_000_000, 0, 10, 2), (12000, 0, 0, 1), (500000, 100000, 8, 5)]:
    n = round(y * 12); i = D(str(r)) / 1200; g = (1 + i) ** n; need = D(str(G)) - D(str(s)) * g; m = need / n if i == 0 else need * i / (g - 1); out["saving"].append({"G": G, "i": s, "r": r, "y": y, "monthly": float(m)})
BANDS = [(D(800000), D(0)), (D(2200000), D("0.15")), (D(9000000), D("0.18")), (D(13000000), D("0.21")), (D(25000000), D("0.23")), (None, D("0.25"))]
def paye(gross_m, pen_pct, other, rent, base_m=None, wage=70000):
    g = D(str(gross_m)); 
    if g <= wage: return D(0)
    G = g * 12; pen = D(str(base_m if base_m else gross_m)) * 12 * D(str(pen_pct)) / 100; rr = min(D("0.2") * D(str(rent)), D(500000)); taxable = max(D(0), G - pen - D(str(other)) - rr); tax = D(0); left = taxable
    for w, rate in BANDS:
        x = left if w is None else min(left, w); tax += x * rate; left -= x
        if left <= 0: break
    return tax
for g, p, o, r, b in [(500000, 8, 180000, 1500000, None), (80000, 8, 0, 0, None), (250000, 8, 0, 0, None), (2500000, 8, 0, 6000000, None), (500000, 8, 180000, 1500000, 300000), (70000, 8, 0, 0, None), (15000000, 8, 0, 0, None), (123456.78, 7.5, 12345, 654321, None)]:
    out["paye"].append({"g": g, "p": p, "o": o, "r": r, "b": b, "tax_year": float(paye(g, p, o, r, b))})
for z in [-8, -5, -1, 0, 0.5, 1.96, 3, 5, 8, 10, 15, 20, 30]:
    out["normal"].append({"z": z, "cdf": float(stats.norm.cdf(z)), "sf": float(stats.norm.sf(z))})
for n, p, k in [(10, .5, 5), (100, .5, 99), (100, .5, 50), (1000, .01, 20), (1000, .01, 40), (50, .3, 30), (200, .02, 0), (365, .5, 250)]:
    out["binom"].append({"n": n, "p": p, "k": k, "pmf": float(stats.binom.pmf(k, n, p)), "cdf": float(stats.binom.cdf(k, n, p)), "ge": float(stats.binom.sf(k - 1, n, p))})
for lam, k in [(3, 2), (3, 20), (100, 150), (0.5, 5), (1000, 900), (10, 0)]:
    out["poisson"].append({"l": lam, "k": k, "pmf": float(stats.poisson.pmf(k, lam)), "cdf": float(stats.poisson.cdf(k, lam)), "ge": float(stats.poisson.sf(k - 1, lam))})
for a, b, c in [(1, 1e8, 1), (1, -1e8, 1), (1e-8, 1, 1e-8), (1, -3, 2), (2, 4, -6), (1, 2, 1.0000001), (3, -7, 2), (1e6, 1e9, 1)]:
    r = sorted(mp.polyroots([a, b, c], maxsteps=500, extraprec=200), key=lambda z: (float(z.real), float(z.imag))); out["quad"].append({"a": a, "b": b, "c": c, "roots": [[float(z.real), float(z.imag)] for z in r]})
for x, n, want in [(2.5, 0, 3), (-2.5, 0, -3), (1.005, 2, 1.01), (2.675, 2, 2.68), (0.5, 0, 1), (-0.5, 0, -1), (1234.5678, 2, 1234.57), (1234.5678, -2, 1200), (0.045, 2, 0.05)]: out["round"].append({"x": x, "n": n, "want": want})
json.dump(out, open(os.path.join(os.path.dirname(__file__), "golden.json"), "w"), indent=1); print({k: len(v) for k, v in out.items()})
