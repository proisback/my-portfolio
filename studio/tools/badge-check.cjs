const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const out = '/home/user/my-portfolio/deliverables/screens/_lead';
  require('fs').mkdirSync(out, { recursive: true });
  for (const [name, w, h] of [['desktop', 1440, 900], ['phone', 390, 844]]) {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://127.0.0.1:5180/sites/aangan-27/'); await p.waitForTimeout(1500);
    const tab = p.locator('studio-badge').locator('button.tab');
    const box = await tab.boundingBox();
    await p.screenshot({ path: `${out}/badge-${name}-closed.png` });
    await tab.click(); await p.waitForTimeout(400);
    const open = await p.evaluate(() => document.querySelector('studio-badge').hasAttribute('open'));
    const note = await p.locator('studio-badge').locator('.note').boundingBox();
    await p.screenshot({ path: `${out}/badge-${name}-open.png` });
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    const closed = await p.evaluate(() => !document.querySelector('studio-badge').hasAttribute('open'));
    const href = await p.locator('studio-badge').locator('a').getAttribute('href');
    console.log(name, { tab: box, open, noteInView: note && note.x >= 0 && note.x + note.width <= w, closedByEsc: closed, href, errs: errs.length });
    await c.close();
  }
  await b.close();
})();
