"use strict";
/* Rough It Out – translations. English text is the key; a missing translation simply shows English. */
const L10N = {}, LANGS_ALL = [["en", "English", 0], ["fr", "Français", 0], ["es", "Español", 0], ["pt", "Português", 0], ["ha", "Hausa", 1], ["yo", "Yorùbá", 1], ["ig", "Igbo", 1], ["pcm", "Naijá (Pidgin)", 1]];   // 1 = beta: needs review by native speakers
const LANGS = LANGS_ALL.filter(l => !(typeof window !== "undefined" && window.ROUGH_HIDE_BETA && l[2]));   // build with HIDE_BETA_LANGS=1 to ship only the reviewed languages
let LANG = "en", NUM_LOCALE = "en-US", DECIMAL_COMMA = false;
const NUM_FORMATS = { en: ["en-US", false], fr: ["fr-FR", true], es: ["es-ES", true], pt: ["pt-PT", true], ha: ["en-NG", false], yo: ["en-NG", false], ig: ["en-NG", false], pcm: ["en-NG", false] };   // numbers follow the language: 1 234,56 in French, 1,234.56 in English
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function t(s) { if (LANG === "en") return s; const d = L10N[LANG]; return d && hasOwn(d, s) ? d[s] : s; }
const LANG_CODES = LANGS.map(l => l[0]);
const pickLang = pref => { if (LANG_CODES.includes(pref)) return pref; const n = (navigator.language || "en").toLowerCase().split("-")[0]; return LANG_CODES.includes(n) ? n : "en"; };
function loadLang(code) {
  return new Promise(ok => {
    if (code === "en" || L10N[code]) return ok(true);
    const s = document.createElement("script"); s.src = "lang/" + code + ".js"; s.onload = () => ok(!!L10N[code]); s.onerror = () => ok(false); document.head.append(s);
  });
}
function applyStatic() {   // elements marked data-i18n="English text" in index.html
  document.querySelectorAll("[data-i18n]").forEach(el => { const en = el.getAttribute("data-i18n"); el.textContent = t(en); });
  document.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = t(el.getAttribute("data-i18n-title")); });
  document.documentElement.lang = LANG;
}
async function setLang(code) { if (!LANG_CODES.includes(code)) code = "en"; await loadLang(code); LANG = L10N[code] || code === "en" ? code : "en"; [NUM_LOCALE, DECIMAL_COMMA] = NUM_FORMATS[LANG] || NUM_FORMATS.en; applyStatic(); }
if (typeof module !== "undefined") module.exports = { L10N, LANGS, t, setLang, pickLang };
