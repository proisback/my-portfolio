// Round 3: text at 200 percent (root font doubled). Sideways scroll, what causes it, and the wordmark against the bar.
const { chromium } = require('playwright');
const URL = process.env.HR_URL || 'http://127.0.0.1:5743/sites/hundred-ridges/';
const OUT = '/tmp/claude-0/s/853183720250/scratchpad/hundred-ridges/r2';
(async () => {
  const browser = await chromium.launch();
  for (const w of [320, 390, 768, 1024, 1280, 1440]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: 844 }, isMobile: w < 500, hasTouch: w < 500 })).newPage();
    await page.addInitScript(() => { const s = document.createElement('style'); s.textContent = 'html{font-size:200% !important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s)); });
    await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const iw = document.documentElement.clientWidth, out = [];
      document.querySelectorAll('[data-nav-page] *').forEach((e) => { const b = e.getBoundingClientRect(); if (b.right > iw + 1 && b.width > 0 && !e.closest('dialog, .vh, .hp, svg, [hidden]') && getComputedStyle(e).position !== 'fixed') out.push(`${e.parentElement.className.slice(0, 22)}>${e.tagName}.${String(e.className).slice(0, 22)} r=${Math.round(b.right)} w=${Math.round(b.width)}`); });
      const mark = document.querySelector('.mast__mark').getBoundingClientRect();
      const hits = [...document.querySelectorAll('[data-studio-nav] > ul a, .sn-burger, .sn-search, .sn-action, .sn-title')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.left < mark.right && b.right > mark.left && b.top < mark.bottom && b.bottom > mark.top && getComputedStyle(e).opacity !== '0' && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => e.className || e.textContent.trim());
      const items = [...document.querySelectorAll('[data-studio-nav] > ul a, .sn-burger, .sn-search, .sn-action')].map((e) => e.getBoundingClientRect()).filter((b) => b.width).sort((a, b) => a.left - b.left);
      let navOver = 0; for (let i = 1; i < items.length; i++) if (items[i].top < items[i - 1].bottom && items[i].bottom > items[i - 1].top) navOver = Math.max(navOver, Math.round(items[i - 1].right - items[i].left));
      return { over: document.documentElement.scrollWidth - innerWidth, first: [...new Set(out)].slice(0, 6), markOver: hits, navOver };
    });
    console.log(w, JSON.stringify(r));
    await page.screenshot({ path: `${OUT}/big-${w}.png` });
  }
  await browser.close();
})();
