// End-to-end checks on the isolated build. Run: node tools/check-site.mjs [phone|desktop]
// Needs: tools/build.sh, then node tools/serve.mjs 5917
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL = process.env.URL || 'http://127.0.0.1:5917/sites/vajra/';
const mode = process.argv[2] || 'desktop';
const phone = mode === 'phone';
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const results = [];
let fail = 0;
const ok = (name, cond, detail = '') => { results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`); if (!cond) fail++; };
const browser = await chromium.launch({ args: GL });
const vp = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 };
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, acceptDownloads: true, ...opts });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(URL.slice(0, 22)) && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('mailto:')) errs.push('EXTERNAL ' + u); });
  page.on('requestfailed', (r) => errs.push('REQFAILED ' + r.url()));
  await page.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  return { ctx, page, errs };
}
const T = (page, sel) => page.locator(sel).first().innerText();
const setNum = async (page, id, v) => { await page.fill(`#i-${id}`, String(v)); };
const tap = async (page, sel) => { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded(); await l.click(); };

// ---------------------------------------------------------------- main flow
try {
  const { ctx, page, errs } = await open();
  ok('one h1', await page.locator('h1').count() === 1);
  ok('default part code has the bolt circle', (await T(page, '#cfgCode')) === 'VFF-WN-220x102x22-W114.3-8H18-PCD180-CS-RFS', await T(page, '#cfgCode'));
  ok('default weight 5.77 kg', (await T(page, '#o-kg')) === '5.77', await T(page, '#o-kg'));
  // Critic blocker 1: weld neck 220 with a 142 bore cannot be bolted
  await page.locator('#cfg').scrollIntoViewIfNeeded();
  await setNum(page, 'bore', 142); await setNum(page, 'pipe', 152);
  let msgs = await T(page, '#msgs');
  ok('bore 142 / weld end 152 is refused for nut room', /No room for the nuts/.test(msgs) && (await page.getAttribute('#addBtn', 'aria-disabled')) === 'true', msgs.slice(0, 90));
  ok('the failed rule shows its numbers', /148\.3/.test(msgs) && /27\.7/.test(msgs));
  await setNum(page, 'bore', 102); await setNum(page, 'pipe', 114.3);
  ok('back to a valid part', (await page.getAttribute('#addBtn', 'aria-disabled')) === 'false');
  // Critic 13: tiny bolt circle
  await setNum(page, 'bc', 40); await setNum(page, 'hole', 60);
  msgs = await T(page, '#msgs');
  ok('tiny bolt circle: says to increase it first, no negative diameter', /Increase the bolt circle first/.test(msgs) && !/Ø-|Ø0\b/.test(msgs + await T(page, '#paper')), msgs.slice(0, 80));
  await setNum(page, 'bc', 180); await setNum(page, 'hole', 18);
  // Critic 2: bolt circle changes the code
  await setNum(page, 'bc', 175);
  ok('bolt circle 175 gives a different code', /PCD175/.test(await T(page, '#cfgCode')));
  await setNum(page, 'bc', 180);
  // steppers: instant, no animation
  const before = await T(page, '#o-kg');
  await page.locator('.num[data-field="t"] button[data-step="1"]').click();
  ok('stepper updates the weight in the same frame', (await T(page, '#o-kg')) !== before);
  await page.locator('.num[data-field="t"] button[data-step="-1"]').click();
  // whitespace-only and junk
  await page.fill('#i-od', '');
  ok('empty dimension is an error, add is blocked', (await page.getAttribute('#addBtn', 'aria-disabled')) === 'true');
  await page.fill('#i-od', '220');
  // lead cap (critic 4)
  await page.click('[data-preset="so340"]');
  await setNum(page, 'od', 1200); await setNum(page, 'bore', 800); await setNum(page, 'bc', 1100); await setNum(page, 'hole', 33); await setNum(page, 'n', 28); await setNum(page, 't', 80); await setNum(page, 'qty', 5000);
  const wk = await T(page, '#o-weeks'), line = await T(page, '#o-line');
  ok('5,000 large slip-ons: "Ask us", no week count', wk === 'Ask us' && /production plan/.test(await T(page, '#res')), wk);
  ok('large line weight is in tonnes with en-GB grouping', / t$/.test(line) && !/\d,\d\d,/.test(line), line);
  await page.click('[data-preset="wn220"]');
  await page.waitForTimeout(400);
  ok('preset restores the default code', (await T(page, '#cfgCode')) === 'VFF-WN-220x102x22-W114.3-8H18-PCD180-CS-RFS');

  // add a line; rage click adds one
  const add = page.locator('#addBtn');
  await add.scrollIntoViewIfNeeded();
  await add.click(); await add.click({ delay: 10 }); await add.click();
  await page.waitForTimeout(100);
  ok('three fast presses add one line', (await T(page, '#listCount')) === '1', await T(page, '#listCount'));
  ok('nav badge on Quote counts the new line', (await page.locator('[data-studio-nav] .sn-badge').first().textContent().catch(() => '')) === '1', await page.evaluate(() => document.querySelector('[data-studio-nav] [aria-current]')?.textContent + ' y=' + scrollY));
  await page.waitForTimeout(800);
  await add.click();
  ok('the same part again merges into the line', (await T(page, '#listCount')) === '1' && /quantity is now 80/.test(await T(page, '#addStatus')), await T(page, '#addStatus'));
  await page.click('[data-preset="so340"]'); await page.fill('#i-std', '  EN 1092-1 PN16, <i>1.4301</i>  '); await page.waitForTimeout(800); await add.click();
  await page.click('[data-preset="bl165"]'); await page.waitForTimeout(800); await add.click();
  ok('three lines in the list', (await T(page, '#listCount')) === '3');

  // sheet: opens, back button closes it
  await tap(page, '#listBtn');
  await page.waitForTimeout(500);
  ok('quote list sheet opens with three rows', await page.locator('#listSheet[open] .slist__row').count() === 3);
  await page.goBack(); await page.waitForTimeout(500);
  ok('Back closes the sheet and stays on the page', !(await page.locator('#listSheet[open]').count()) && page.url().startsWith(URL));
  // sheet: overflow menu remove, then undo
  await tap(page, '#listBtn'); await page.waitForTimeout(400);
  await page.locator('#listSheet .pk-more').nth(1).click(); await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: 'Remove line' }).click(); await page.waitForTimeout(400);
  ok('remove from the overflow menu takes the line out at once', await page.locator('#listSheet .slist__row').count() === 2);
  const undo = page.locator('.pk-toast button', { hasText: 'Undo' });
  ok('a toast offers Undo', await undo.count() === 1);
  await undo.click(); await page.waitForTimeout(300);
  ok('Undo puts the line back in place', await page.locator('#listSheet .slist__row').count() === 3 && /SO-340/.test(await page.locator('#listSheet .slist__row').nth(1).innerText()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  ok('Escape closes the sheet', !(await page.locator('#listSheet[open]').count()));

  // full list: visible actions
  await page.locator('#quote').scrollIntoViewIfNeeded();
  ok('each row has visible Edit, Duplicate, Remove', await page.locator('#qBody tr').first().locator('.q-act').count() === 3);
  await page.locator('#qBody tr').nth(2).locator('[data-act="dup"]').click(); await page.waitForTimeout(200);
  ok('duplicate adds a row', await page.locator('#qBody tr').count() === 4);
  await page.locator('#qBody tr').nth(3).locator('[data-act="rm"]').click(); await page.waitForTimeout(200);
  ok('remove takes it out', await page.locator('#qBody tr').count() === 3);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  ok('Ctrl+Z undoes the removal', await page.locator('#qBody tr').count() === 4);
  await page.locator('#qBody tr').nth(3).locator('[data-act="rm"]').click(); await page.waitForTimeout(6500);
  ok('the toast leaves by itself', await page.locator('.pk-toast').count() === 0);
  // clear with confirm + undo
  await tap(page, '#clearBtn'); await page.waitForTimeout(400);
  ok('clearing asks first and names the count', /all 3 lines/.test(await page.locator('.pk-as, .pk-menu').first().innerText().catch(() => '')));
  await page.locator('.pk-as button, .pk-menu [role=menuitem]', { hasText: 'Clear the list' }).first().click(); await page.waitForTimeout(400);
  ok('list is empty with its empty state', await page.locator('#qEmpty').isVisible());
  await page.locator('.pk-toast button', { hasText: 'Undo' }).click(); await page.waitForTimeout(300);
  ok('Undo restores all three', await page.locator('#qBody tr').count() === 3);
  // quantity edit in the list
  await page.locator('#qBody tr').first().locator('input').fill('  ');
  await page.locator('#qBody tr').first().locator('input').blur();
  ok('blank quantity in the list keeps the old value', (await page.locator('#qBody tr').first().locator('input').inputValue()) === '80');
  // edit a line
  await page.locator('#qBody tr').nth(1).locator('[data-act="edit"]').click(); await page.waitForTimeout(900);
  ok('Edit loads the line into the configurator', /SO-340/.test(await T(page, '#cfgCode')) && /Update line 02/i.test(await T(page, '#addBtn')), (await T(page, '#cfgCode')) + ' / ' + (await T(page, '#addBtn')));
  await setNum(page, 'qty', 33); await page.waitForTimeout(800);
  await tap(page, '#addBtn'); await page.waitForTimeout(200);
  ok('Update changes the line, not the count', (await T(page, '#listCount')) === '3' && (await page.locator('#qBody tr').nth(1).locator('input').inputValue()) === '33');

  // reload: draft survives
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200);
  ok('reload keeps the quote list', (await T(page, '#listCount')) === '3', await T(page, '#listCount'));
  ok('reload says so and offers a fresh start', /Picked up where you left off/.test(await page.locator('.pk-toast').innerText().catch(() => '')));

  // request form
  await page.locator('#rfq').scrollIntoViewIfNeeded();
  await tap(page, '#sendBtn'); await page.waitForTimeout(300);
  ok('empty submit lists every problem', await page.locator('#rfqSummary li').count() >= 6);
  await page.fill('#r-company', '   '); await page.locator('#r-company').blur();
  ok('whitespace-only company is refused on blur', /Enter your company name/.test(await T(page, '#e-company')));
  await page.fill('#r-company', 'Gulf Flow Controls <b>LLC</b> \u0645\u0631\u062D\u0628\u0627 \u{1F527}');
  await page.fill('#r-name', 'A'.repeat(300));
  ok('name is capped at 80 characters', (await page.inputValue('#r-name')).length === 80);
  await page.fill('#r-name', 'Sara Haddad');
  await page.fill('#r-email', 'not-an-email'); await page.locator('#r-email').blur();
  ok('bad email is refused on blur', /not complete/.test(await T(page, '#e-email')));
  await page.fill('#r-email', 'sara@gulfflow.example');
  await page.selectOption('#r-inco', 'FOB');
  await page.fill('#r-country', 'United Arab Emirates'); await page.fill('#r-port', 'Jebel Ali');
  await page.fill('#r-notes', '=HYPERLINK("http://x","click") <img src=x onerror=alert(1)>');
  page.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await page.waitForTimeout(3000);
  await tap(page, '#sendBtn'); await page.locator('#sendBtn').click({ force: true }).catch(() => {});
  ok('send shows a busy state', (await page.getAttribute('#sendBtn', 'aria-busy')) === 'true' || await page.locator('#done').isVisible());
  await page.waitForTimeout(1400);
  ok('confirmation appears once', await page.locator('#done').isVisible());
  const done = await T(page, '#done');
  ok('confirmation repeats what was captured', /Sara Haddad/.test(done) && /Jebel Ali/.test(done) && /FOB/.test(done) && /VFF-SO-340/.test(done) && /to EN 1092-1 PN16, <i>1\.4301<\/i>/.test(done));
  ok('typed markup is shown as text, never run', /<b>LLC<\/b>/.test(done) && await page.locator('#done b:text("LLC"), #done img').count() === 0);
  ok('no promise of an email reply', !/we will (reply|email|respond)|confirmation email/i.test(done) && /nothing was sent or stored/i.test(done));
  // CSV
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#csvBtn')]);
  const file = `/tmp/claude-0/s/853183720250/scratchpad/vajra-dl/${mode}.csv`;
  await dl.saveAs(file);
  const csv = fs.readFileSync(file, 'utf8');
  const rows = csv.replace(/^\uFEFF/, '').split('\r\n').map((r) => r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')));
  const head = rows.find((r) => r[0] === 'Line');
  ok('CSV has min and max lead columns and density', head && head.includes('Lead weeks min') && head.includes('Lead weeks max') && head.includes('Density kg/m3') && head.includes('Bolt circle mm'));
  const l1 = rows[rows.indexOf(head) + 1];
  ok('CSV lead cells are plain numbers', /^\d+$/.test(l1[head.indexOf('Lead weeks min')]) && /^\d+$/.test(l1[head.indexOf('Lead weeks max')]), l1.slice(-3).join('|'));
  ok('CSV has a total row', rows.some((r) => r[0] === 'Total' && Number(r[head.indexOf('Quantity')]) === 80 + 33 + 100));
  ok('CSV neutralises formula cells', rows.some((r) => r[0] === 'Notes' && r[1].startsWith("'=")) && !csv.split('\r\n').some((r) => /(^|,)"?[=+\-@]/.test(r) && !/(^|,)"?-?\d/.test(r)), (rows.find((r) => r[0] === 'Notes') || [])[1]);
  ok('no line in the CSV reads as a date range', !/"\d+-\d+"/.test(csv));
  // new enquiry with confirm
  await tap(page, '#newBtn'); await page.waitForTimeout(300);
  await page.locator('.pk-as button, .pk-menu [role=menuitem]', { hasText: 'Clear and start again' }).first().click(); await page.waitForTimeout(600);
  ok('new enquiry clears list and form', (await T(page, '#listCount')) === '0' && (await page.inputValue('#r-company')) === '');
  ok('no console errors, no external or failed requests', errs.length === 0, errs.join(' | ').slice(0, 300));
  ok('no sideways overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await ctx.close();
} catch (e) { ok('flow ran to the end', false, String(e.message).split('\n').slice(0, 2).join(' ')); }
// ---------- the 5,000-piece cap is never silent (typed key by key, in a fresh page)
{
  const c = await open();
  const pg = c.page;
  await pg.locator('#i-qty').scrollIntoViewIfNeeded();
  const typeQty = async (sel, digits) => { await pg.locator(sel).click(); await pg.keyboard.press('Control+a'); for (const ch of digits) await pg.keyboard.press(ch); };
  await typeQty('#i-qty', '3000'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(900);
  await pg.locator('#i-qty').press('Enter'); await pg.waitForTimeout(400);
  const st = await T(pg, '#addStatus');
  ok('3,000 added twice: the status says 1,000 pieces were not added and why', /quantity is now 5,000/.test(st) && /holds 5,000 pieces at most, so 1,000 pieces were not added/.test(st), st);
  ok('the capped line carries the same note', /1,000 pieces were not added/.test(await T(pg, '#qBody .q-note--cap').catch(() => '')));
  await pg.locator('#qBody tr input').first().scrollIntoViewIfNeeded();
  await typeQty('#qBody tr input', '9000'); await pg.keyboard.press('Tab'); await pg.waitForTimeout(300);
  const note = await T(pg, '#qBody .q-note--cap').catch(() => '');
  ok('9,000 typed in the quote list: the line shows 5,000 and says 4,000 were not added', (await pg.inputValue('#qBody tr input')) === '5000' && /so 4,000 pieces were not added/.test(note), note);
  await typeQty('#qBody tr input', '120'); await pg.keyboard.press('Tab'); await pg.waitForTimeout(300);
  ok('a quantity inside the limit clears the note', (await pg.locator('#qBody .q-note--cap').count()) === 0 && (await pg.inputValue('#qBody tr input')) === '120');
  const negs = await pg.evaluate(() => document.body.innerText.match(/(?:by|only|of)\s-\d[\d.]*\s?mm/g));
  ok('no negative length printed on the page', !negs, String(negs));
  await c.ctx?.close?.();
}
console.log(results.join('\n'));
console.log(`\n${mode}: ${results.length - fail} of ${results.length} passed`);
await browser.close();
process.exit(fail ? 1 : 0);
