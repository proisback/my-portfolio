// Quick look: a handful of frames at desktop and phone size into /tmp for review.
const { chromium } = require('playwright');
const URL = process.env.MITTI_URL;
const OUT = '/tmp/studio-build/mitti-look/';
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  for (const [tag, w, h, mobile] of [['d', 1440, 900, false], ['m', 390, 844, true]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
    p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    p.on('requestfailed', (r) => errs.push('FAILED ' + r.url()));
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.waitForTimeout(2600);
    const y = async (sel, off = 0) => { await p.evaluate(([s, o]) => { const e = document.querySelector(s); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY + o, behavior: 'instant' }); }, [sel, off]); await p.waitForTimeout(500); };
    const shot = (n) => p.screenshot({ path: OUT + tag + '-' + n + '.png' });
    await shot('top');
    for (const i of [0, 1, 3, 4, 5]) { await y(`.step[data-step="${i}"]`, mobile ? -h * 0.62 : -h * 0.12); await shot('layer' + (i + 1)); }
    await y('.step[data-step="5"]', mobile ? h * 0.45 : h * 0.55); await shot('sun');
    await y('#work'); await shot('work');
    await y('#estimate'); await shot('est');
    await y('#enquire'); await shot('form');
    console.log(tag, JSON.stringify(errs));
    await ctx.close();
  }
  await b.close();
})();
