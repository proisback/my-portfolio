// Screenshots for looking at the build. Run: node tools/look.mjs <name> <width> <height> [selector to scroll to | y offset] [flags: full, reduce, nogl, wait=ms, js="code"]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [name, w = '1440', h = '900', target = '', ...flags] = process.argv.slice(2);
const has = (f) => flags.includes(f);
const val = (k) => flags.find((f) => f.startsWith(k + '='))?.slice(k.length + 1);
const out = process.env.OUT || '/home/user/my-portfolio/deliverables/screens/vajra';
const args = has('nogl') ? ['--disable-gpu', '--disable-webgl', '--disable-3d-apis'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args });
const phone = Number(w) < 700;
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, reducedMotion: has('reduce') ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1:5917') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) errs.push('EXTERNAL ' + r.url()); });
if (!has('badge')) await page.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} });
await page.goto('http://127.0.0.1:5917/sites/vajra/', { waitUntil: 'load' });
await page.waitForTimeout(+(val('wait') || 1800));
if (target) {
  if (/^\d+$/.test(target)) await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +target);
  else await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start', behavior: 'instant' }), target);
  await page.waitForTimeout(900);
}
if (val('js')) { await page.evaluate(val('js')); await page.waitForTimeout(700); }
await page.screenshot({ path: `${out}/${name}.png`, fullPage: has('full') });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
console.log(name, 'overflow', overflow, 'errors', errs.length ? errs : 'none');
await browser.close();
