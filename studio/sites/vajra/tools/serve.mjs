// Serves the isolated production build of this site only. Run: node tools/serve.mjs [port]
// Build first: cd studio && STUDIO_ONLY=vajra npx vite build --outDir /tmp/studio-build/vajra --emptyOutDir
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = process.env.VAJRA_BUILD || '/tmp/studio-build/vajra';
const port = Number(process.argv[2] || 5917);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  // ?slow3d=1 on the page makes the 3D chunk take 12 s, to test the slow-network notice.
  const slow = /scene-.*\.js$/.test(f) && (req.headers.referer || '').includes('slow3d') ? 12000 : 0;
  setTimeout(() => { res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }, slow);
}).listen(port, '127.0.0.1', () => console.log(`vajra build on http://127.0.0.1:${port}/sites/vajra/ pid ${process.pid}`));
