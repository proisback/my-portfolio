// reduced motion, no-JS, no-WebGL, widths 375/768/1920
const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/aangan-27';
const URL = process.argv[2] || 'http://127.0.0.1:5180/sites/aangan-27/';
const P = process.argv[3] === 'final' ? '' : (process.argv[3] || 'x-');
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args });
  const run = async (label, opts, fn) => {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
    await page.goto(URL + (opts.query || ''), { waitUntil: 'networkidle' });
    await page.waitForTimeout(1800);
    const out = await fn(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(label, JSON.stringify({ errors, overflow, ...out }));
    await ctx.close();
  };
  const go = (page, sel, off = 0) => page.evaluate(([s, o]) => { const el = document.querySelector(s); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + o, behavior: 'instant' }); }, [sel, off]);

  await run('reduced', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, async (page) => {
    const live = await page.evaluate(() => document.getElementById('stage').classList.contains('is-live'));
    const three = await page.evaluate(() => performance.getEntriesByType('resource').some((r) => /tower|three/.test(r.name)));
    await page.screenshot({ path: `${OUT}/${P}reduced-motion-01-top.png` });
    await go(page, '#floors'); await page.waitForTimeout(600);
    await page.focus('#scrub'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    // click a floor on the SVG elevation
    const box = await page.locator('#el-sel').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y - 120);
    await page.waitForTimeout(500);
    const floor = await page.textContent('#floor-n');
    await page.screenshot({ path: `${OUT}/${P}reduced-motion-02-explorer.png` });
    return { live, threeLoaded: three, floorAfterSvgClick: floor };
  });

  await run('nogl', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, query: '?nogl' }, async (page) => {
    await go(page, '#floors', -372); await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/${P}no-webgl-mobile-explorer.png` });
    return { live: await page.evaluate(() => document.getElementById('stage').classList.contains('is-live')) };
  });

  await run('nojs', { viewport: { width: 1280, height: 900 }, javaScriptEnabled: false }, async (page) => {
    await page.screenshot({ path: `${OUT}/${P}no-js-01-top.png` });
    await page.screenshot({ path: `${OUT}/${P}no-js-02-full.png`, fullPage: true });
    const words = await page.evaluate(() => document.body.innerText.length);
    const formVisible = await page.locator('#v-name').isVisible();
    const sheetText = await page.locator('#sheet-price').textContent();
    return { words, formVisible, sheetText };
  });

  for (const w of [375, 768, 1280, 1920]) {
    await run('w' + w, { viewport: { width: w, height: w < 800 ? 812 : 1000 } }, async (page) => {
      await page.screenshot({ path: `${OUT}/${P}w${w}-01-top.png` });
      await go(page, '#floors', w < 900 ? -350 : 0); await page.waitForTimeout(2200);
      await page.screenshot({ path: `${OUT}/${P}w${w}-02-explorer.png` });
      await page.click('.home-row__btn:not([disabled])'); await page.waitForTimeout(1600);
      await page.screenshot({ path: `${OUT}/${P}w${w}-03-sheet.png` });
      const o1 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await page.keyboard.press('Escape'); await page.waitForTimeout(600);
      await go(page, '#building', 0); await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/${P}w${w}-04-building.png` });
      return { overflowWithSheet: o1, focusBack: await page.evaluate(() => document.activeElement?.dataset?.home || document.activeElement?.tagName) };
    });
  }
  await browser.close();
})().catch((e) => { console.error('SCRIPT FAIL', e); process.exit(1); });
