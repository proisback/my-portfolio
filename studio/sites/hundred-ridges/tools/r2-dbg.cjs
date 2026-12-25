const { chromium } = require('playwright');
const URL = 'http://127.0.0.1:5743/sites/hundred-ridges/';
(async () => {
  const browser = await chromium.launch();
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const p2 = await c2.newPage();
  await p2.goto(URL, { waitUntil: 'networkidle' });
  await p2.focus('.hero a[href="#match"]'); await p2.keyboard.press('Enter'); await p2.waitForTimeout(400);
  await p2.evaluate(() => { addEventListener('popstate', () => console.log('popstate, active:', document.activeElement.tagName, document.activeElement.className)); document.addEventListener('focusout', (e) => console.log('focusout from', e.target.tagName, e.target.className, '->', e.relatedTarget && e.relatedTarget.tagName)); });
  p2.on('console', (m) => console.log('  page:', m.text()));
  for (let i = 0; i < 300; i++) { await p2.keyboard.press('Tab'); if (await p2.evaluate(() => document.activeElement.matches('#fits [data-open]'))) break; }
  await p2.keyboard.press('Enter'); await p2.waitForTimeout(500);
  await p2.keyboard.press('Escape');
  for (const ms of [50, 300, 900]) { await p2.waitForTimeout(ms); console.log('after escape', ms, await p2.evaluate(() => [document.querySelector('#drawer').open, document.activeElement.tagName + '.' + document.activeElement.className, location.href.split('/').pop(), history.length])); }
  await c2.close();
  // badge box and covered controls at 390
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p3 = await c3.newPage();
  await p3.goto(URL, { waitUntil: 'networkidle' });
  console.log(await p3.evaluate(async () => {
    const b = document.querySelector('studio-badge'); const br = b ? b.getBoundingClientRect() : null;
    const bad = [];
    const els = [...document.querySelectorAll('[data-nav-page] button, [data-nav-page] a[href], [data-nav-page] input, [data-nav-page] select, [data-nav-page] textarea, [data-nav-page] summary')].filter((e) => !e.closest('[hidden], .hp') && e.getClientRects().length);
    for (const e of els) {
      e.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise((r) => requestAnimationFrame(r));
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      for (const fx of [0.15, 0.5, 0.85]) {
        const t = document.elementFromPoint(r.left + r.width * fx, r.top + r.height / 2);
        if (t && t !== e && !e.contains(t) && !t.contains(e) && !(t.closest('label') && t.closest('label').contains(e)) && !(e.labels && [...e.labels].some((l) => l.contains(t)))) { bad.push(`${e.tagName}#${e.id}.${String(e.className).slice(0, 18)} [${Math.round(r.left)}-${Math.round(r.right)} y${Math.round(r.top)}] @${fx} under ${t.tagName.toLowerCase()}.${String(t.className).slice(0, 20)}`); break; }
      }
    }
    return { badge: br && [br.left, br.top, br.right, br.bottom].map(Math.round), n: els.length, bad };
  }));
  await browser.close();
})();
