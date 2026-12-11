# Real-device and live-payment test sheet

I could not run these here (no internet, no phones, no live accounts). Everything in the checklist below has an automated test for the logic behind it; what remains is proving it works on real hardware and real services. **Do this once before launch and again after big changes.** First run `node scripts/smoke.js https://YOUR-SITE --api https://YOUR-SERVER --ask --pay` (see DEPLOY.md); fix every FAIL.

Mark each line **PASS / FAIL / N/A** and note the phone model and browser version.

## A. Android phone (Chrome), at least one low-end and one recent model
| # | Step | Expect | Result |
|---|---|---|---|
| A1 | Open the site over mobile data | App loads in under 5 s, no layout overflow | |
| A2 | Browser menu → Install app | Icon appears on the home screen with the correct round icon and name | |
| A3 | Open from the icon | Full screen, no browser bar, dark status bar matches | |
| A4 | Turn on airplane mode, close and reopen the app | App opens; `7×6=` gives 42; Solvers open | |
| A5 | Long-press the icon | Shortcuts "Solvers" and "Ask AI" are shown and work | |
| A6 | Solvers → Loan repayment, change a number | Result updates; keyboard shows numbers | |
| A7 | Scan a sum: print or show `12+34×5` on paper, photograph it (airplane mode ON) | Recognised text appears, "Use in calculator" gives 182 | |
| A8 | Scan with bad light, tilt about 5°, and a curved page | Still readable, or a clear "No text found" message | |
| A9 | Ask AI with a photo of a school problem (online) | Steps and "Answer:" line; "questions left" counter drops | |
| A10 | Ask AI with the free limit used up | Clear message with an Upgrade link | |
| A11 | Settings → Language: French, then back | Whole screen changes; choice is kept after closing | |
| A12 | Rotate the phone | No broken layout; calculator keys stay tappable | |
| A13 | Font size set to Large in system settings | Text stays readable, nothing cut off | |
| A14 | TalkBack on: move through the keypad and a solver | Buttons and fields are announced with names | |
| A15 | Update test: deploy a new build, reopen the app | "A new version is ready. Reload" appears; reload works | |

## B. iPhone / iPad (Safari)
| # | Step | Expect | Result |
|---|---|---|---|
| B1 | Share → Add to Home Screen | Icon and name correct (Apple touch icon) | |
| B2 | Open from home screen, then airplane mode | Works offline (iOS may clear offline data if the app is unused for weeks: note this) | |
| B3 | Scan a sum with the camera button | Camera permission prompt, then recognition works | |
| B4 | Upload a photo taken as HEIC | Ask AI accepts it | |
| B5 | Keyboard behaviour in solver fields | Number keyboard, page does not jump or zoom | |
| B6 | Dark and light mode | Both readable | |

## C. Desktop (Chrome and Firefox, widths 1280 and 800)
| # | Step | Expect | Result |
|---|---|---|---|
| C1 | Calculator and solvers side by side | No horizontal scrollbar | |
| C2 | Keyboard: type `2+3*4` and press Enter | 14 | |
| C3 | Settings → Export, then Import | File downloads; import restores history | |

## D. Private sync on two real devices
| # | Step | Expect | Result |
|---|---|---|---|
| D1 | Phone: Settings → Turn on sync, save the key, tick the box, start | "Sync is on" | |
| D2 | Computer: "I already have a key", type the key | History from the phone appears | |
| D3 | Change something on one, tap Sync now on the other | Change appears | |
| D4 | Type the key with one wrong letter | Clear message, nothing created | |
| D5 | Delete my cloud copy | Server copy gone (check `/api/sync` returns 404 for that id is not needed; check the folder if you use DATA_DIR) | |

## E. Live Paystack payment (use Paystack TEST mode first, then one real small payment)
1. Paystack dashboard → Settings → API keys: use the **test** secret key in the server (`PAYSTACK_SECRET`) and a test Payment Page.
2. Set the Payment Page callback URL to your site; set the webhook URL to `https://YOUR-SERVER/api/paystack/webhook`.
3. In the app: Ask AI → Upgrade to Pro → pay with a Paystack **test card** (their dashboard lists the test card numbers).
| # | Step | Expect | Result |
|---|---|---|---|
| E1 | Pay on the Paystack page | You are returned to the app and see "Pro unlocked. Thank you!" within about 20 s | |
| E2 | Ask AI | Plan line shows "Pro · N / 200 questions left today" | |
| E3 | Server log | "Pro code issued for a payment" appears once | |
| E4 | Pay with a test card that fails | No Pro code; the app says it could not confirm the payment | |
| E5 | Pay less than the price (change the amount on a test page) | No Pro code | |
| E6 | Reload the callback URL again | No second code; same code returned | |
| E7 | Switch to the **live** secret key, make one real payment of the real price, then refund it from the dashboard | Same behaviour; the refund policy text matches what you do | |
| E8 | Revoke that code (`REVOKED_LICENSES`), redeploy | The code stops working with a clear message | |

## F. Real AI service
| # | Step | Expect | Result |
|---|---|---|---|
| F1 | `node scripts/smoke.js ... --ask` | PASS and a model tier line | |
| F2 | A printed word problem photo, a handwritten problem photo, a blurry photo | Sensible steps, or a clear "cannot read" message | |
| F3 | A non-maths question ("write a poem") | Politely declines | |
| F4 | A question written in French or Hausa | Answers in the same language | |
| F5 | After a day, check the AI provider dashboard | Spend matches `scripts/economics.js` within a factor of 2; if not, adjust the limits | |

## G. Record the results
Keep a copy of this sheet with dates, phones and versions. Anything that fails goes into an issue with a screenshot. When every line is PASS or N/A, you are ready to announce.
