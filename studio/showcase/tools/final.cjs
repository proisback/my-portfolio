const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/showcase';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, opts] of [['final-desktop', { viewport: { width: 1440, height: 900 } }], ['final-phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['r2-375-top', { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['r2-768-top', { viewport: { width: 768, height: 1024 } }], ['r2-1440-top', { viewport: { width: 1440, height: 900 } }]]) {
    const ctx = await b.newContext(opts); const page = await ctx.newPage();
    await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export {}' }));
    await page.goto('http://127.0.0.1:5180/', { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    if (name === 'final-phone') {
      await page.waitForFunction(() => document.getElementById('rp')?.dataset.ready === '1');
      await page.evaluate(() => document.getElementById('rp').scrollIntoView({ behavior: 'instant' }));
      await page.locator('input[name="kind"][value="design"]').check({ force: true });
      await page.locator('#rp-biz').tap(); await page.waitForTimeout(500);
      await page.locator('#rp-biz').evaluate((e) => e.blur()); await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/r2-phone-bar-nav-away.png` });
    }
    await ctx.close();
  }
  await b.close();
})();
