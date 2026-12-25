// Narrow screens and large text: the largest plan at 320 and 360, and a 390 phone with the
// browser's default text size doubled. Lists anything wider than the screen.
const { chromium } = require('playwright');
const URL = process.env.URL; const OUT = '/home/user/my-portfolio/deliverables/screens/fernhill/';
const wide = () => { const vw = document.documentElement.clientWidth; const out = []; document.querySelectorAll('main *, footer *').forEach((n) => { if (n.closest('svg, .trap')) return; const r = n.getBoundingClientRect(); if (r.width && r.right > vw + 1 && !n.closest('.fees__table')) out.push(n.tagName + '.' + String(n.className).slice(0, 28) + ' ' + Math.round(r.right)); }); return { sw: document.documentElement.scrollWidth, vw, out: out.slice(0, 6) }; };
(async () => {
  let fail = 0;
  const b = await chromium.launch();
  for (const w of [320, 360, 1440]) {
    const ctx = await b.newContext(w > 1000 ? { viewport: { width: w, height: 900 } } : { viewport: { width: w, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await p.goto(URL, { waitUntil: 'networkidle' }); await p.waitForSelector('html[data-planner="ready"]');
    await p.evaluate(() => document.querySelectorAll('#planner-form details').forEach((d) => { d.open = true; }));
    for (const [id, v] of [['f-amount', '2000'], ['f-years', '40'], ['f-ret', '18'], ['f-band', '5'], ['f-infl', '15'], ['f-step', '20']]) await p.fill('#' + id, v);
    const struck = await p.evaluate(() => { const g = document.querySelector('#planner-plot .c-goal'); if (!g) return -1; const gy = g.getBoundingClientRect().top; return [...document.querySelectorAll('#planner-plot .c-axis-text')].filter((t) => { const r = t.getBoundingClientRect(); return gy > r.top - 2 && gy < r.bottom + 2; }).length; });
    if (struck !== 0) fail += 1;
    console.log(struck === 0 ? '  ok:' : '  FAIL:', `${w} wide: largest plan, no axis label is struck through by the goal line (${struck})`);
    const big = await p.evaluate(wide); const tbl = await p.evaluate(() => { const t = document.getElementById('fees-table'); const wrap = t.parentElement; return { table: Math.round(t.getBoundingClientRect().width), box: wrap.clientWidth, scrolls: wrap.scrollWidth > wrap.clientWidth + 1 }; });
    await p.fill('#f-amount', '300'); await p.fill('#f-years', '30'); await p.fill('#f-ret', '10'); await p.fill('#f-band', '2'); await p.fill('#f-infl', '6'); await p.fill('#f-step', '5');
    const thirty = await p.evaluate(wide); const t30 = await p.evaluate(() => { const t = document.getElementById('fees-table'); return { table: Math.round(t.getBoundingClientRect().width), box: t.parentElement.clientWidth }; });
    const ok = big.sw <= big.vw && big.out.length === 0 && thirty.sw <= thirty.vw && t30.table <= t30.box + 1;
    if (!ok) fail += 1;
    console.log(ok ? '  ok:' : '  FAIL:', `${w} wide: largest plan page ${big.sw}/${big.vw}, table ${tbl.table} in ${tbl.box}${tbl.scrolls ? ' (scrolls in its own box)' : ''}; 30-year plan page ${thirty.sw}/${thirty.vw}, table ${t30.table} in ${t30.box}`, JSON.stringify(big.out));
    if (w === 320) { await p.fill('#f-amount', '2000'); await p.fill('#f-years', '40'); await p.fill('#f-infl', '15'); await p.evaluate(() => document.querySelector('.fees__table').scrollIntoView({ block: 'start', behavior: 'instant' })); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'narrow-320-largest-plan-table.png' }); }
    await ctx.close();
  }
  await b.close();
  const big = await chromium.launch({ args: ['--blink-settings=defaultFontSize=32'] });
  const p = await big.newPage({ viewport: { width: 390, height: 844 } }); await p.goto(URL, { waitUntil: 'networkidle' }); await p.waitForSelector('html[data-planner="ready"]');
  const r = await p.evaluate(wide);
  const ok = r.sw <= r.vw + 1 && r.out.length === 0; if (!ok) fail += 1;
  console.log(ok ? '  ok:' : '  FAIL:', `390 wide with the browser's default text size doubled: page ${r.sw}/${r.vw}`, JSON.stringify(r.out));
  await p.evaluate(() => document.querySelector('#planner .planner').scrollIntoView({ behavior: 'instant' })); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'narrow-390-text-doubled-planner.png' });
  await big.close();
  console.log(`\nnarrow checks: ${fail} failed, exit code ${fail ? 1 : 0}`); process.exitCode = fail ? 1 : 0;
})();
