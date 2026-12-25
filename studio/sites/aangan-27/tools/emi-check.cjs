// usage: node emi-check.cjs [baseURL]  -> the loan estimate in the page: default, floor of the slider, an old saved draft
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:5733/sites/aangan-27/';
(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const [name, draft] of [['fresh', null], ['oldDraft20', { v: 2, emi: { down: '20', rate: '8.6', years: '20' } }]]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    if (draft) await ctx.addInitScript((d) => { try { localStorage.setItem('aangan27.draft', JSON.stringify(d)); } catch {} }, draft);
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
    page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
    await page.goto(URL + '?nogl', { waitUntil: 'networkidle' });
    await page.locator('.home-row__btn[data-home="17-C"]').click();
    await page.waitForTimeout(500);
    const read = () => page.evaluate(() => ({
      min: document.getElementById('emi-down').min, value: document.getElementById('emi-down').value,
      exactMin: document.querySelector('#emi-down-wrap input[type="number"]')?.min, exact: document.querySelector('#emi-down-wrap input[type="number"]')?.value,
      out: document.getElementById('emi-down-out').textContent, loan: document.getElementById('emi-loan').textContent,
      monthly: document.getElementById('emi-monthly').textContent, interest: document.getElementById('emi-interest').textContent,
    }));
    out[name] = await read();
    if (!draft) {
      // try to go below the floor by typing in the paired number field
      const num = page.locator('#emi-down-wrap input[type="number"]');
      if (await num.count()) { await num.fill('10'); await num.blur(); await page.waitForTimeout(200); out.typed10 = await read(); await num.fill('40'); await num.blur(); await page.waitForTimeout(200); out.typed40 = await read(); }
    }
    out[name + 'Errors'] = errors;
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
