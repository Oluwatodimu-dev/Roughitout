# Third-party notices

## What the shipped app contains
The website and server contain **no third-party code libraries and no third-party fonts** (the interface uses the device's own system fonts). Everything in the shipped files was written for this project. Optional online features call services run by others: Anthropic (AI answers), Paystack (payments) and ExchangeRate-API (live rates, "Rates By Exchange Rate API"), each under its own terms.

## The scanner model
`scan-model.js` holds the weights of a small neural network (about 70 KB of numbers). It was trained by `scanner/train.py` on images of digits and symbols **rendered from font files installed on the build machine**; no font file, glyph outline or image of text is contained in the shipped model. Whether training a recogniser on rendered font glyphs needs any permission under each font's licence is a question for your lawyer (see LEGAL_REVIEW_PACK.md, question 14). The fonts installed on the build machine (training used a subset of them) came from these operating-system packages (licence names are read from each package's copyright file on that machine, not verified by us):

| Package | Font files | Licence named in the package |
|---|---|---|
| fonts-adf-gillius | 16 | GPL-2+FE; GPL-2+ |
| fonts-crosextra-caladea | 4 | Apache-2.0 |
| fonts-crosextra-carlito | 4 | OFL-1.1; GPL-2+ |
| fonts-dejavu-core | 4 | bitstream-vera; GPL-2+ |
| fonts-dejavu-extra | 14 | bitstream-vera; GPL-2+ |
| fonts-dejavu-mono | 4 | bitstream-vera; GPL-2+ |
| fonts-freefont-ttf | 12 | GPL-3+; GPL-3+ with Special Font Exception |
| fonts-gfs-baskerville | 1 | SIL Open Font (named in the package copyright file) |
| fonts-gfs-porson | 1 | SIL Open Font (named in the package copyright file) |
| fonts-inter | 36 | OFL-1.1 and Apache-2.0; OFL-1.1; Apache-2.0; GPL-2+ |
| fonts-ipafont-gothic | 2 | IPA-1; GPL-3+ |
| fonts-liberation | 12 | SIL-OFL-1.1; GPL-2+ |
| fonts-liberation-sans-narrow | 4 | GPL-2 with Font exception; GPL-2 |
| fonts-noto-color-emoji | 1 | Apache-2.0; SIL-1.1 |
| fonts-opensymbol | 1 | MPL-2.0; Apache-2.0; CC0-1.0; GPL-2+ |
| fonts-tlwg-loma-otf | 4 | GPL-2+; GPL-2+ with Font exception; other; LPPL |
| fonts-unifont | 7 | GPL-2+; GFDL-NIV |
| unknown | 60 | licence file not found on the build machine |

To replace the fonts, train again on fonts whose licences you have checked (`LINES=7000 python3 scanner/train.py`).

## Build and test tools (not shipped)
Python packages used only for training and testing: numpy, scipy, scikit-learn, Pillow, mpmath, Playwright. Their licences are on their project pages.

## Name and logo
"Rough It Out" and the logo are the property of Deevah Dev. A trademark search has not been done.
