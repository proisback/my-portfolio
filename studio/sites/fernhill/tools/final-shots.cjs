// The two stills asked for with the walkthrough: the top of the page at 1440 wide and on a phone.
const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/fernhill/';
(async () => {
  const b = await chromium.launch();
  for (const [name, w, h, dsf] of [['final-desktop', 1440, 900, 1], ['final-phone', 390, 844, 2]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, isMobile: w < 700, hasTouch: w < 700 });
    const p = await ctx.newPage(); const reqs = [];
    p.on('request', (r) => reqs.push(r.url().split('/').pop()));
    await p.goto(process.env.URL, { waitUntil: 'networkidle' }); await p.waitForSelector('html[data-planner="ready"]'); await p.waitForTimeout(1500);
    await p.screenshot({ path: OUT + name + '.png' });
    console.log(name, reqs.length, 'requests', reqs.filter((r) => /woff2/.test(r)).join(' '));
    await ctx.close();
  }
  // widths asked for by the audit: 375, 768, 1440
  for (const w of [375, 768]) { const ctx = await b.newContext({ viewport: { width: w, height: w === 375 ? 667 : 1024 } }); const p = await ctx.newPage(); await p.goto(process.env.URL, { waitUntil: 'networkidle' }); await p.waitForSelector('html[data-planner="ready"]'); await p.waitForTimeout(1200); await p.screenshot({ path: `${OUT}width-${w}-top.png` });
    await p.evaluate(() => { const q = document.querySelector('.passage[data-state="2"]'); scrollTo({ top: q.getBoundingClientRect().top + scrollY - innerHeight * 0.62, behavior: 'instant' }); }); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}width-${w}-essay.png` });
    await p.evaluate(() => document.querySelector('#planner .planner').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}width-${w}-planner.png` }); await ctx.close(); }
  await b.close();
})();
