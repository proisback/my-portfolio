// Quick look at the plans (phone sheet and desktop rows) and the phone bar.
const { chromium } = require('playwright');
const URL = process.env.MITTI_URL; const OUT = '/tmp/studio-build/mitti-look/';
(async () => {
  const b = await chromium.launch();
  let ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  let p = await ctx.newPage(); await p.goto(URL, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  await p.evaluate(() => { document.querySelectorAll('.row').forEach((d) => { d.open = true; }); });
  const plans = p.locator('.plan--large');
  for (let i = 0; i < 6; i++) await plans.nth(i).screenshot({ path: OUT + `plan${i}.png` });
  await ctx.close();
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  p = await ctx.newPage(); await p.goto(URL, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + 'p-top.png' });
  await p.evaluate(() => document.querySelector('#work').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(300);
  await p.locator('.row summary').nth(4).click(); await p.waitForTimeout(700);
  await p.screenshot({ path: OUT + 'p-sheet.png' });
  await ctx.close(); await b.close();
})();
