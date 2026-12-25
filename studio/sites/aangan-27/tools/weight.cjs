const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [label, url] of [['build', 'http://127.0.0.1:5391/sites/aangan-27/'], ['dev', 'http://127.0.0.1:5180/sites/aangan-27/']]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = []; const reqs = [];
    page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', async (r) => { try { const b = await r.body(); reqs.push([r.url().split('/').pop().slice(0, 50), b.length]); } catch {} });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    const before = await page.evaluate(() => performance.getEntriesByType('paint').map((p) => [p.name, Math.round(p.startTime)]));
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500);
    const total = reqs.reduce((a, [, n]) => a + n, 0);
    console.log(label, JSON.stringify({ errors, requests: reqs.length, totalKB: Math.round(total / 1024), paint: before, live: await page.evaluate(() => document.getElementById('stage').classList.contains('is-live')) }));
    if (label === 'build') console.log(reqs.map(([n, b]) => `${n} ${Math.round(b / 1024)}KB`).join(' | '));
    await page.close();
  }
  await browser.close();
})();
