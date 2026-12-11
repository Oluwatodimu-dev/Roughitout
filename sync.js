"use strict";
/* Rough It Out – private sync. Zero-knowledge: your recovery key never leaves your devices; the server stores only encrypted data.
   Key (128 bits + a 2-letter typo check, shown as ABCD-EFGH-…)  --HKDF-->  vault id (what the server sees)  +  AES-256-GCM key (stays on device). */
const RIOSync = (() => {
  const te = new TextEncoder(), td = new TextDecoder(), B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", SALT = te.encode("roughitout-sync-v1");
  const cr = () => globalThis.crypto;
  const b64u = u8 => { let s = ""; u8.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const unb64u = s => { const p = s.replace(/-/g, "+").replace(/_/g, "/"), bin = atob(p + "===".slice((p.length + 3) % 4)); return Uint8Array.from(bin, c => c.charCodeAt(0)); };
  function toB32(bytes) { let bits = 0, val = 0, out = ""; for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits > 0) out += B32[(val << (5 - bits)) & 31]; return out; }
  function fromB32(s) { let bits = 0, val = 0; const out = []; for (const ch of s) { val = (val << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return Uint8Array.from(out); }
  const fmtKey = s => s.match(/.{1,4}/g).join("-");
  const checksum = s26 => { let sum = 0; for (let i = 0; i < s26.length; i++) sum += (B32.indexOf(s26[i]) + 1) * (i + 1) * 7; sum %= 1024; return B32[(sum >> 5) & 31] + B32[sum & 31]; };   // catches any single wrong character and swapped neighbours
  function genKey() { const k = toB32(cr().getRandomValues(new Uint8Array(16))); return fmtKey(k + checksum(k)); }
  const clean = s => String(s || "").toUpperCase().replace(/[\s-]/g, "").replace(/0/g, "O").replace(/1/g, "I").replace(/8/g, "B");   // forgives O/0, I/1, B/8 typos
  function keyProblem(s) { s = clean(s); if (!/^[A-Z2-7]{28}$/.test(s)) return "format"; return checksum(s.slice(0, 26)) === s.slice(26) ? null : "checksum"; }
  function normKey(s) { return keyProblem(s) ? null : clean(s).slice(0, 26); }
  const canon = s => (keyProblem(s) ? null : clean(s));   // the 28-character form (secret + typo check) that is stored and passed around   // returns the 26-letter secret; null if it is not a valid key
  async function derive(key) {
    const k = normKey(key); if (!k) throw Error(keyProblem(key) === "checksum" ? "That recovery key has a typing mistake. Check it and try again." : "That recovery key is not valid. It has 28 letters and numbers.");
    const raw = fromB32(k).slice(0, 16), base = await cr().subtle.importKey("raw", raw, "HKDF", false, ["deriveBits", "deriveKey"]);
    const idBits = await cr().subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: SALT, info: te.encode("vault-id") }, base, 256);
    const enc = await cr().subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: SALT, info: te.encode("encrypt") }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    const wBits = await cr().subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: SALT, info: te.encode("write-token") }, base, 256);
    return { id: b64u(new Uint8Array(idBits)), enc, wtoken: b64u(new Uint8Array(wBits)) };   // id = where it lives; wtoken = permission to change it (never in a URL)
  }
  async function encrypt(v, obj) { const iv = cr().getRandomValues(new Uint8Array(12)), ct = await cr().subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode("RIO1" + v.id) }, v.enc, te.encode(JSON.stringify(obj))); return b64u(iv) + "." + b64u(new Uint8Array(ct)); }
  async function decrypt(v, blob) {
    const parts = String(blob).split("."); if (parts.length !== 2) throw Error("Cloud data is damaged.");
    try { const pt = await cr().subtle.decrypt({ name: "AES-GCM", iv: unb64u(parts[0]), additionalData: te.encode("RIO1" + v.id) }, v.enc, unb64u(parts[1])); return JSON.parse(td.decode(pt)); } catch (e) { throw Error("Could not unlock the cloud data. The recovery key may be wrong, or the data was changed."); }
  }
  /* data = { key: { t: timestampMs, v: value } }. Newer side wins per key; lists are merged so nothing is lost.
     History entries have ids; deletions travel as "hdel" = { ids: [...], clear: ms } so a deleted or cleared entry stays deleted on every device. */
  function mergeData(local, remote) {
    const out = {}, keys = new Set([...Object.keys(local || {}), ...Object.keys(remote || {})]);
    keys.forEach(k => {
      const a = local && local[k], b = remote && remote[k]; if (!a || !b) { out[k] = a || b; return; }
      const newer = a.t >= b.t ? a : b, older = newer === a ? b : a;
      if (k === "hdel") { const ids = [...new Set([...(a.v.ids || []), ...(b.v.ids || [])])].slice(-300); out[k] = { t: Math.max(a.t, b.t), v: { ids, clear: Math.max(a.v.clear || 0, b.v.clear || 0) } }; }
      else if ((k === "history" || k === "recent") && Array.isArray(a.v) && Array.isArray(b.v)) { const seen = new Set(), list = []; [...newer.v, ...older.v].forEach(x => { const id = x && x.id ? x.id : JSON.stringify(x); if (!seen.has(id)) { seen.add(id); list.push(x); } }); out[k] = { t: Math.max(a.t, b.t), v: list.slice(0, k === "history" ? 100 : 4) }; }
      else out[k] = newer;
    });
    const d = out.hdel && out.hdel.v; if (d && out.history && Array.isArray(out.history.v)) { const gone = new Set(d.ids || []); out.history = { t: out.history.t, v: out.history.v.filter(x => !(x && x.id && (gone.has(x.id) || (d.clear && Number(String(x.id).split("-")[0]) <= d.clear)))) }; }
    return out;
  }
  const sameData = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /* One sync round: pull, merge, push. Retries if another device wrote in between. */
  async function run({ base, key, local, version, fetchFn }) {
    const f = fetchFn || globalThis.fetch.bind(globalThis), v = await derive(key), url = base + "/api/sync/" + v.id; let merged = local, ver = version || 0, remoteChanged = false, clockOffset = null; const tick = j => { if (j && typeof j.serverTime === "number") clockOffset = j.serverTime - Date.now(); };
    for (let attempt = 0; attempt < 4; attempt++) {
      const g = await f(url); let remote = null, rv = 0;
      if (g.status === 200) { const j = await g.json(); tick(j); remote = await decrypt(v, j.blob); rv = j.version; } else if (g.status !== 404) throw Error("The sync service answered with an error (" + g.status + ").");
      if (remote) { const m = mergeData(local, remote); remoteChanged = remoteChanged || !sameData(m, local); merged = m; } else { merged = local; rv = 0; }
      if (remote && sameData(merged, remote)) return { merged, version: rv, remoteChanged, pushed: false, clockOffset };
      const p = await f(url, { method: "PUT", headers: { "Content-Type": "application/json", "X-Vault-Token": v.wtoken }, body: JSON.stringify({ blob: await encrypt(v, merged), base: rv }) });
      if (p.status === 200) { const j = await p.json(); tick(j); return { merged, version: j.version, remoteChanged, pushed: true, clockOffset }; }
      if (p.status === 409) { local = merged; continue; }
      const j = await p.json().catch(() => ({})); throw Error(j.error || "Could not save to the cloud (" + p.status + ").");
    }
    throw Error("Sync kept colliding with another device. Try again in a moment.");
  }
  async function exists({ base, key, fetchFn }) { const v = await derive(key), r = await (fetchFn || globalThis.fetch.bind(globalThis))(base + "/api/sync/" + v.id); if (r.status === 200) return true; if (r.status === 404) return false; throw Error("The sync service answered with an error (" + r.status + ")."); }
  async function remove({ base, key, fetchFn }) { const v = await derive(key), r = await (fetchFn || globalThis.fetch.bind(globalThis))(base + "/api/sync/" + v.id, { method: "DELETE", headers: { "X-Vault-Token": v.wtoken } }); if (r.status === 401) throw Error("Not allowed. This copy can only be changed from a device that has the recovery key."); if (!r.ok && r.status !== 404) throw Error("Could not delete the cloud copy (" + r.status + ")."); return true; }
  return { genKey, normKey, canon, keyProblem, checksum, derive, encrypt, decrypt, mergeData, run, remove, exists };
})();
if (typeof module !== "undefined") module.exports = RIOSync;
