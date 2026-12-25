// Screenshot tour of the build at one width. Run: node tools/tour.mjs <width> <height> [prefix] [reduce|nogl]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [w = '1440', h = '900', prefix = 'r2', flag = ''] = process.argv.slice(2);
const out = process.env.OUT || '/home/user/my-portfolio/deliverables/screens/vajra';
const phone = +w < 700;
const args = flag === 'nogl' ? ['--disable-gpu', '--disable-webgl', '--disable-3d-apis'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, reducedMotion: flag === 'reduce' ? 'reduce' : 'no-preference' });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await page.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} });
await page.goto('http://127.0.0.1:5917/sites/vajra/', { waitUntil: 'load' });
await page.waitForTimeout(1800);
const shot = async (name, full = false) => { await page.screenshot({ path: `${out}/${prefix}-${w}-${name}.png`, fullPage: full }); };
const wait = (ms) => page.waitForTimeout(ms);
const only = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (k) => !only.length || only.includes(k);
if (want('top')) await shot('01-top');
if (want('stages')) for (let i = 0; i < 4; i++) {
  await page.evaluate((i) => { const s = document.querySelectorAll('.step')[i]; const r = s.getBoundingClientRect(); const split = matchMedia('(min-width: 960px)').matches; scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight * (split ? 0.56 : 0.74) + r.height * 0.2, behavior: 'instant' }); }, i);
  await wait(700); await shot(`02-stage${i + 1}`);
}
if (want('ledger')) { await page.evaluate(() => document.querySelector('#ledger').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(600); await shot('03-ledger'); }
if (want('cap')) { await page.evaluate(() => document.querySelector('#capability').scrollIntoView({ block: 'start', behavior: 'instant' })); await wait(600); await shot('04-capability');
  await page.evaluate(() => document.querySelector('#captabs').scrollIntoView({ block: 'start', behavior: 'instant' })); await wait(400); await shot('04b-tables'); }
if (want('cfg')) {
  await page.evaluate(() => document.querySelector('#cfg').scrollIntoView({ block: 'start', behavior: 'instant' })); await wait(900); await shot('05-configure');
  await page.evaluate((b) => document.querySelector('#res').scrollIntoView({ block: b, behavior: 'instant' }), phone ? 'start' : 'center'); await wait(500); await shot('06-results');
  await page.evaluate(() => document.querySelector('.num[data-field="bore"]').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.fill('#i-bore', '142'); await page.fill('#i-pipe', '152'); await wait(500); await shot('07-error');
  if (phone) { await page.evaluate(() => document.querySelector('#msgs').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(300); await shot('07b-error-msg'); }
  await page.click('[data-preset="wn220"]'); await wait(700);
}
if (want('list')) {
  for (const k of ['wn220', 'so340', 'wn530']) { await page.click(`[data-preset="${k}"]`); await wait(800); await page.locator('#addBtn').click(); }
  await page.locator('#listBtn').click(); await wait(600); await shot('08-sheet');
  await page.locator('#listSheet .pk-more').first().click(); await wait(400); await shot('08b-sheet-menu');
  await page.keyboard.press('Escape'); await wait(300); await page.keyboard.press('Escape'); await wait(400);
  await page.evaluate(() => document.querySelector('#quote').scrollIntoView({ block: 'start', behavior: 'instant' })); await wait(500); await shot('09-quote');
  await page.locator('#qBody tr').nth(1).locator('[data-act="rm"]').click(); await wait(400); await shot('09b-undo-toast');
  await page.locator('.pk-toast button').click(); await wait(300);
  await page.locator('#clearBtn').click(); await wait(400); await shot('09c-clear-confirm'); await page.keyboard.press('Escape'); await wait(300);
}
if (want('nav')) {
  await page.evaluate(() => document.querySelector('#capability').scrollIntoView({ block: 'start', behavior: 'instant' })); await wait(500);
  await page.locator('.sn-action').click(); await wait(400); await shot('10-action-menu'); await page.keyboard.press('Escape'); await wait(300);
  if (await page.locator('.sn-burger').isVisible()) { await page.locator('.sn-burger').click(); await wait(500); await shot('11-drawer'); await page.keyboard.press('Escape'); await wait(400); }
  const tool = page.locator('.sn-li-search .sn-tool, .sn-tool').first();
  if (phone) await tool.click(); else await page.locator('.sn-field input').click();
  await page.keyboard.type('316'); await wait(500); await shot('12-search'); await page.keyboard.press('Escape'); await wait(300);
}
if (want('form')) {
  await page.evaluate(() => document.querySelector('#request').scrollIntoView({ block: 'start', behavior: 'instant' })); await wait(500);
  await page.locator('#sendBtn').click(); await wait(400);
  await page.evaluate(() => document.querySelector('#rfq').scrollIntoView({ block: 'start', behavior: 'instant' })); await wait(300); await shot('13-form-errors');
  await page.fill('#r-company', 'Gulf Flow Controls LLC'); await page.fill('#r-name', 'Sara Haddad'); await page.fill('#r-email', 'sara@gulfflow.example');
  await page.selectOption('#r-inco', 'FOB'); await page.fill('#r-country', 'United Arab Emirates'); await page.fill('#r-port', 'Jebel Ali'); await page.fill('#r-notes', 'Inspection by our agency before packing.');
  await wait(1200); await page.locator('#sendBtn').click(); await wait(250); await shot('14-sending'); await wait(1500);
  await page.evaluate(() => document.querySelector('#done').scrollIntoView({ block: 'start', behavior: 'instant' })); await wait(400); await shot('15-success');
}
if (want('full')) { await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await wait(400); await shot('16-full', true); }
console.log(`tour ${w}x${h} ${flag}: overflow ${await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)}, errors ${errs.length ? errs.join(' | ') : 'none'}`);
await browser.close();
