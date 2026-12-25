// Round 2: exercise the navigation kit's menu, search, drawer and hold shortcuts, and the parts used.
const { chromium } = require('playwright');
const URL = process.env.HR_URL || 'http://127.0.0.1:5743/sites/hundred-ridges/';
const OUT = '/tmp/claude-0/s/853183720250/scratchpad/hundred-ridges/r2';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  const step = async (name, fn) => { try { console.log(name + ':', await fn()); } catch (e) { console.log(name + ': FAILED', e.message.split('\n')[0]); } };
  await step('action menu', async () => { await page.click('.sn-action'); await page.waitForTimeout(400); const items = await page.locator('.sn-menu [role="menuitem"], .sn-menu button, .sn-menu a').allTextContents(); await page.screenshot({ path: OUT + '/k-menu.png' }); await page.keyboard.press('Escape'); return items.map((s) => s.trim()).filter(Boolean).join(' | '); });
  await step('search', async () => { await page.click('.sn-search'); await page.keyboard.type('chika'); await page.waitForTimeout(400); await page.screenshot({ path: OUT + '/k-search.png' }); const hits = await page.locator('.sn-menu [role="option"], .sn-menu li, .sn-results li').allTextContents(); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); return hits.map((s) => s.trim().replace(/\s+/g, ' ')).slice(0, 4).join(' | ') || 'no result nodes found by my selectors (see screenshot)'; });
  await step('drawer', async () => { await page.click('.sn-burger'); await page.waitForTimeout(500); await page.screenshot({ path: OUT + '/k-drawer.png' }); const t = await page.locator('.sn-drawer').innerText(); await page.keyboard.press('Escape'); await page.waitForTimeout(400); return t.replace(/\s+/g, ' ').slice(0, 160); });
  await step('hold shortcuts', async () => { const a = page.locator('[data-studio-nav] a[href="#walk"]'); const b = await a.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); await page.waitForTimeout(300); await page.screenshot({ path: OUT + '/k-hold.png' }); const t = await page.locator('.sn-menu').allInnerTexts(); await page.keyboard.press('Escape'); return t.join(' ').replace(/\s+/g, ' ').slice(0, 160) || 'no menu found'; });
  await step('tooltip', async () => { await page.evaluate(() => document.querySelector('#how .term').scrollIntoView({ block: 'center', behavior: 'instant' })); await page.focus('#how .term'); await page.waitForTimeout(400); await page.screenshot({ path: OUT + '/k-tip.png' }); return (await page.locator('.pk-tip').allInnerTexts()).join(' ').slice(0, 90) || 'no .pk-tip found'; });
  await step('accordion', async () => { await page.click('.asks summary >> nth=0'); await page.waitForTimeout(400); return await page.evaluate(() => document.querySelector('.asks details').open); });
  await step('toast undo', async () => { await page.fill('#r-name', 'Undo me'); await page.click('#r-clear'); await page.waitForTimeout(300); const t = await page.locator('.pk-toast').allInnerTexts(); await page.screenshot({ path: OUT + '/k-toast.png' }); await page.locator('.pk-toast button').first().click(); await page.waitForTimeout(200); return t.join(' ').replace(/\s+/g, ' ') + ' -> name after undo: ' + await page.inputValue('#r-name'); });
  console.log('errors:', errs.length ? errs.join(' / ') : 'none');
  await browser.close();
})();
