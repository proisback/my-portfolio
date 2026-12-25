const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const w of [768, 800, 834, 900, 960, 1024, 1100, 1180, 1280, 1366, 1440]) {
    const page = await (await b.newContext({ viewport: { width: w, height: 800 } })).newPage();
    await page.goto('http://127.0.0.1:5687/sites/tapas-solar/#estimate', { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const box = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; };
      const items = [...document.querySelectorAll('[data-studio-nav] > ul > li')].filter((e) => e.offsetParent).map(box);
      const burger = box(document.querySelector('.sn-burger')); const search = box(document.querySelector('.sn-search')); const action = box(document.querySelector('.sn-action'));
      const t = document.querySelector('.sn-title'); const title = t && getComputedStyle(t).display !== 'none' ? box(t.querySelector('span') || t) : null;
      const first = items[0][0]; const last = items[items.length - 1][1];
      return { burger, first, last, search, action, title, ok: first >= burger[1] - 1 && last <= search[0] + 1 && search[1] <= action[0] + 1 && (!title || title[1] <= first + 1) };
    });
    console.log(w, JSON.stringify(r));
    if (w === 768 || w === 1024) await page.screenshot({ path: `${__dirname}/out/nav-${w}.png`, clip: { x: 0, y: 0, width: w, height: 70 } });
    await page.close();
  }
  await b.close();
})();
