// Round-2 walkthrough recording (390x844) and the final screenshots.
// usage: NODE_PATH=$(npm root -g) node tools/r2-video.cjs <rawVideoDir> <shotsDir>
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const URL = process.env.HR_URL || 'http://127.0.0.1:5743/sites/hundred-ridges/';
const RAW = process.argv[2], SHOTS = process.argv[3];
const GL = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

(async () => {
  const browser = await chromium.launch({ args: GL });

  /* ---- final screenshots (demo tab left as visitors see it) ---- */
  for (const [w, h, name, mobile] of [[1440, 900, 'final-desktop', false], [390, 844, 'final-phone', true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOTS, name + '.png') });
    await ctx.close();
  }
  for (const [w, h] of [[375, 812], [768, 1024], [1440, 900]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 1000 });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(SHOTS, `r2-w${w}-full.png`), fullPage: true });
    await page.evaluate(() => document.querySelector('#cmp').scrollIntoView({ block: 'start', behavior: 'instant' })); await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOTS, `r2-w${w}-results.png`) });
    await page.evaluate(() => { const t = document.querySelector('.walk__track'); scrollTo({ top: t.getBoundingClientRect().top + scrollY + t.offsetHeight * 0.55, behavior: 'instant' }); }); await page.waitForTimeout(3200);
    await page.screenshot({ path: path.join(SHOTS, `r2-w${w}-walk.png`) });
    await ctx.close();
  }

  /* ---- walkthrough ---- */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, recordVideo: { dir: RAW, size: { width: 390, height: 844 } } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch (e) { /* ignore */ } });
  const page = await ctx.newPage();
  const t0 = Date.now();
  const mark = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(5), s);
  // a slow, eased scroll driven from inside the page
  const glide = (sel, frac, ms) => page.evaluate(([sel, frac, ms]) => new Promise((done) => {
    const el = typeof sel === 'string' ? document.querySelector(sel) : null;
    const from = scrollY;
    const to = Math.max(0, el ? el.getBoundingClientRect().top + scrollY + el.offsetHeight * frac - (sel === '.walk__track' ? 0 : 70) : frac);
    const start = performance.now();
    const step = (now) => { const p = Math.min(1, (now - start) / ms), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; scrollTo({ top: from + (to - from) * e, behavior: 'instant' }); if (p < 1) requestAnimationFrame(step); else done(); };
    requestAnimationFrame(step);
  }), [sel, frac, ms]);

  await page.goto(URL, { waitUntil: 'networkidle' });
  mark('loaded');
  await page.waitForTimeout(1700);
  await page.touchscreen.tap(195, 500); // a first touch, so the 3D sheet may load on approach
  await glide('.walk__track', 0.0, 2200); mark('walk start');
  await page.waitForTimeout(1600);
  await glide('.walk__track', 0.72, 8000); mark('walk through');
  await page.waitForTimeout(900);
  // drag the elevation strip back to the pass
  const box = await page.locator('.scrub__plot').boundingBox();
  if (box) { await page.touchscreen.tap(box.x + box.width * 0.66, box.y + box.height * 0.5); }
  await page.waitForTimeout(1500); mark('scrubbed');
  await glide('#alt-slider', 0, 2600); mark('matcher');
  await page.waitForTimeout(500);
  for (const v of [1800, 1200, 600, 0]) { await page.evaluate((v) => { const i = document.querySelector('#m-alt'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, v); await page.waitForTimeout(280); }
  await page.waitForTimeout(500);
  await glide('#cmp', 0, 1500); mark('profiles');
  await page.waitForTimeout(1800);
  await glide('#fits .trek__verdict', 0, 1500);
  await page.waitForTimeout(1300); mark('first result');
  await page.locator('#fits [data-open]').first().scrollIntoViewIfNeeded();
  await page.locator('#fits [data-open]').first().tap();
  await page.waitForTimeout(1800); mark('sheet');
  await page.locator('#drawer-request').tap();
  await page.waitForTimeout(1700); mark('request form');
  await page.locator('#r-name').pressSequentially('Asha Rao', { delay: 45 });
  await page.locator('#r-phone').pressSequentially('9876543210', { delay: 35 });
  await page.locator('#r-email').pressSequentially('asha@example.com', { delay: 30 });
  await page.locator('#r-send').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.locator('#r-send').tap(); mark('send');
  await page.waitForSelector('#confirm:not([hidden])', { timeout: 15000 }); mark('confirmed');
  await page.waitForTimeout(2600);
  const video = page.video();
  await ctx.close();
  const file = await video.path();
  fs.renameSync(file, path.join(RAW, 'walkthrough.webm'));
  console.log('raw video', path.join(RAW, 'walkthrough.webm'), 'length about', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await browser.close();
})();
