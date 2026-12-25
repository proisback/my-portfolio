// Renders the page once in a real browser at its starting values and writes
// what it drew back into index.html, so the page shows the right chart, table
// and figures before JavaScript runs, or without it:
//   - both chart SVGs, between their <!--marker--> comments
//   - the fee table body
//   - every [data-out] text that the planner fills
// Run against a served build:  URL=http://127.0.0.1:PORT/sites/fernhill/ node sites/fernhill/tools/inject-static-charts.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const FILE = '/home/user/my-portfolio/studio/sites/fernhill/index.html';
const SKIP = new Set(['costline', 'sent-title', 'sent-lede', 'r-name', 'r-email', 'r-prof', 'r-times', 'r-plan', 'alert-title', 'alert-body', 'fees-stale-text']);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(process.env.URL || 'http://127.0.0.1:5180/sites/fernhill/', { waitUntil: 'networkidle' });
  await page.waitForSelector('html[data-planner="ready"]');
  await page.evaluate(() => { const p = document.querySelector('.passage[data-state="5"]'); scrollTo({ top: p.getBoundingClientRect().top + scrollY - innerHeight * 0.3, behavior: 'instant' }); });
  await page.waitForTimeout(700);
  const grab = (sel) => page.evaluate((sel) => {
    const svg = document.querySelector(sel).cloneNode(true);
    svg.querySelectorAll('[style]').forEach((n) => { if (n.style.opacity === '0') n.remove(); });
    svg.querySelectorAll('.c-tick:not(.is-on)').forEach((n) => { if (n.closest('#essay-plot, svg') && !n.classList.contains('is-on') && n.closest('svg').querySelector('.c-tick.is-on')) n.remove(); });
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    return svg.outerHTML;
  }, sel);
  const state = await page.evaluate(() => document.getElementById('essay-chart').dataset.state);
  if (state !== '5') throw new Error('not in state 5: ' + state);
  const essay = await grab('#essay-plot svg');
  const planner = await grab('#planner-plot svg');
  const feesBody = await page.evaluate(() => document.getElementById('fees-body').innerHTML);
  const outs = await page.evaluate(() => {
    const map = {};
    document.querySelectorAll('[data-out]').forEach((n) => { if (!(n.dataset.out in map) && !n.children.length) map[n.dataset.out] = n.textContent; });
    return map;
  });
  await browser.close();
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let html = fs.readFileSync(FILE, 'utf8');
  html = html.replace(/<!--essay-svg-->[\s\S]*?<!--\/essay-svg-->/, () => `<!--essay-svg-->${essay}<!--/essay-svg-->`);
  html = html.replace(/<!--planner-svg-->[\s\S]*?<!--\/planner-svg-->/, () => `<!--planner-svg-->${planner}<!--/planner-svg-->`);
  html = html.replace(/(<tbody id="fees-body">)[\s\S]*?(<\/tbody>)/, (m, a, b) => `${a}\n              ${feesBody.replace(/<\/tr>/g, '</tr>\n              ').trim()}\n            ${b}`);
  let changed = 0;
  for (const [name, text] of Object.entries(outs)) {
    if (SKIP.has(name)) continue;
    const re = new RegExp(`(data-out="${name}"[^>]*>)([^<]*)(<)`, 'g');
    html = html.replace(re, (m, a, old, c) => { if (old !== esc(text)) changed += 1; return a + esc(text) + c; });
  }
  fs.writeFileSync(FILE, html);
  console.log('injected', essay.length, planner.length, 'fee rows', (feesBody.match(/<tr/g) || []).length, 'texts changed', changed);
})();
