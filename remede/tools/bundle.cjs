// Embarque public/ dans le Worker (src/files.gen.js). Lancé tout seul par wrangler.
const fs = require("fs"), path = require("path"), crypto = require("crypto"), root = path.join(__dirname, "../public"), out = {};
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
(function walk(d) { for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else { const b = fs.readFileSync(p); out["/" + path.relative(root, p)] = [T[path.extname(p)], crypto.createHash("sha256").update(b).digest("hex").slice(0, 16), b.toString("base64")]; } } })(root);
fs.writeFileSync(path.join(__dirname, "../src/files.gen.js"), "export default " + JSON.stringify(out) + ";\n");
