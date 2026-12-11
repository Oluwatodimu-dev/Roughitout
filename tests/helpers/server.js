// Starts the real server as a separate process with the settings you give it, so tests can check restarts, start-up refusals and shutdown.
const { spawn } = require("child_process"), http = require("http"), path = require("path"), root = path.resolve(__dirname, "..", "..");
function startServer(env = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn("node", ["server/server.js"], { cwd: root, env: { PATH: process.env.PATH, PORT: "0", ...env }, stdio: ["ignore", "pipe", "pipe"] }); let out = "", err = "", done = false; const lines = [];
    const fin = (ok, v) => { if (!done) { done = true; ok ? resolve(v) : reject(v); } };
    p.stdout.on("data", d => { out += d; for (const l of String(d).split("\n").filter(Boolean)) { lines.push(l); try { const j = JSON.parse(l); if (j.msg === "listening") fin(true, { base: "http://127.0.0.1:" + j.port, proc: p, logs: lines, stderr: () => err, stop: () => new Promise(r => { p.once("exit", r); p.kill("SIGTERM"); }), kill: () => new Promise(r => { p.once("exit", r); p.kill("SIGKILL"); }) }); } catch (e) {} } });
    p.stderr.on("data", d => { err += d; }); p.on("exit", code => fin(false, Object.assign(Error("server exited with code " + code + ": " + err.trim()), { code, stderr: err })));
    setTimeout(() => fin(false, Error("server did not start in time: " + err)), 8000);
  });
}
function exitCode(env) { return new Promise(r => { const p = spawn("node", ["server/server.js"], { cwd: root, env: { PATH: process.env.PATH, PORT: "0", ...env }, stdio: ["ignore", "pipe", "pipe"] }); let err = "", out = ""; p.stderr.on("data", d => { err += d; }); p.stdout.on("data", d => { out += d; if (/listening/.test(out)) { p.kill("SIGKILL"); } }); p.on("exit", code => r({ code: /listening/.test(out) ? "started" : code, stderr: err })); setTimeout(() => { p.kill("SIGKILL"); }, 6000); }); }
function fakeServer(handler) { return new Promise(r => { const s = http.createServer((req, res) => { let b = ""; req.on("data", c => b += c); req.on("end", () => handler(req, res, b)); }).listen(0, () => r({ url: "http://127.0.0.1:" + s.address().port, server: s, close: () => s.close() })); }); }
const json = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
module.exports = { startServer, exitCode, fakeServer, json };
