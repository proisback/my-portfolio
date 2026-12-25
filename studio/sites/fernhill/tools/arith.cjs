// Arithmetic check. Recomputes the page's figures with plain month-by-month
// loops that share no code with src/model.js, then reads what the page
// actually prints and compares the two.
//   URL=http://127.0.0.1:PORT/sites/fernhill/ node sites/fernhill/tools/arith.cjs
const { chromium } = require('playwright');
const URL = process.env.URL;
let passed = 0;
const ok = (c, m) => { if (c) { passed += 1; console.log('  ok:', m); } else { console.log('  FAIL:', m); process.exitCode = 1; } };

// ---- independent maths: one loop, one month at a time ----
function simulate({ monthly, years, ret, stepUp = 0, delay = 0 }) {
  const i = Math.pow(1 + ret, 1 / 12) - 1;
  let bal = 0;
  for (let m = 0; m < years * 12; m += 1) {
    const y = Math.floor(m / 12);
    bal *= 1 + i; // a month of growth
    if (y >= delay) bal += monthly * Math.pow(1 + stepUp, y - delay); // then this month's deposit
  }
  return bal;
}
// What a flat fee, paid on the first day of each year, would have grown to by the end.
function flatTaken({ fee, rise, years, ret }) {
  const i = Math.pow(1 + ret, 1 / 12) - 1;
  let pot = 0;
  for (let m = 0; m < years * 12; m += 1) {
    if (m % 12 === 0) pot += fee * Math.pow(1 + rise, m / 12);
    pot *= 1 + i;
  }
  return pot;
}
function flatPaid({ fee, rise, years }) { let s = 0; for (let y = 0; y < years; y += 1) s += fee * Math.pow(1 + rise, y); return s; }
// Deposits in today's rupees, month by month.
function depositsToday({ monthly, years, infl, stepUp = 0, delay = 0 }) {
  let s = 0;
  for (let m = 0; m < years * 12; m += 1) {
    const y = Math.floor(m / 12);
    if (y >= delay) s += monthly * Math.pow(1 + stepUp, y - delay) / Math.pow(1 + infl, (m + 1) / 12);
  }
  return s;
}
function monthlyFor(target, plan) { return target / simulate({ ...plan, monthly: 1 }); }

// ---- reading the page: "₹1.61 crore", "₹81 lakh", "₹69,000", "₹2.5 cr", "₹46 L" ----
function parse(text) {
  const m = text.replace(/\u2212/g, '-').match(/₹\s*([\d,]+(?:\.\d+)?)\s*(crore|cr|lakh|L)?/);
  if (!m) return null;
  const num = m[1].replace(/,/g, '');
  const unit = m[2] === 'crore' || m[2] === 'cr' ? 1e7 : m[2] === 'lakh' || m[2] === 'L' ? 1e5 : 1;
  const dp = (num.split('.')[1] || '').length;
  return { value: Number(num) * unit, half: 0.5 * Math.pow(10, -dp) * unit * 1.0001 + 0.51 };
}
function near(text, expected, label) {
  const p = parse(text);
  ok(p && Math.abs(p.value - expected) <= p.half, `${label}: page says "${text.trim()}", independent value ${Math.round(expected).toLocaleString('en-IN')}`);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('html[data-planner="ready"]');
  const out = (n) => page.textContent(`[data-out="${n}"]`);
  const f30 = Math.pow(1.06, 30);

  console.log('== case 1: the essay, six states');
  const base = simulate({ monthly: 25000, years: 30, ret: 0.10 });
  const late = simulate({ monthly: 25000, years: 30, ret: 0.10, delay: 5 });
  const cost = simulate({ monthly: 25000, years: 30, ret: 0.09 });
  const step = simulate({ monthly: 25000, years: 30, ret: 0.10, stepUp: 0.08 });
  const drift = simulate({ monthly: 25000, years: 30, ret: 0.09, delay: 5 });
  const expect = [
    { ann: base, a: base },
    { ann: base - late, a: base, b: late },
    { ann: base - cost, a: base, b: cost },
    { ann: base / f30, a: base / f30 },
    { ann: step / f30 - base / f30, a: step / f30, b: base / f30 },
    { ann: step / f30 - drift / f30, a: step / f30, b: drift / f30 },
  ];
  for (let s = 0; s < 6; s += 1) {
    await page.evaluate((s) => { const p = document.querySelector(`.passage[data-state="${s}"]`); scrollTo({ top: p.getBoundingClientRect().top + scrollY - innerHeight * 0.3, behavior: 'instant' }); }, s);
    await page.waitForFunction((s) => document.getElementById('essay-chart').dataset.state === String(s), s);
    await page.waitForTimeout(150);
    near(await page.textContent('#essay-plot .c-ann-value'), expect[s].ann, `state ${s + 1} note`);
    near(await page.textContent('#essay-plot .c-end-a'), expect[s].a, `state ${s + 1} main line end`);
    if (expect[s].b) near(await page.textContent('#essay-plot .c-end-b'), expect[s].b, `state ${s + 1} comparison line end`);
  }
  const prose = await page.textContent('.essay__body');
  const d1 = depositsToday({ monthly: 25000, years: 30, infl: 0.06, stepUp: 0.08 });
  const d2 = depositsToday({ monthly: 25000, years: 30, infl: 0.06, delay: 5 });
  ok(prose.includes('₹1.16 crore against ₹29.4 lakh') && Math.abs(d1 - 1.16e7) < 5e4 && Math.abs(d2 - 29.4e5) < 5e3, `deposits in today's rupees: ${(d1 / 1e7).toFixed(3)} crore and ${(d2 / 1e5).toFixed(2)} lakh`);
  ok(prose.includes('about ₹86 lakh of the ₹1.56 crore gap') && Math.round((d1 - d2) / 1e5) === 86, `extra deposits are ${((d1 - d2) / 1e5).toFixed(1)} lakh of the gap`);
  const gap = (step - drift) / f30;
  ok(prose.includes('The other ₹70 lakh or so') && Math.abs(gap - (d1 - d2) - 70e5) < 1.5e5, `the rest of the gap is ${((gap - (d1 - d2)) / 1e5).toFixed(1)} lakh`);
  const feeStep = flatTaken({ fee: 45000, rise: 0.06, years: 30, ret: 0.10 }) / f30;
  const pctStep = (step - simulate({ monthly: 25000, years: 30, ret: 0.09, stepUp: 0.08 })) / f30;
  ok(prose.includes('takes about ₹25 lakh of today’s rupees') && Math.round(feeStep / 1e5) === 25, `our fee takes ${(feeStep / 1e5).toFixed(1)} lakh from the green line, today's rupees`);
  ok(prose.includes('a 1% cost would take about ₹27 lakh') && Math.round(pctStep / 1e5) === 27, `a 1% cost would take ${(pctStep / 1e5).toFixed(1)} lakh`);
  // Round 3: the level point quoted in passage 6 is filled by the page from its own fee function.
  const essayLevel = 25000 * feeStep / pctStep;
  const levelShown = (await page.textContent('.essay__body [data-out="essay-level"]')).trim();
  ok(levelShown === `₹${(Math.round(essayLevel / 1000) * 1000).toLocaleString('en-IN')}` && prose.includes(`Below about ${levelShown} a month on this path`) && !prose.includes('investing less than this'),
    `passage 6 quotes the level point from the page's own function: ${levelShown} (independent: ${Math.round(essayLevel).toLocaleString('en-IN')})`);

  console.log('== cases 2 to 4: planner and fee table for each goal');
  const goals = [['retirement', 300, 25, 0.06], ['education', 40, 14, 0.09], ['home', 150, 8, 0.06]];
  for (const [goal, lakh, years, infl] of goals) {
    await page.check(`input[name="goal"][value="${goal}"]`, { force: true });
    const target = lakh * 1e5 * Math.pow(1 + infl, years);
    const plan = { years, ret: 0.10, stepUp: 0.05 };
    const exact = monthlyFor(target, plan);
    const shown = Math.ceil(exact / 100) * 100;
    near(await page.textContent('.output [data-out="future"]'), target, `${goal}: future cost`);
    ok(parse(await page.textContent('.output [data-out="monthly"]')).value === shown, `${goal}: monthly is ${shown.toLocaleString('en-IN')} (exact ${exact.toFixed(0)}, rounded up to the next 100)`);
    const range = await out('range');
    const lo = simulate({ ...plan, monthly: exact, ret: 0.08 });
    const hi = simulate({ ...plan, monthly: exact, ret: 0.12 });
    const figs = range.match(/₹[\d.,]+ (?:crore|lakh)/g);
    near(figs[0], lo, `${goal}: range low end`);
    near(figs[1], hi, `${goal}: range high end`);
    ok(range.includes(`about ${Math.round((lo / target) * 100)}% of the goal`), `${goal}: low end is ${((lo / target) * 100).toFixed(1)}% of the goal`);
    // fee table: run on the monthly figure the page shows
    const clean = simulate({ ...plan, monthly: shown });
    const reduced = simulate({ ...plan, monthly: shown, ret: 0.09 });
    const fT = flatTaken({ fee: 45000, rise: 0.06, years, ret: 0.10 });
    near(await out('pct-taken'), clean - reduced, `${goal}: a 1% cost takes from the ending amount`);
    near(await out('flat-taken'), fT, `${goal}: the flat fee takes from the ending amount`);
    near(await out('flat-total'), flatPaid({ fee: 45000, rise: 0.06, years }), `${goal}: flat fee paid`);
    const verdict = await out('fees-verdict');
    const flatWins = clean - reduced > fT;
    ok(flatWins ? verdict.includes('better off') : verdict.includes('dearer way'), `${goal}: verdict says the ${flatWins ? 'flat fee' : 'percentage'} is the cheaper (difference ${(Math.abs(clean - reduced - fT) / 1e5).toFixed(1)} lakh)`);
    const level = shown * fT / (clean - reduced);
    ok(verdict.includes(`₹${(Math.round(level / 100) * 100).toLocaleString('en-IN')} a month`), `${goal}: break-even is ${Math.round(level).toLocaleString('en-IN')} a month`);
  }

  console.log('== case 5: the essay saver in the fee table (the critic\'s case)');
  // 25,000 a month held flat for 30 years: reach it through the planner's own inputs.
  await page.check('input[name="goal"][value="retirement"]', { force: true });
  await page.evaluate(() => { document.querySelectorAll('#planner-form details').forEach((d) => { d.open = true; }); });
  await page.fill('#f-years', '30');
  await page.fill('#f-step', '0');
  await page.fill('#f-infl', '0');
  const amount = Math.round(simulate({ monthly: 25000, years: 30, ret: 0.10 }) / 1e5); // lakh that needs about 25,000 a month
  await page.fill('#f-amount', String(amount));
  const shown = parse(await page.textContent('.output [data-out="monthly"]')).value;
  ok(Math.abs(shown - 25000) <= 100, `planner set to about 25,000 a month held flat for 30 years (shows ${shown})`);
  const clean = simulate({ monthly: shown, years: 30, ret: 0.10 });
  const reduced = simulate({ monthly: shown, years: 30, ret: 0.09 });
  const fT = flatTaken({ fee: 45000, rise: 0.06, years: 30, ret: 0.10 });
  near(await out('pct-taken'), clean - reduced, 'essay saver: a 1% cost takes');
  near(await out('flat-taken'), fT, 'essay saver: the flat fee takes');
  ok((await out('fees-verdict')).includes('dearer way'), `essay saver: page says the flat fee is the dearer way (by ${((fT - (clean - reduced)) / 1e5).toFixed(1)} lakh)`);

  console.log('== case 6: the tie band (1% of the larger amount taken)');
  // Walk the default retirement plan across its level point, one lakh at a time, and check
  // which side the page names against the independent sums.
  await page.fill('#f-step', '5');
  await page.fill('#f-infl', '6');
  const TIE_BAND = 0.01;
  const fT6 = flatTaken({ fee: 45000, rise: 0.06, years: 30, ret: 0.10 });
  const seen = { flat: 0, pct: 0, level: 0 };
  let wrong = 0; let tieText = true; let tieRed = 0; let waitText = 0;
  for (let lakh = 120; lakh <= 180; lakh += 1) {
    await page.fill('#f-amount', String(lakh));
    const m = parse(await page.textContent('.output [data-out="monthly"]')).value;
    const c = simulate({ monthly: m, years: 30, ret: 0.10, stepUp: 0.05 });
    const r = simulate({ monthly: m, years: 30, ret: 0.09, stepUp: 0.05 });
    const d = c - r - fT6;
    const want = Math.abs(d) <= Math.max(c - r, fT6) * TIE_BAND ? 'level' : d > 0 ? 'flat' : 'pct';
    const got = await page.evaluate(() => { const v = document.querySelector('.fees [data-out="fees-verdict"]'); return { side: v.dataset.side, text: v.textContent, red: document.querySelectorAll('[data-out="pct-taken"].is-dearer, [data-out="flat-taken"].is-dearer').length }; });
    seen[got.side] += 1;
    if (got.side !== want) { wrong += 1; console.log(`    ${lakh} lakh: page says ${got.side}, independent sums say ${want}`); }
    if (got.side === 'level') { tieText = tieText && got.text.includes('about the same either way') && !got.text.includes('dearer'); tieRed += got.red; }
    if (/\bwait\b/i.test(got.text)) waitText += 1;
    if (got.side === 'pct' && !got.text.endsWith('For this goal alone, you do not need us yet.')) wrong += 1;
  }
  ok(wrong === 0, `61 plans from 120 to 180 lakh: the side named matches the independent sums every time (${seen.pct} percentage cheaper, ${seen.level} about the same, ${seen.flat} flat fee cheaper)`);
  ok(seen.level >= 1 && tieText && tieRed === 0, `inside the band the verdict reads "about the same either way", never "dearer", and neither figure is red (${seen.level} plans)`);
  ok(waitText === 0, 'no verdict tells the reader to wait');

  await browser.close();
  console.log(`\n${passed} arithmetic checks passed, exit code ${process.exitCode || 0}`);
})();
