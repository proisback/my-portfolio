const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/studio-mitti/';
const URL = process.env.MITTI_URL || 'http://127.0.0.1:5180/sites/studio-mitti/';
const ORIGIN = new (require('url').URL)(URL).origin + '/';
const assert = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // ---- widths + overflow
  for (const w of [375, 768, 1280, 1920]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 780 : w < 900 ? 1024 : 900 } });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForTimeout(3200);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 0, `no horizontal overflow at ${w} (delta ${over})`);
    await page.screenshot({ path: OUT + `w${w}-top.png` });
    await page.evaluate(() => { const e = document.querySelector('.step[data-step="5"]'); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY + innerHeight * 0.3, behavior: 'instant' }); });
    await page.waitForTimeout(500); await page.screenshot({ path: OUT + `w${w}-section-sun.png` });
    await page.evaluate(() => { const e = document.querySelector('#estimate'); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY, behavior: 'instant' }); });
    await page.waitForTimeout(300); await page.screenshot({ path: OUT + `w${w}-estimator.png` });
    await ctx.close();
  }
  // ---- flow + requests
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [], reqs = [], failed = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
    page.on('request', (r) => reqs.push(r.url()));
    page.on('requestfailed', (r) => failed.push(r.url()));
    page.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
    const txt = async (s) => (await page.textContent(s)).trim();
    // estimator
    assert((await txt('[data-out="low"]')) === '₹91 lakh', 'default low is ₹91 lakh: ' + await txt('[data-out="low"]'));
    await page.fill('#area', '3000');
    assert((await txt('[data-out="exact"]')) === '₹1,13,00,000 to ₹1,40,00,000', 'area 3000 exact: ' + await txt('[data-out="exact"]'));
    await page.check('input[name="type"][value="reno"]', { force: true });
    await page.focus('#finish'); await page.keyboard.press('ArrowRight');
    assert((await txt('[data-out="f-rate"]')) === '3,500', 'renovation + heirloom via keyboard rate 3,500: ' + await txt('[data-out="f-rate"]'));
    await page.check('input[name="city"][value="town"]', { force: true });
    console.log('  range now', await txt('.result__range'), '|', await txt('[data-out="months"]'));
    await page.click('#workings summary');
    await page.fill('[data-k="rates.reno.2"]', '4000');
    assert((await txt('[data-out="f-mid"]')) === '1,05,60,000', 'edited rate 4000 → mid 3000×4000×0.88: ' + await txt('[data-out="f-mid"]'));
    await page.fill('[data-k="split.reno.0"]', '20');
    assert(await page.isVisible('#split-note'), 'split note shown: ' + await txt('#split-note'));
    await page.fill('[data-k="rates.reno.2"]', '');
    assert((await page.getAttribute('[data-k="rates.reno.2"]', 'aria-invalid')) === 'true', 'empty rate cell flagged invalid');
    await page.click('#reset');
    assert((await txt('[data-out="f-rate"]')) === '3,500' && !(await page.isVisible('#split-note')), 'reset restores defaults');
    await page.fill('#area', ''); 
    assert(await page.isVisible('#result-empty') && !(await page.isVisible('#result')), 'empty state when area blank');
    await page.evaluate(() => document.querySelector('#area').blur()); await page.focus('#area'); await page.keyboard.press('Tab');
    assert(await page.isVisible('#area-err'), 'area error on blur: ' + await txt('#area-err'));
    assert(await page.isVisible('#carried-none'), 'form shows no-estimate note');
    await page.evaluate(() => document.querySelector('#est-out').scrollIntoView()); await page.waitForTimeout(200);
    await page.screenshot({ path: OUT + 'desktop-05b-estimator-empty.png' });
    await page.click('#area-reset');
    assert(await page.isVisible('#result') && (await txt('[data-out="f-area"]')) === '2,000', 'empty-state button restores a range');
    await page.click('#workings summary');
    // form
    await page.click('#send');
    assert(await page.isVisible('#errsum'), 'error summary on empty submit: ' + await txt('#errsum-title'));
    assert((await page.locator('#brief-form [aria-invalid="true"]').count()) === 5, '5 invalid fields');
    assert(await page.evaluate(() => document.activeElement.id === 'errsum'), 'focus moved to error summary');
    await page.fill('#f-email', 'nope'); await page.keyboard.press('Tab');
    assert((await txt('#f-email-err')).includes('@'), 'email format error on blur');
    await page.fill('#f-name', 'Ananya Rao'); await page.fill('#f-email', 'ananya@example.com'); await page.fill('#f-plot', 'Yelahanka, Bengaluru'); await page.selectOption('#f-start', { index: 2 });
    await page.fill('#f-home', 'Two of us, my mother, and a dog who hates stairs.');
    assert((await txt('#f-home-count')) === '49 / 600', 'counter: ' + await txt('#f-home-count'));
    await ctx.setOffline(true);
    await page.click('#send'); await page.waitForTimeout(1400);
    assert(await page.isVisible('#errsum') && !(await page.isVisible('#brief')), 'offline send shows error state: ' + await txt('#errsum-title'));
    await page.evaluate(() => document.querySelector('#errsum').scrollIntoView({ block: 'center' })); await page.screenshot({ path: OUT + 'desktop-08b-send-error.png' });
    await ctx.setOffline(false);
    await page.click('#send');
    assert((await page.getAttribute('#send', 'aria-busy')) === 'true' && (await txt('#send .btn__label')) === 'Sending the brief', 'loading state');
    await page.waitForTimeout(1500);
    assert(await page.isVisible('#brief'), 'success sheet visible');
    assert((await txt('[data-b="name2"]')) === 'Ananya Rao' && (await txt('[data-b="plot"]')) === 'Yelahanka, Bengaluru' && (await txt('#brief [data-b="range"]')).startsWith('₹'), 'brief repeats captured values: ' + await txt('#brief [data-b="what"]') + ' / ' + await txt('#brief [data-b="range"]'));
    await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(200);
    await page.screenshot({ path: OUT + 'desktop-10b-brief-print.png', fullPage: true });
    await page.emulateMedia({ media: 'screen' });
    await page.click('#edit');
    assert(await page.isVisible('#brief-form') && (await page.inputValue('#f-name')) === 'Ananya Rao', 'edit returns to form with values kept');
    // project rows
    await page.click('.index__item:nth-child(3) summary'); await page.waitForTimeout(500);
    assert((await page.locator('.row[open]').count()) === 1, 'project rows: one open at a time');
    // sun slider by keyboard
    await page.focus('#sun-time'); await page.keyboard.press('End'); for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowLeft');
    assert((await page.inputValue('#sun-clock')) === '16:30', 'sun slider moves by keyboard and the time field follows: ' + await page.inputValue('#sun-clock'));
    await page.fill('#sun-clock', '15:00'); await page.locator('#sun-clock').blur(); await page.waitForTimeout(150);
    assert((await page.inputValue('#sun-time')) === '15' && (await txt('[data-sun="wall"]')) === '5.0', 'time field drives the slider and the east wall figure: ' + await txt('#sun-read'));
    const ext = reqs.filter((u) => !u.startsWith(ORIGIN) && !u.startsWith('data:') && !u.startsWith('blob:'));
    assert(ext.length === 0, 'no external requests (' + reqs.length + ' total) ' + ext.join(','));
    assert(failed.length === 0, 'no failed requests ' + failed.join(','));
    assert(errors.length === 0, 'no console errors or warnings ' + errors.join(' | '));
    await ctx.close();
  }
  // ---- reduced motion
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
    await page.screenshot({ path: OUT + 'reduced-motion-top.png' });
    await page.evaluate(() => { const e = document.querySelector('.step[data-step="0"]'); window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 200, behavior: 'instant' }); });
    await page.waitForTimeout(400);
    const p = await page.evaluate(() => getComputedStyle(document.querySelector('#sec .sl[data-layer="4"] .d')).strokeDashoffset);
    assert(parseFloat(p) === 0, 'reduced motion: drawing complete at first caption (dashoffset ' + p + ')');
    await page.screenshot({ path: OUT + 'reduced-motion-section.png' });
    await ctx.close();
  }
  // ---- no JS
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForTimeout(500);
    const ok = await page.locator('h1').isVisible() && await page.locator('#f-name').count() === 1 && await page.locator('[data-out="low"]').textContent() === '₹91 lakh';
    assert(ok, `no-JS ${w}: h1, form and default estimate present`);
    await page.locator('#section .scrolly').scrollIntoViewIfNeeded();
    await page.screenshot({ path: OUT + `nojs-${w}-section.png` });
    await page.screenshot({ path: OUT + `nojs-${w}-full.png`, fullPage: true });
    await ctx.close();
  }
  await browser.close();
})();
