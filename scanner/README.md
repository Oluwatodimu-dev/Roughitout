# Offline scanner ("Scan a sum")

Reads a **printed** calculation from a photo, on the device, with no internet and no AI. Files: `scan.js` (pipeline), `scan-model.js` (trained weights, 71 KB), `scanui.js` (screen), `scanner/` (training and tests).

## How it works
1. Photo → grey → shrink to 1100 px.
2. Black/white by comparing each pixel with its neighbourhood (copes with shadows and uneven light; flips automatically for light text on a dark page).
3. Estimate the tilt (up to ±8°) and straighten.
4. Find ink blobs, group them into text lines, merge pieces of one symbol (the two bars of `=`, the dots of `÷`, the parts of `%`).
5. A small neural network (262 inputs, 96 hidden, 22 outputs) reads each symbol from a 16×16 picture plus six shape measurements. Output alphabet: `0-9 + - × ÷ = ( ) . , % /` plus "ignore".
6. Clean-up: a doubtful comma becomes a decimal point; `3,14` becomes `3.14`; `1,000` becomes `1000`.

## Measured accuracy (fonts the model never saw in training)
Run `python3 tests/scan_accuracy.py` (needs the test fonts). Latest result, 40 images per condition, 14 unseen fonts:

| Condition | Whole sum exactly right | Characters right |
|---|---|---|
| Clean print | 92.5% | 99.5% |
| Tilted up to 5° | 95.0% | 99.8% |
| Uneven light / shadow | 85.0% | 98.0% |
| Low resolution | 90.0% | 98.9% |
| Blurry | 90.0% | 99.1% |
| Noisy JPEG | 92.5% | 99.4% |
| Light text on dark page | 82.5% | 98.3% |
| **All of the above stacked at once** | **45.0%** | **89.4%** |
| **Overall** | **84.1%** | **97.8%** |
About 9 ms per image in Node. These are synthetic camera-style tests, not real phone photos; real photos can be better or worse. That is why the screen shows the reading in an editable box, marks uncertain characters in orange or red, and shows the answer before you use it.

## Known limits
- Printed text only, one line at a time (several lines are offered to pick from). **No handwriting.**
- Nothing written above or below the line (exponents, stacked fractions). Use Ask AI for those.
- The usual mistakes: `÷` read as `+` in very blurry photos, `/` read as `1` in thin fonts, a `1` dropped in very low resolution.
- Trained only on fonts available on the build machine; unusual decorative fonts may fail.

## Retrain (about 8 minutes)
`pip install numpy scipy scikit-learn pillow`, then `LINES=7000 python3 scanner/train.py`. It trains on 46 font files and holds 26 out for testing, then writes `scan-model.js`. If you change the alphabet or features, update `scanner/common.py` and `scan.js` together; `tests/scan_accuracy.py` checks that the two agree exactly.
