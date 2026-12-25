// Diagnostic: which part of the page causes sideways scroll at 200% text on a phone.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); await p.goto(process.env.MITTI_URL, { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
  await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); await p.waitForTimeout(300);
  const sw = () => p.evaluate(() => document.documentElement.scrollWidth + '/' + innerWidth);
  console.log('all', await sw());
  for (const sel of ['.est__inputs', '.est__out', '.workings', '.result', '.legend', '.ruler', '.bar', '#area', '.seg', '.stepper', '.field-row']) {
    await p.evaluate((s) => { const e = document.querySelector(s); e.dataset.was = e.style.display; e.style.display = 'none'; }, sel);
    console.log('without', sel, await sw());
    await p.evaluate((s) => { const e = document.querySelector(s); e.style.display = e.dataset.was; }, sel);
  }
  await b.close();
})();
