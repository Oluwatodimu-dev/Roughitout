// Address of your Rough It Out AI server (see server/README.md). Leave empty to hide AI until it is set up.
// Example: window.ROUGH_API_URL = "https://roughitout-api.onrender.com";
window.ROUGH_API_URL = "";
// Payment page for Pro (a Paystack payment-page link whose callback URL is your site). Leave empty to hide the Upgrade button.
window.ROUGH_PRO_URL = "";
// Set by the build (HIDE_BETA_LANGS=1): show only the fully reviewed languages.
window.ROUGH_HIDE_BETA = false;
// Shown as "Send feedback" in Settings (set by the build from CONTACT_EMAIL).
window.ROUGH_CONTACT = "";
// Set by the build from package.json.
window.ROUGH_VERSION = "dev";
// Optional human check for free Ask AI questions (Cloudflare Turnstile site key; also set TURNSTILE_SECRET on the server).
window.ROUGH_TURNSTILE_SITEKEY = "";
