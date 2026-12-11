// Tiny static server for local testing: node scripts/serve.js [folder] [port]
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(process.argv[2] || "."), port = +process.argv[3] || 8080;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain", ".xml": "application/xml" };
// If the folder has a _headers file (Netlify/Cloudflare format), apply its rules so you can test the real security policy and caching locally.
const rules = []; try { let cur = null; fs.readFileSync(path.join(root, "_headers"), "utf8").split("\n").forEach(l => { if (/^\S/.test(l) && !l.startsWith("#")) { cur = { re: new RegExp("^" + l.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"), h: {} }; rules.push(cur); } else if (cur && /^\s+[\w-]+:/.test(l)) { const i = l.indexOf(":"); cur.h[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/ ?\{\{API_ORIGIN\}\}/g, process.env.API_ORIGIN ? " " + process.env.API_ORIGIN : ""); } }); } catch (e) {}
const headersFor = p => Object.assign({}, ...rules.filter(r => r.re.test(p)).map(r => r.h));
http.createServer((req, res) => {
  const reqPath = decodeURIComponent(req.url.split("?")[0]), wh = res.writeHead.bind(res); res.writeHead = (c, h) => wh(c, Object.assign({}, headersFor(reqPath === "/" ? "/index.html" : reqPath), h));
  let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; const f = path.join(root, p);
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404, { "content-type": "text/html" }); return res.end(fs.existsSync(path.join(root, "404.html")) ? fs.readFileSync(path.join(root, "404.html")) : "Not found"); } res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); res.end(d); });
}).listen(port, () => console.log("Serving " + root + " at http://localhost:" + port));
