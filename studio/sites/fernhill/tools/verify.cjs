// End-to-end check for the Fernhill demo (round 2). Run from the studio root against a served build:
//   URL=http://127.0.0.1:PORT/sites/fernhill/ node sites/fernhill/tools/verify.cjs
// Companion scripts: arith.cjs (figures recomputed independently), reallife.cjs (interruptions and abuse).
const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/fernhill/';
const URL = process.env.URL || 'http://127.0.0.1:5180/sites/fernhill/';
let passed = 0;
const assert = (c, m) => { if (!c) { console.log('  FAIL:', m); process.exitCode = 1; } else { passed += 1; console.log('  ok:', m); } };
const TRUE_NOTES = ['₹5.16 crore', '₹2.07 crore', '₹90.2 lakh', '₹89.8 lakh', '+₹1.12 crore', '₹1.56 crore'];
(async () => {
  const browser = await chromium.launch();
  for (const [name, w, h] of [['desktop', 1440, 900], ['phone', 390, 844]]) {
    console.log('==', name);
    const phone = name === 'phone';
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
    const page = await ctx.newPage();
    const errs = [], bad = [], ext = [];
    let total = 0;
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
    page.on('requestfailed', (r) => bad.push(r.url()));
    page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    page.on('request', (r) => { total += 1; const u = r.url(); if (!u.startsWith('http://127.0.0.1:') && !u.startsWith('data:')) ext.push(u); });
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('html[data-planner="ready"]');
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${OUT}${name}-01-top.png` });

    // navigation kit
    assert((await page.locator('[data-studio-nav] > ul a').count()) === 4, 'kit navigation has four labelled items');
    const navBox = await page.locator('[data-studio-nav] > ul').boundingBox();
    assert(phone ? navBox.y > h * 0.8 : navBox.y < 10, `bar is ${phone ? 'at the bottom on a phone' : 'along the top on a wide screen'}`);

    // essay chart: scrubbed by scroll
    const f = phone ? 0.62 : 0.3;
    const toState = (s, frac = f) => page.evaluate(([s, frac]) => { const p = document.querySelector(`.passage[data-state="${s}"]`); scrollTo({ top: p.getBoundingClientRect().top + scrollY - innerHeight * frac, behavior: 'instant' }); }, [s, frac]);
    for (const s of [0, 1, 2, 3, 4, 5]) {
      await toState(s); await page.waitForTimeout(700);
      const st = await page.getAttribute('#essay-chart', 'data-state');
      const note = (await page.textContent('#essay-plot .c-ann-value')).trim();
      assert(st === String(s) && note === TRUE_NOTES[s], `chart state ${s + 1}: note reads ${note}`);
      await page.screenshot({ path: `${OUT}${name}-02-essay-state${s}.png` });
    }
    // walk the whole essay in small steps: a visible number must always be one of the six true ones
    await toState(0, 0.9); await page.waitForTimeout(300);
    const span = await page.evaluate(() => { const b = document.querySelector('.essay__body').getBoundingClientRect(); return { from: scrollY, to: b.bottom + scrollY - innerHeight * 0.5 }; });
    let samples = 0, hiddenSamples = 0; const wrong = [];
    for (let y = span.from; y < span.to; y += 45) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await page.waitForTimeout(35);
      const r = await page.evaluate(() => { const n = document.querySelector('#essay-plot .c-ann-value'); return { o: Number(getComputedStyle(n).opacity), t: n.textContent.trim(), ea: document.querySelector('#essay-plot .c-end-a').textContent.trim(), eo: Number(getComputedStyle(document.querySelector('#essay-plot .c-end-a')).opacity) }; });
      samples += 1;
      if (r.o < 0.05) hiddenSamples += 1;
      if (r.o > 0.05 && !TRUE_NOTES.includes(r.t)) wrong.push(r.t);
    }
    assert(wrong.length === 0, `no false figure in ${samples} scroll positions (numbers hidden in ${hiddenSamples} of them) ${JSON.stringify(wrong.slice(0, 3))}`);
    assert(hiddenSamples > 3, 'numbers are hidden while the lines are between two states');
    await toState(4, f + 0.16); await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}${name}-02-essay-state3to4-midway.png` });

    // planner
    await page.evaluate(() => document.querySelector('#planner .planner').scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}${name}-03-planner.png` });
    const m0 = await page.textContent('.output [data-out="monthly"]');
    await page.check('input[name="goal"][value="education"]', { force: true });
    const m1 = await page.textContent('.output [data-out="monthly"]');
    assert(m0 === '₹69,000' && m1 === '₹29,400', `goal change recalculates (${m0} -> ${m1})`);
    await page.waitForSelector('.pk-toast');
    await page.click('.pk-toast button');
    assert((await page.textContent('.output [data-out="monthly"]')) === '₹69,000' && await page.isChecked('input[name="goal"][value="retirement"]'), 'Undo in the toast puts the previous goal and numbers back');
    await page.check('input[name="goal"][value="education"]', { force: true });
    assert(!(await page.evaluate(() => document.querySelector('details[data-group="optional"]').open)), 'optional group starts closed, with a one-line summary');
    await page.click('details[data-group="optional"] > summary');
    await page.waitForTimeout(450);
    await page.fill('#f-cost', '1');
    assert(!(await page.isHidden('[data-out="costline"]')), 'cost line appears at 1% cost');
    assert((await page.textContent('[data-out="sum-optional"]')).includes('1%'), 'group summary follows the inputs');
    await page.click('[data-key="years"] .stepper__btn[data-dir="1"]');
    assert((await page.inputValue('#f-years')) === '15', 'stepper adds a year');
    await page.focus('[data-key="step"] .slider'); await page.keyboard.press('ArrowRight');
    assert((await page.inputValue('#f-step')) === '6', 'slider keyboard moves the paired number');
    await page.screenshot({ path: `${OUT}${name}-03-planner-inputs.png` });
    await page.evaluate(() => document.querySelector('#planner-results').scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}${name}-03-planner-results.png` });

    // out of range and extreme values
    await page.fill('#f-amount', '99999999');
    assert(!(await page.isHidden('#planner-empty')) && (await page.textContent('#e-amount')).length > 10, `a figure outside the stated range is refused with a message ("${(await page.textContent('#e-amount')).trim()}")`);
    await page.fill('#f-amount', '2000'); await page.fill('#f-years', '40');
    await page.waitForTimeout(100);
    const axis = await page.evaluate(() => {
      const t = [...document.querySelectorAll('#planner-plot .c-axis-y text, #planner-plot text.c-axis-text')].filter((n) => n.getBoundingClientRect().width);
      const boxes = t.map((n) => n.getBoundingClientRect());
      let overlap = 0;
      for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) { const a = boxes[i], b = boxes[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap += 1; }
      return { n: t.length, overlap, sample: t.slice(0, 12).map((n) => n.textContent) };
    });
    assert(axis.n > 4 && axis.overlap === 0, `largest allowed plan: ${axis.n} axis labels, ${axis.overlap} overlapping (${axis.sample.join(' | ')})`);
    await page.screenshot({ path: `${OUT}${name}-03-planner-extreme.png` });
    await page.fill('#f-amount', '40'); await page.fill('#f-years', '15');

    // invalid plan: empty state, stale fee table, nothing attached to the call
    const summaryBefore = await page.textContent('[data-out="plan-summary"]');
    await page.fill('#f-years', '');
    assert(!(await page.isHidden('#planner-empty')), 'empty state shows when a field is blank');
    assert((await page.textContent('#e-years')).includes('1 to 40'), 'inline error names the range');
    assert(!(await page.isHidden('#fees-stale')), 'fee table is marked as out of date');
    assert((await page.getAttribute('#attached', 'data-plan')) === 'stale' && (await page.textContent('[data-out="plan-summary"]')).includes('no plan is attached'), 'call request no longer carries the old plan');
    await page.evaluate(() => document.querySelector('[data-key="amount"]').scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}${name}-03-planner-empty-state.png` });
    await page.fill('#f-years', '15');
    assert(await page.isHidden('#planner-empty') && await page.isHidden('#fees-stale') && (await page.getAttribute('#attached', 'data-plan')) === 'ok', 'plan, table and attachment return when the field is fixed');
    assert(summaryBefore.length > 40, 'plan summary is a full sentence');

    // fees
    await page.evaluate(() => document.querySelector('#fees').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}${name}-04-fees.png` });
    const v0 = await page.textContent('[data-out="fees-verdict"]');
    assert(v0.includes('dearer way'), 'education plan: the page says its own flat fee is the dearer way to pay');
    assert(v0.trim().endsWith('For this goal alone, you do not need us yet.') && !/\bwait\b/.test(v0), 'education plan: the verdict says you do not need us yet and says nothing about when to invest');
    await page.click('[data-key="pct"] .stepper__btn[data-dir="1"]');
    const v1 = await page.textContent('[data-out="fees-verdict"]');
    assert(v0 !== v1 && (await page.textContent('[data-out="pct-head"]')).includes('1.1%'), 'fee table follows the percentage input');
    const ft0 = await page.textContent('[data-out="flat-taken"]');
    await page.fill('#f-feerise', '0');
    assert(ft0 !== (await page.textContent('[data-out="flat-taken"]')), 'fee table follows the yearly rise in our own fee');
    assert((await page.locator('#fees-body tr').count()) >= 3, 'fee table has its rows');
    const dearer = await page.evaluate(() => [...document.querySelectorAll('#fees-body tr')].every((tr) => tr.querySelectorAll('.is-dearer').length === 1));
    assert(dearer, 'each row marks exactly one side as the dearer');
    await page.evaluate(() => document.querySelector('.fees__table').scrollIntoView({ behavior: 'instant', block: 'center' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}${name}-04-fees-table.png` });

    // call form
    await page.evaluate(() => document.querySelector('#call').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}${name}-05-call.png` });
    await page.click('#call-submit');
    const nErr = await page.locator('#call-form .field__err:not([hidden])').count();
    assert(nErr === 5, `empty submit shows 5 inline errors (got ${nErr})`);
    assert((await page.evaluate(() => document.activeElement.id)) === 'c-name', 'focus moves to the first invalid field');
    await page.evaluate(() => document.querySelector('#call-form').scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}${name}-05-form-errors.png` });
    await page.fill('#c-name', 'Ananya Rao');
    await page.fill('#c-email', 'ananya@');
    await page.locator('#c-email').blur();
    assert((await page.textContent('#e-email')).includes('incomplete'), 'bad email is caught on blur');
    await page.fill('#c-email', 'ananya@example.com');
    await page.selectOption('#c-prof', { label: 'Doctor, own practice' });
    await page.selectOption('#c-t1', { label: 'Weekday, 6 to 8 pm' });
    await page.selectOption('#c-t2', { label: 'Weekday, 6 to 8 pm' });
    assert((await page.textContent('#e-t2')).includes('different'), 'same time twice is rejected');
    await page.selectOption('#c-t2', { label: 'Saturday, 10 am to 1 pm' });
    await page.locator('#c-t2').blur();
    await page.click('#call-submit');
    assert((await page.getAttribute('#call-submit', 'aria-disabled')) === 'true', 'button shows a sending state');
    await page.screenshot({ path: `${OUT}${name}-06-form-sending.png` });
    await page.waitForSelector('#sent.is-shown');
    await page.waitForTimeout(400);
    const receipt = await page.textContent('#receipt');
    assert(receipt.includes('Ananya Rao') && receipt.includes('ananya@example.com') && receipt.includes('Doctor, own practice') && receipt.includes("child’s education"), 'confirmation repeats name, email, profession and plan');
    assert(!/auto|instant|immediately|check your inbox/i.test(await page.textContent('#sent')), 'confirmation promises no automatic email');
    await page.screenshot({ path: `${OUT}${name}-07-success.png` });
    await page.click('#sent-edit');
    assert(await page.isVisible('#call-form'), 'request can be reopened');
    assert((await page.inputValue('#c-name')) === 'Ananya Rao', 'details are kept');

    assert(errs.length === 0, `zero console errors ${JSON.stringify(errs.slice(0, 3))}`);
    assert(bad.length === 0, `zero failed requests ${JSON.stringify(bad.slice(0, 3))}`);
    assert(ext.length === 0, `zero external requests (${total} requests in all) ${JSON.stringify(ext.slice(0, 3))}`);
    await ctx.close();

    // styled send-failure state
    const ctx3 = await browser.newContext({ viewport: { width: w, height: h } });
    const p3 = await ctx3.newPage();
    await p3.goto(URL + '?fail=1', { waitUntil: 'networkidle' });
    await p3.waitForSelector('html[data-planner="ready"]');
    await p3.fill('#c-name', 'Ananya Rao'); await p3.fill('#c-email', 'ananya@example.com');
    await p3.selectOption('#c-prof', { index: 3 }); await p3.selectOption('#c-t1', { index: 1 }); await p3.selectOption('#c-t2', { index: 2 });
    await p3.waitForTimeout(2600);
    await p3.click('#call-submit');
    await p3.waitForSelector('#form-alert:not([hidden])');
    assert((await p3.inputValue('#c-email')) === 'ananya@example.com' && (await p3.textContent('#form-alert')).includes('did not go through'), 'failed send shows the alert and keeps what was typed');
    await p3.waitForTimeout(300);
    await p3.screenshot({ path: `${OUT}${name}-08-send-failed.png` });
    await ctx3.close();

    const ctx2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p2 = await ctx2.newPage();
    await p2.goto(URL, { waitUntil: 'networkidle' });
    await p2.waitForTimeout(1800);
    await p2.screenshot({ path: `${OUT}${name}-09-full.png`, fullPage: true });
    await ctx2.close();
  }

  console.log('== tablet: chart pinned under the top bar');
  { const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } }); const page = await ctx.newPage(); await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForSelector('html[data-planner="ready"]');
    for (const s of [1, 2, 4]) {
      // the passage heading just under the pinned chart: its own state must be showing, with its figure
      await page.evaluate((s) => { const p = document.querySelector(`.passage[data-state="${s}"]`); p.scrollIntoView({ block: 'center', behavior: 'instant' }); const c = document.getElementById('essay-chart').getBoundingClientRect(); scrollTo({ top: p.getBoundingClientRect().top + scrollY - (c.bottom + 60), behavior: 'instant' }); }, s);
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => ({ st: document.getElementById('essay-chart').dataset.state, o: Number(getComputedStyle(document.querySelector('#essay-plot .c-ann-value')).opacity), t: document.querySelector('#essay-plot .c-ann-value').textContent.trim() }));
      assert(r.st === String(s) && r.o > 0.95 && r.t === TRUE_NOTES[s], `768 wide: with passage ${s + 1} at the top of the reading area the chart shows its state and figure (${r.t})`);
    }
    await ctx.close(); }

  console.log('== reduced motion');
  { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForSelector('html[data-planner="ready"]');
    await page.evaluate(() => { const p = document.querySelector('.passage[data-state="4"]'); scrollTo({ top: p.getBoundingClientRect().top + scrollY - innerHeight * 0.3, behavior: 'instant' }); });
    await page.waitForTimeout(250);
    const val = await page.textContent('.c-ann-value');
    assert(val.includes('1.12 crore'), `whole state appears at once (${val} after 250 ms)`);
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().duration > 200).length);
    assert(moving === 0, `nothing longer than 200 ms is running (${moving})`);
    await page.screenshot({ path: `${OUT}reduced-motion-essay.png` }); await ctx.close(); }

  console.log('== no JavaScript');
  { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage(); await page.goto(URL, { waitUntil: 'load' });
    assert((await page.locator('#essay-plot svg path').count()) > 3, 'static essay chart is in the HTML');
    assert((await page.locator('#planner-plot svg path').count()) > 2, 'static planner chart is in the HTML');
    assert((await page.locator('#fees-body tr').count()) === 6, 'static fee table rows are in the HTML');
    assert((await page.locator('[data-studio-nav] a').count()) === 4 && await page.isVisible('[data-studio-nav] a >> nth=0'), 'navigation is a plain list of links');
    assert(await page.isVisible('#call-form #c-name'), 'form is present without JS');
    assert(!(await page.isVisible('#c-company')) || (await page.locator('#c-company').boundingBox()).x < 0, 'honeypot stays off screen without JS');
    await page.locator('#essay-chart').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${OUT}nojs-essay.png` });
    await page.fill('#c-name', 'Test'); await page.fill('#c-email', 't@example.com'); await page.selectOption('#c-prof', { index: 1 }); await page.selectOption('#c-t1', { index: 1 }); await page.selectOption('#c-t2', { index: 2 });
    await page.locator('#c-name').press('Enter'); await page.waitForTimeout(700);
    assert(await page.isVisible('#sent'), 'no-JS submit lands on the static confirmation');
    await page.screenshot({ path: `${OUT}nojs-confirmation.png` });
    await ctx.close(); }

  console.log('== static HTML agrees with what the script computes');
  { const ctxA = await browser.newContext({ javaScriptEnabled: false }); const a = await ctxA.newPage(); await a.goto(URL);
    const ctxB = await browser.newContext(); const b = await ctxB.newPage(); await b.goto(URL, { waitUntil: 'networkidle' }); await b.waitForSelector('html[data-planner="ready"]');
    const read = (p) => p.evaluate(() => { const m = {}; document.querySelectorAll('[data-out]').forEach((n) => { if (!n.children.length && !n.closest('#sent, #form-alert, [hidden]')) m[n.dataset.out] = n.textContent.trim(); }); m.rows = document.getElementById('fees-body').textContent.replace(/\s+/g, ''); return m; });
    const A = await read(a), B = await read(b);
    const diff = Object.keys(B).filter((k) => k in A && A[k] !== B[k]);
    assert(diff.length === 0, `first paint and computed text match for ${Object.keys(B).length} values ${JSON.stringify(diff.map((k) => [k, A[k], B[k]]).slice(0, 3))}`);
    await ctxA.close(); await ctxB.close(); }
  await browser.close();
  console.log(`\n${passed} checks passed, exit code ${process.exitCode || 0}`);
})();
