// usage: node round3-check.cjs [baseURL]  -> exits 1 on any failure
// 1. "Questions buyers ask" is at least 320 px wide at 1440, and stays put when the floors table opens.
// 2. With the floors table open at 320, 375 and 390, no cell is clipped and nothing runs off the screen.
// 3. At 320 and 390 with the root font size doubled, scrollWidth <= clientWidth, with no clip hiding it.
// 4. The hero button is fully visible above the phone bar at 390 x 844 and 360 x 740.
// 5. A damaged saved draft does not stop the page.
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:5733/sites/aangan-27/';
const OUT = '/home/user/my-portfolio/deliverables/screens/aangan-27';
const fails = [];
const R = {};
(async () => {
  const browser = await chromium.launch();
  const open = async (w, h, o = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 800, isMobile: w < 800, ...o });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
    return { ctx, page, errors };
  };
  { // 1
    const { ctx, page, errors } = await open(1440, 900);
    await page.goto(URL + '?nogl', { waitUntil: 'networkidle' });
    const before = await page.evaluate(() => { const a = document.querySelector('.asks').getBoundingClientRect(); const t = document.querySelector('.progress__table').getBoundingClientRect(); return { w: Math.round(a.width), tx: Math.round(t.left) }; });
    await page.evaluate(() => { const d = document.querySelector('.asks details:last-of-type'); d.open = true; d.scrollIntoView({ block: 'start', behavior: 'instant' }); });
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => { const a = document.querySelector('.asks').getBoundingClientRect(); const t = document.querySelector('.progress__table').getBoundingClientRect(); return { w: Math.round(a.width), tx: Math.round(t.left), over: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    await page.screenshot({ path: `${OUT}/r3-asks-1440.png` });
    await page.evaluate(() => document.querySelector('.progress').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/r3-section-1440.png` });
    R.asks1440 = { before, after, errors };
    if (before.w < 320) fails.push(`asks is ${before.w}px wide at 1440`);
    if (after.w !== before.w || after.tx !== before.tx) fails.push('opening the floors table moves the layout at 1440');
    if (errors.length) fails.push('console errors at 1440');
    await ctx.close();
  }
  for (const w of [320, 375, 390]) { // 2
    const { ctx, page } = await open(w, 740);
    await page.goto(URL + '?nogl', { waitUntil: 'networkidle' });
    await page.evaluate(() => { const d = document.querySelector('.asks details:last-of-type'); d.open = true; d.scrollIntoView({ block: 'start', behavior: 'instant' }); });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth; let clipped = 0; let off = 0; let cells = 0;
      for (const c of document.querySelectorAll('.allfloors th, .allfloors td')) {
        cells++; const b = c.getBoundingClientRect();
        if (c.scrollWidth > c.clientWidth + 1) clipped++;
        if (b.right > vw + 0.5 || b.left < -0.5) off++;
      }
      const box = document.querySelector('.allfloors');
      return { cells, clipped, off, boxScroll: box.scrollWidth - box.clientWidth, over: document.documentElement.scrollWidth - vw, lastCell: document.querySelector('.allfloors tbody tr td:last-child').textContent };
    });
    if (w === 320) await page.screenshot({ path: `${OUT}/r3-asks-320.png` });
    R['table' + w] = r;
    if (r.clipped || r.off || r.over > 0 || r.boxScroll > 0) fails.push(`floors table at ${w}: ${JSON.stringify(r)}`);
    await ctx.close();
  }
  for (const w of [320, 390]) { // 3
    const { ctx, page } = await open(w, 740);
    await page.goto(URL + '?nogl', { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: 'html{font-size:200%}' });
    await page.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const de = document.documentElement; const vw = de.clientWidth; const out = [];
      for (const e of document.querySelectorAll('[data-nav-page] *')) {
        const b = e.getBoundingClientRect();
        if (b.width && b.right > vw + 1 && !e.closest('dialog') && !e.closest('.stage') && !e.closest('.scrub') && getComputedStyle(e).position !== 'fixed') out.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className.baseVal ?? e.className).split(' ')[0]) + ' ' + Math.round(b.right));
      }
      const t = document.querySelector('.hero__27').getBoundingClientRect();
      return { scrollWidth: de.scrollWidth, clientWidth: vw, clip: getComputedStyle(document.querySelector('[data-nav-page]')).overflowX, title27Right: Math.round(t.right), off: [...new Set(out)].slice(0, 24) };
    });
    await page.screenshot({ path: `${OUT}/r3-text200-${w}.png` });
    R['text200_' + w] = r;
    if (r.scrollWidth > r.clientWidth) fails.push(`200% text at ${w}: page is ${r.scrollWidth}px wide`);
    if (r.off.length) fails.push(`200% text at ${w}: ${r.off.length}+ elements run past the edge`);
    if (r.clip !== 'visible') fails.push('page wrapper still clips');
    await ctx.close();
  }
  for (const [w, h] of [[390, 844], [360, 740]]) { // 4
    const { ctx, page } = await open(w, h);
    await page.goto(URL + '?nogl', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => {
      const b = document.querySelector('.hero__actions .btn').getBoundingClientRect();
      const bar = document.querySelector('[data-studio-nav] > ul').getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), barTop: Math.round(bar.top), vh: innerHeight };
    });
    await page.screenshot({ path: `${OUT}/r3-hero-${w}.png` });
    R['hero' + w] = r;
    if (r.bottom > Math.min(r.barTop, r.vh)) fails.push(`hero button at ${w}x${h} ends at ${r.bottom}, bar starts at ${r.barTop}`);
    await ctx.close();
  }
  { // 5
    const { ctx, page, errors } = await open(390, 844);
    await ctx.addInitScript(() => { try { localStorage.setItem('aangan27.draft', JSON.stringify({ v: 2, floor: 99, home: '99-Z', emi: { down: 'x', rate: 7, years: {} }, visit: { floor: 99, step: 7, name: 5 } })); } catch {} });
    await page.goto(URL + '?nogl', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.getElementById('visit-form').scrollIntoView({ block: 'start', behavior: 'instant' }));
    await page.waitForTimeout(300);
    const before = await page.textContent('#stepper [aria-current]');
    await page.click('#v-next').catch(() => {});
    await page.waitForTimeout(300);
    const after = await page.textContent('#stepper [aria-current]');
    R.corrupt = { before, after, floor: await page.textContent('#floor-n').catch(() => null), errors };
    if (errors.length || before === after) fails.push('damaged draft: ' + JSON.stringify(R.corrupt));
    await ctx.close();
  }
  console.log(JSON.stringify(R, null, 1));
  console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ALL PASS');
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})();
