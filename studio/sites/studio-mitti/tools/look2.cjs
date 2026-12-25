const { chromium } = require('playwright');
const URL = process.env.MITTI_URL; const OUT = '/tmp/studio-build/mitti-look/';
(async () => {
  const b = await chromium.launch();
  for (const [tag, w, h, mobile] of [['w768', 768, 1024, false], ['w1024', 1024, 768, false], ['land', 844, 390, true], ['p390', 390, 844, true], ['p320', 320, 568, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile });
    const p = await ctx.newPage(); await p.goto(URL, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
    await p.screenshot({ path: OUT + tag + '-top.png' });
    await p.evaluate(() => document.querySelector('.step[data-step="5"]').scrollIntoView({ block: 'end', behavior: 'instant' })); await p.waitForTimeout(600);
    await p.screenshot({ path: OUT + tag + '-sun.png' });
    console.log(tag, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    await ctx.close();
  }
  await b.close();
})();
