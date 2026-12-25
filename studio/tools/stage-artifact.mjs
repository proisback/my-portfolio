// Stage a built studio/dist for a private Claude artifact preview.
// Usage: node tools/stage-artifact.mjs <distDir> <outDir>
// Copies the build, makes every in-site link name its index.html (an artifact
// serves files, not folders), drops .woff fallbacks (.woff2 is enough for any
// current browser) and prints a JSON manifest for the publish call.
import { cpSync, rmSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const [dist, out] = process.argv.slice(2).map((p) => resolve(p));
if (!dist || !out) { console.error('usage: stage-artifact.mjs <distDir> <outDir>'); process.exit(1); }
rmSync(out, { recursive: true, force: true });
cpSync(dist, out, { recursive: true });

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p); else files.push(p);
  }
})(out);

let rewrites = 0;
const kept = [];
for (const f of files) {
  if (f.endsWith('.woff')) { rmSync(f); continue; }
  if (f.endsWith('.html')) {
    let html = readFileSync(f, 'utf8');
    const before = html;
    // href="sites/slug/" or "./sites/slug/" or "../../" or "../slug/" -> add index.html
    html = html.replace(/href="((?:\.{0,2}\/)*(?:[\w-]+\/)*)"/g, (m, path) => (path && !path.startsWith('/') ? `href="${path}index.html"` : m));
    if (html !== before) { rewrites++; writeFileSync(f, html); }
  }
  kept.push(f);
}
const manifest = kept.map((f) => ({ as: relative(out, f).split('\\').join('/'), path: f }));
writeFileSync(join(out, '..', 'manifest.json'), JSON.stringify(manifest));
const bytes = kept.reduce((n, f) => n + statSync(f).size, 0);
console.log(JSON.stringify({ files: kept.length, bytes, htmlRewritten: rewrites, manifest: join(out, '..', 'manifest.json') }));
