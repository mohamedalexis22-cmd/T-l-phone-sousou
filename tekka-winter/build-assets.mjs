// Intègre les fichiers de public/ dans le worker (src/assets.gen.js)
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const out = {};
const walk = (d) => readdirSync(d).forEach((f) => {
  const p = join(d, f);
  if (statSync(p).isDirectory()) return walk(p);
  const type = TYPES[extname(p)];
  if (type) out['/' + relative('public', p).replace(/\\/g, '/')] = { type, body: readFileSync(p, 'utf8') };
});
walk('public');
writeFileSync('src/assets.gen.js', '// Généré par build-assets.mjs — ne pas modifier\nexport default ' + JSON.stringify(out) + ';\n');
console.log('assets:', Object.keys(out).join(', '));
