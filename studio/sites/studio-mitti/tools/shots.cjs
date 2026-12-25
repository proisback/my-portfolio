// Screenshots for review. Run from the studio root while the dev server is up:
//   node sites/studio-mitti/tools/shots.cjs [desktop|mobile]
const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/studio-mitti/';
const URL = process.env.MITTI_URL || 'http://127.0.0.1:5180/sites/studio-mitti/';
(async () => {
  const which = process.argv[2] || 'all';
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [tag, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    if (which !== 'all' && which !== tag) continue;
    const mobile = tag === 'mobile';
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
    page.on('requestfailed', (r) => errors.push('FAILED ' + r.url()));

    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3400);
    const shot = (name) => page.screenshot({ path: OUT + tag + '-' + name + '.png' });
    const y = async (sel, off = 0) => { await page.evaluate(([s, o]) => { const e = document.querySelector(s); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY + o, behavior: 'instant' }); }, [sel, off]); await page.waitForTimeout(450); };
    await shot('01-top');
    await y('#notes'); await shot('02-notes');
    for (const i of [0, 1, 2, 3, 4, 5]) { await y(`.step[data-step="${i}"]`, mobile ? -h * 0.62 : -h * 0.12); await shot(`03-section-layer${i + 1}`); }
    await y('.step[data-step="5"]', mobile ? h * 0.1 : h * 0.3); await shot('03-section-sun-mid');
    await y('.step[data-step="5"]', mobile ? h * 0.45 : h * 0.62); await shot('03-section-sun-late');
    await y('#work'); await shot('04-work');
    await y('#estimate'); await shot('05-estimator');
    await y('#est-out', -20); await shot('05-estimator-results');
    await page.click('#workings summary'); await y('#workings'); await shot('06-workings');
    await page.click('#workings summary');
    await y('#enquire'); await shot('07-form');
    await page.click('#send'); await page.waitForTimeout(300); await y('#brief-form', -10); await shot('08-form-errors');
    await page.fill('#f-name', 'Ananya Rao'); await page.fill('#f-email', 'ananya@example.com'); await page.fill('#f-plot', 'Yelahanka, Bengaluru'); await page.selectOption('#f-start', { index: 2 });
    await page.fill('#f-home', 'Two of us, my mother, and a dog who hates stairs. We cook a lot and want the kitchen to open onto the courtyard.');
    await page.click('#send'); await page.waitForTimeout(350); await shot('09-form-loading');
    await page.waitForTimeout(1800); await shot('10-success');
    await page.click('#edit'); await page.waitForTimeout(100);
    await page.evaluate(async () => { for (let p = 0; p < document.body.scrollHeight; p += 400) { window.scrollTo({ top: p, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 30)); } window.scrollTo({ top: 0, behavior: 'instant' }); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: OUT + tag + '-11-full.png', fullPage: true });
    console.log(tag, 'console errors:', JSON.stringify(errors));
    await ctx.close();
  }
  await browser.close();
})();
