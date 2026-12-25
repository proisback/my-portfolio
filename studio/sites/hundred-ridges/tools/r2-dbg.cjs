const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 320, height: 700 } })).newPage();
  await page.addInitScript(() => { const s = document.createElement('style'); s.textContent = 'html{font-size:200% !important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s)); });
  await page.goto('http://127.0.0.1:5743/sites/hundred-ridges/', { waitUntil: 'networkidle' });
  console.log(await page.evaluate(() => { const d = document.documentElement, out = [];
    const probe = (els, tag) => els.forEach((e) => { const old = e.style.display; e.style.display = 'none'; const sw = d.scrollWidth; e.style.display = old; if (sw <= d.clientWidth) out.push(tag + ' ' + e.tagName + '.' + String(e.className).slice(0, 30) + '#' + e.id); });
    probe([...document.querySelectorAll('main > *, [data-nav-page] > *, body > *')], 'top');
    probe([...document.querySelectorAll('#match *')].filter((e) => !e.ownerSVGElement && e.children.length < 3), 'leaf');
    return [d.scrollWidth, ...out.slice(0, 12)]; }));
  await browser.close();
})();
