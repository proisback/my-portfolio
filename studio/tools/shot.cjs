// Usage: node tools/shot.cjs <url> <out.png> <width> <height> [scrollY] [full]
const { chromium } = require('playwright');
(async () => {
  const [url, out, w, h, y, full] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const phone = Number(w) < 600;
  const c = await b.newContext({ viewport: { width: Number(w), height: Number(h) }, isMobile: phone, hasTouch: phone });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  p.on('console', (m) => m.type() === 'error' && errs.push('console: ' + m.text().slice(0, 160)));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(2500);
  if (y && Number(y)) { await p.evaluate((yy) => window.scrollTo(0, yy), Number(y)); await p.waitForTimeout(1200); }
  await p.screenshot({ path: out, fullPage: full === 'full' });
  console.log(JSON.stringify({ out, errors: errs }));
  await b.close();
})();
