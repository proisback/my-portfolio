// Quick look: screenshots of the main moments at one viewport, plus console errors.
//   URL=... node sites/fernhill/tools/look.cjs <name> <width> <height> [prefix]
const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/fernhill/';
const URL = process.env.URL;
const [name = 'desktop', w = '1440', h = '900'] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const phone = Number(w) < 700;
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text()); });
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('html[data-planner="ready"]');
  await page.waitForTimeout(1500);
  const shot = (n) => page.screenshot({ path: `${OUT}r2-${name}-${n}.png` });
  await shot('01-top');
  const toState = (s, frac) => page.evaluate(([s, frac]) => { const p = document.querySelector(`.passage[data-state="${s}"]`); const y = p.getBoundingClientRect().top + scrollY - innerHeight * frac; scrollTo({ top: y, behavior: 'instant' }); }, [s, frac]);
  const f = phone || Number(w) < 1184 ? 0.62 : 0.3;
  for (const s of [0, 1, 2, 3, 4, 5]) { await toState(s, f); await page.waitForTimeout(700); await shot(`02-state${s}`); }
  // a mid-transition frame between 3 and 4
  await toState(4, f + 0.33); await page.waitForTimeout(700); await shot('02-mid-3-4');
  await page.evaluate(() => document.querySelector('#planner').scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(500); await shot('03-planner');
  await page.evaluate(() => document.querySelector('#planner-results').scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(400); await shot('03-results');
  await page.evaluate(() => document.querySelector('#fees').scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(400); await shot('04-fees');
  await page.evaluate(() => document.querySelector('.fees__table').scrollIntoView({ behavior: 'instant', block: 'center' }));
  await page.waitForTimeout(400); await shot('04-fees-table');
  await page.evaluate(() => document.querySelector('#call').scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(400); await shot('05-call');
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(400); await shot('06-end');
  await browser.close();
})();
