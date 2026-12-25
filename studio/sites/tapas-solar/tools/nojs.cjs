const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('http://127.0.0.1:5687/sites/tapas-solar/', { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${__dirname}/out/nojs-${w}.png` });
    const r = await page.evaluate ? null : null;
    const fig = await page.locator('.figure-xl').textContent();
    const nav = await page.locator('[data-studio-nav] a').count();
    const dlg = await page.locator('#assume-sheet').isVisible();
    const sw = await page.locator('html').evaluate((e) => e.scrollWidth - e.clientWidth).catch(() => 'n/a');
    console.log(w, 'figure', fig.trim().slice(0, 12), '| nav links', nav, '| sheet visible', dlg, '| overflow', sw);
    await ctx.close();
  }
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:5687/sites/tapas-solar/', { waitUntil: 'networkidle' });
  await page.emulateMedia({ media: 'print' });
  console.log('print: nav visible', await page.locator('[data-studio-nav]').isVisible(), '| print sheet visible', await page.locator('#ps-date').isVisible());
  await page.pdf({ path: `${__dirname}/out/print.pdf`, format: 'A4' });
  await b.close();
})();
