const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const [w, h, m] of [[1440, 900, false], [390, 844, true], [900, 700, false]]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://127.0.0.1:5743/sites/hundred-ridges/', { waitUntil: 'networkidle' });
    try {
      if (m) await page.tap('.sn-burger', { timeout: 5000 }); else await page.click('.sn-burger', { timeout: 5000 });
      await page.waitForTimeout(700);
      const text = (await page.locator('.sn-drawer').innerText()).replace(/\s+/g, ' ').slice(0, 120);
      await page.screenshot({ path: `/tmp/claude-0/s/853183720250/scratchpad/hundred-ridges/r2/k-drawer-${w}.png` });
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      const mark = await page.evaluate(() => { const a = document.querySelector('.mast__mark'), r = a.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return a === t || a.contains(t); });
      console.log(w, 'drawer:', text, '| mark still clickable:', mark, '| errors', errs.length);
    } catch (e) { console.log(w, 'FAILED', e.message.split('\n')[0]); }
  }
  await browser.close();
})();
