// Round-2 look check: screenshots of the main states at one viewport.
// usage: NODE_PATH=$(npm root -g) node tools/r2-look.cjs <width> <height> <tag> [touch]
const { chromium } = require('playwright');
const path = require('path');
const [w, h, tag, touch] = [Number(process.argv[2] || 1440), Number(process.argv[3] || 900), process.argv[4] || 'd', process.argv[5] === 'touch'];
const URL = process.env.HR_URL || 'http://127.0.0.1:5743/sites/hundred-ridges/';
const OUT = process.env.HR_OUT || '/tmp/claude-0/s/853183720250/scratchpad/hundred-ridges/r2';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => problems.push('failed: ' + r.url()));
  const shot = async (name) => page.screenshot({ path: path.join(OUT, `${tag}-${name}.png`) });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await shot('01-top');
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  console.log('scrollWidth/innerWidth', sw);
  // walk: scroll into the track
  await page.evaluate(() => { const t = document.querySelector('.walk__track'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY + t.offsetHeight * 0.5); });
  await page.waitForTimeout(3500);
  console.log('walk-3d', await page.evaluate(() => document.documentElement.className));
  await shot('02-walk-mid');
  await page.evaluate(() => { const t = document.querySelector('.walk__track'); window.scrollTo(0, t.getBoundingClientRect().top + scrollY + t.offsetHeight * 0.02); });
  await page.waitForTimeout(1200);
  await shot('03-walk-start');
  await page.evaluate(() => document.querySelector('#match').scrollIntoView());
  await page.waitForTimeout(600);
  await shot('04-match');
  await page.evaluate(() => document.querySelector('#cmp').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(400);
  await shot('05-results');
  await page.evaluate(() => window.scrollBy(0, innerHeight * 0.8));
  await page.waitForTimeout(300);
  await shot('06-results-2');
  // sea level
  await page.evaluate(() => { const i = document.querySelector('#m-alt'); i.value = 0; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#cmp').scrollIntoView({ block: 'start' }); });
  await page.waitForTimeout(400);
  console.log('sea level sum:', await page.textContent('#match-sum'));
  await shot('07-sea-level');
  // open sheet
  await page.click('#fits [data-open]');
  await page.waitForTimeout(700);
  await shot('08-sheet');
  await page.goBack();
  await page.waitForTimeout(500);
  console.log('sheet open after back:', await page.evaluate(() => document.querySelector('#drawer').open));
  await page.evaluate(() => document.querySelector('#how').scrollIntoView());
  await page.waitForTimeout(400);
  await shot('09-how');
  await page.evaluate(() => document.querySelector('#request').scrollIntoView());
  await page.waitForTimeout(400);
  await shot('10-request');
  await page.screenshot({ path: path.join(OUT, `${tag}-full.png`), fullPage: true });
  console.log('problems:', problems.length ? problems.join('\n') : 'none');
  await browser.close();
})();
