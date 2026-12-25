// usage: node look.js <prefix> <w> <h> [names]  -> quick look screenshots into tools/out/
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.env.OUT || __dirname + '/out/';
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE || 'http://127.0.0.1:5687/sites/tapas-solar/';
(async () => {
  const [prefix, w, h, only] = process.argv.slice(2);
  const want = only ? only.split(',') : null;
  const phone = +w < 700;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|ReadPixels/.test(m.text())) errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  page.on('requestfailed', (r) => errs.push('FAILED ' + r.url()));
  const snap = async (name, opts = {}) => { if (want && !want.includes(name)) return; await page.screenshot({ path: `${OUT}${prefix}-${name}-${w}.png`, ...opts }); };
  const to = async (sel, off = 70) => { await page.evaluate(([s, o]) => { const el = document.querySelector(s); scrollTo({ top: el.getBoundingClientRect().top + scrollY - o, behavior: 'instant' }); }, [sel, off]); await page.waitForTimeout(500); };
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await snap('01-top');
  await to('#sun-stage', phone ? 60 : 150);
  await page.waitForTimeout(2500);
  await snap('02-sun');
  await page.evaluate(() => { const m = document.querySelector('#sun-month'); m.value = '11'; m.dispatchEvent(new Event('input', { bubbles: true })); const t = document.querySelector('#sun-time'); t.value = '9'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(700);
  await snap('03-sun-dec9');
  await page.evaluate(() => { const t = document.querySelector('#sun-time'); t.value = '12.5'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(700);
  await snap('03-sun-dec12');
  await page.evaluate(() => { const m = document.querySelector('#sun-month'); m.value = '5'; m.dispatchEvent(new Event('input', { bubbles: true })); const t = document.querySelector('#sun-time'); t.value = '8'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(700);
  await snap('03-sun-jun8');
  if (phone) { await to('.sun-panel', 60); await snap('03b-sun-controls'); }
  await to('.sun-notes', 80); await snap('03c-season');
  await to('#estimate', 70); await snap('04-tool');
  if (phone) { await page.locator('#assumptions summary').tap(); await page.waitForTimeout(700); await snap('05-assume-sheet'); await page.locator('#assume-sheet .pk-x').tap(); await page.waitForTimeout(400); }
  else { await page.locator('#assumptions summary').click(); await to('#assumptions', 70); await snap('05-assumptions'); }
  await to('#chart', 80); await snap('06-chart');
  await to('#results', 70); await snap('06b-results');
  await to('#process', 70); await snap('08-process');
  await to('#survey', 70); await snap('09-survey');
  await to('.f-visit', 200); await snap('09b-survey-lower');
  console.log(prefix, w, errs.length ? errs : 'no console errors');
  await browser.close();
})();
