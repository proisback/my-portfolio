const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; const bad = [];
  page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => bad.push(r.url()));
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1:5180') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) bad.push(r.url()); });
  await page.goto('http://127.0.0.1:5180/sites/aangan-27/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await page.locator('#floors').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  console.log(JSON.stringify({ errors, bad, live: await page.evaluate(() => document.getElementById('stage').classList.contains('is-live')), title: await page.title(), badge: await page.locator('studio-badge').count() }));
  await browser.close();
})();
