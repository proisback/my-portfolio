// Round-3 checks: real mouse clicks on the segmented controls after a field
// click (N1), 40 fresh loads of the sun section (N2), leftover-bill sentence (N3).
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:5687/sites/tapas-solar/';
let fails = 0;
const ok = (n, p, note = '') => { if (!p) fails += 1; console.log(p ? 'PASS' : 'FAIL', n, note); };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = []; page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|ReadPixels/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  // OLD=1 puts the round-2 rules back, to show this check catches the defect.
  if (process.env.OLD) await page.addStyleTag({ content: '.segmented input{z-index:auto!important}.segmented label:active span{opacity:.72;box-shadow:none}' });
  const centre = async (sel) => { const r = await page.locator(sel).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const click = async (sel) => { const [x, y] = await centre(sel); await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(120); };
  const res = [];
  for (const field of ['#bill', '#area', '#subsidy']) {
    for (const [value, name] of [['factory', 'building'], ['home', 'building'], ['society', 'building'], ['units', 'mode'], ['bill', 'mode']]) {
      const f = value === 'bill' && field === '#bill' ? '#area' : field === '#bill' && await page.locator('#bill').isHidden() ? '#units' : field;
      await page.locator(f).scrollIntoViewIfNeeded();
      await click(f);
      await page.waitForTimeout(80);
      await page.locator(`input[name="${name}"][value="${value}"]`).scrollIntoViewIfNeeded();
      await click(`label:has(input[name="${name}"][value="${value}"])`);
      const got = await page.evaluate((n) => document.querySelector(`input[name="${n}"]:checked`).value, name);
      res.push(`${f}>${value}:${got === value ? 'ok' : 'IGNORED'}`);
    }
  }
  ok('N1 mouse: field click then segment click, 15 combinations', res.every((r) => r.endsWith(':ok')), res.filter((r) => !r.endsWith(':ok')).join(' ') || 'all took effect');
  if (process.env.OLD) { await b.close(); return; }
  // N3
  await click('label:has(input[name="building"][value="factory"])');
  const note = await page.textContent('[data-out="remainNote"]');
  ok('N3 factory leftover sentence names the credit', /credited at less than full value/.test(note), note);
  await click('label:has(input[name="building"][value="society"])');
  ok('N3 society sentence does not', !/credited/.test(await page.textContent('[data-out="remainNote"]')));
  // N8, N9
  await page.locator('#assumptions summary').click();
  await page.fill('#a-creditRate', '0');
  ok('N8 negative figure uses one minus style', /^-₹/.test((await page.textContent('.figure-lg')).trim()), await page.textContent('.figure-lg'));
  await page.fill('#a-creditRate', '100'); await page.fill('#a-genPerKw', '100');
  ok('N9 generation above 8 is refused', !(await page.locator('#e-genPerKw').isHidden()) && (await page.locator('#results').getAttribute('data-state')) !== 'ok');
  ok('no console errors', !errs.length, errs.join('|'));
  await ctx.close();
  // N2: fresh loads, scroll at once
  let stuck = 0; const N = 44;
  for (let i = 0; i < N; i += 1) {
    const c = await b.newContext({ viewport: i % 2 ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: !!(i % 2), isMobile: !!(i % 2) });
    const p = await c.newPage();
    await p.goto(BASE, { waitUntil: i % 3 ? 'domcontentloaded' : 'load' });
    await p.evaluate(() => { const el = document.querySelector('#sun-stage'); scrollTo(0, el.getBoundingClientRect().top + scrollY - 200); });
    if (i % 4 === 0) await p.evaluate(() => { scrollBy(0, -3000); scrollBy(0, 3000); const el = document.querySelector('#sun-stage'); scrollTo(0, el.getBoundingClientRect().top + scrollY - 200); });
    await p.waitForTimeout(2600);
    const s = await p.evaluate(() => ({ t: document.querySelector('[data-out="sunTime"]').textContent, d3: document.querySelector('#sun-stage').classList.contains('is-3d') }));
    if (s.t === '12:30' || !s.d3) { stuck += 1; console.log('  stuck on load', i, JSON.stringify(s)); }
    await c.close();
  }
  ok(`N2 sun section started on ${N} of ${N} fresh loads`, stuck === 0, `${stuck} stuck`);
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'all passed');
})();
