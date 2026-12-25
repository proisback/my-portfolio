// usage: node shoot.cjs <round> [desktop|phone|both]
const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/showcase';
const round = process.argv[2] || 'r1';
const which = process.argv[3] || 'both';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const views = [];
  if (which !== 'phone') views.push(['desktop', { viewport: { width: 1440, height: 900 } }]);
  if (which !== 'desktop') views.push(['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]);
  for (const [name, opts] of views) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export {}' }));
    const errs = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    page.on('requestfailed', (r) => errs.push('FAILED ' + r.url()));
    page.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
    await page.goto('http://127.0.0.1:5180/', { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    const shot = (n) => page.screenshot({ path: `${OUT}/${round}-${name}-${n}.png` });
    await shot('01-top');
    // manifest mid-way: first row developing
    const y = await page.evaluate(() => { const r = document.querySelector('#ch-01 .shots').getBoundingClientRect(); return r.top + scrollY - innerHeight * 0.62; });
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(500);
    await shot('02-signature-mid');
    for (const id of ['ch-02', 'ch-03', 'ch-06', 'checks', 'plan', 'planner', 'route']) {
      await page.evaluate((id) => { const el = document.getElementById(id); scrollTo({ top: el.getBoundingClientRect().top + scrollY - 40, behavior: 'instant' }); }, id);
      await page.waitForTimeout(450);
      await shot('03-' + id);
    }
    // scroll through for full page
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let s = 0; s < h; s += 500) { await page.evaluate((s) => scrollTo({ top: s, behavior: 'instant' }), s); await page.waitForTimeout(60); }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${round}-${name}-full.png`, fullPage: true });
    console.log(name, 'height', h, 'overflowX', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'errors', JSON.stringify(errs));
    await ctx.close();
  }
  await browser.close();
})();
