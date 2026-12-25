// usage: node peek.cjs [baseURL]  -> plan of each home (desktop), phone explorer and phone plan, tablet top
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:5733/sites/aangan-27/';
const OUT = '/home/user/my-portfolio/deliverables/screens/aangan-27';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const open = async (vp, m) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: m ? 2 : 1, hasTouch: m, isMobile: m });
    const page = await ctx.newPage();
    page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
    await page.goto(URL + '?nogl', { waitUntil: 'networkidle' });
    return { ctx, page };
  };
  // the four plans, side by side, straight from the page's own renderer
  {
    const { ctx, page } = await open({ width: 1440, height: 900 }, false);
    await page.evaluate(() => document.getElementById('floors').scrollIntoView());
    await page.waitForTimeout(500);
    for (const [floor, letter] of [[17, 'C']]) {
      await page.click(`.home-row__btn[data-home="${floor}-${letter}"]`).catch(() => {});
    }
    await page.waitForTimeout(600);
    const el = await page.$('#sheet-plan');
    if (el) await el.screenshot({ path: `${OUT}/r2-plan-C.png` });
    await page.evaluate(() => { document.getElementById('sheet-inner').scrollTop = 620; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/r2-desktop-sheet-rooms.png` });
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ width: 390, height: 844 }, true);
    await page.evaluate(() => { const el = document.querySelector('.floor'); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 380); });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/r2-phone-plate.png` });
    await page.click('.home-row__btn:not([disabled])');
    await page.waitForTimeout(700);
    await page.evaluate(() => { document.getElementById('sheet-inner').scrollTop = 330; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/r2-phone-plan.png` });
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ width: 768, height: 1024 }, false);
    await page.screenshot({ path: `${OUT}/r2-tablet-top.png` });
    await ctx.close();
  }
  console.log(JSON.stringify({ errors }));
  await browser.close();
})();
