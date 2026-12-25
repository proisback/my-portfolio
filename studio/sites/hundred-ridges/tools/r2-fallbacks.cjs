// Round-2 fallbacks: reduced motion, WebGL off, no JavaScript, landscape phone, own-origin requests only.
const { chromium } = require('playwright');
const URL = process.env.HR_URL || 'http://127.0.0.1:5743/sites/hundred-ridges/';
const OUT = process.env.HR_OUT || '/tmp/claude-0/s/853183720250/scratchpad/hundred-ridges/r2';
async function visit(browser, name, opts, w = 1280, h = 800) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts });
  const page = await ctx.newPage();
  const errs = [], reqs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('request', (r) => reqs.push(r.url()));
  await page.goto(URL, { waitUntil: 'networkidle' });
  if (opts.javaScriptEnabled !== false) {
    await page.evaluate(() => { const t = document.querySelector('.walk__track') || document.querySelector('#walk'); scrollTo({ top: t.getBoundingClientRect().top + scrollY + 300, behavior: 'instant' }); });
    await page.mouse.move(400, 400); await page.mouse.wheel(0, 200);
    await page.waitForTimeout(2500);
  }
  await page.screenshot({ path: `${OUT}/fb-${name}.png` });
  const info = opts.javaScriptEnabled === false
    ? await page.locator('h1').count() + ' h1, ' + await page.locator('.trek').count() + ' treks, ' + await page.locator('#request-form input, #request-form select, #request-form textarea').count() + ' form fields, map symbol drawn: ' + (await page.locator('.map').count() > 0)
    : await page.evaluate(() => `class "${document.documentElement.className}", banner "${(document.querySelector('#walk-banner').textContent || '').trim().slice(0, 80)}", sideways ${document.documentElement.scrollWidth > innerWidth}`);
  const ext = reqs.filter((u) => !u.startsWith('http://127.0.0.1:5743/') && !u.startsWith('data:') && !u.startsWith('blob:'));
  console.log(`${name}: ${info}; scene chunk requested ${reqs.some((u) => /scene-/.test(u))}; ${reqs.length} requests, ${ext.length} outside the site; errors ${errs.length}${errs.length ? ' ' + errs[0] : ''}`);
  await ctx.close();
}
(async () => {
  const gl = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await visit(gl, 'normal-desktop', {});
  await visit(gl, 'reduced-motion', { reducedMotion: 'reduce' });
  await visit(gl, 'no-js', { javaScriptEnabled: false });
  await visit(gl, 'landscape-phone', { hasTouch: true, isMobile: true }, 844, 390);
  await visit(gl, 'phone', { hasTouch: true, isMobile: true }, 390, 844);
  await gl.close();
  const nogl = await chromium.launch({ args: ['--disable-gpu', '--disable-3d-apis'] });
  await visit(nogl, 'no-webgl', {});
  await nogl.close();
})();
