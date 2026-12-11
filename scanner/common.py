"""Shared by training and tests. The JavaScript scanner (scan.js) implements the SAME feature code; tests check they agree."""
import numpy as np
CLASSES = list("0123456789+-×÷=().,%/") + ["junk"]          # 21 symbols + junk
SIDE = 16
def area_weights(n_in, n_out):
    """Matrix (n_out x n_in): each output cell is the exact area-average of the input span it covers."""
    W = np.zeros((n_out, n_in)); step = n_in / n_out
    for o in range(n_out):
        a, b = o * step, (o + 1) * step
        for i in range(int(np.floor(a)), min(n_in, int(np.ceil(b)))):
            W[o, i] = max(0.0, min(b, i + 1) - max(a, i)) / step
    return W
def square_crop(mask):
    """bool mask (h,w) -> float (SIDE,SIDE): padded to a square (aspect kept), area-averaged."""
    h, w = mask.shape; s = max(h, w); sq = np.zeros((s, s)); oy, ox = (s - h) // 2, (s - w) // 2; sq[oy:oy + h, ox:ox + w] = mask
    return area_weights(s, SIDE) @ sq @ area_weights(s, SIDE).T
def line_band(boxes):
    """boxes: list of (x0,y0,x1,y1) glyph boxes -> (top, bottom) of the text line, from the taller glyphs."""
    hs = sorted([b[3] - b[1] for b in boxes], reverse=True); top_half = hs[:max(1, (len(hs) + 1) // 2)]; hm = float(np.median(top_half))
    tall = [b for b in boxes if (b[3] - b[1]) >= 0.75 * hm] or boxes
    return float(np.median([b[1] for b in tall])), float(np.median([b[3] for b in tall]))
def features(mask, box, band):
    top, bot = band; lh = max(1.0, bot - top); x0, y0, x1, y1 = box; w, h = max(1, x1 - x0), max(1, y1 - y0)
    geo = [min(w / h, 4) / 4, min(h / lh, 2) / 2, min(w / lh, 2) / 2, np.clip((y0 - top) / lh, -1, 2) / 2 + .5, np.clip((y1 - bot) / lh, -1, 2) / 2 + .5, float(mask.mean())]
    return np.concatenate([square_crop(mask).ravel(), geo]).astype(np.float32)
NFEAT = SIDE * SIDE + 6
