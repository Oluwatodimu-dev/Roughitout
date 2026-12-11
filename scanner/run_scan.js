// Reads a folder of raw grey images + index.json, scans each one with scan.js, prints the results as JSON.   node scanner/run_scan.js <dir>
const fs = require("fs"), path = require("path"); global.window = { RIO_SCAN_MODEL: null }; global.document = {};
const S = require("../scan.js"), root = path.resolve(__dirname, ".."); eval(fs.readFileSync(path.join(root, "scan-model.js"), "utf8").replace("window.RIO_SCAN_MODEL =", "global.__M ="));
S.setModel(global.__M); const dir = process.argv[2], idx = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")), out = [];
for (const it of idx) { const d = fs.readFileSync(path.join(dir, it.file)), t0 = process.hrtime.bigint(); let r; try { r = S.scanGray({ width: it.w, height: it.h, data: new Uint8Array(d) }); } catch (e) { r = { error: e.message, lines: [] }; } out.push({ id: it.id, tag: it.tag, truth: it.truth, text: r.lines[0] ? r.lines[0].text : "", lines: r.lines.length, ms: Number(process.hrtime.bigint() - t0) / 1e6, minp: r.lines[0] ? Math.min(...r.lines[0].glyphs.map(g => g.p)) : 0 }); }
console.log(JSON.stringify(out));
