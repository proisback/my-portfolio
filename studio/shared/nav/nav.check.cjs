// Playwright checks for the studio nav kit. Needs the shared dev server on port 5180.
// Run: node nav.check.cjs [phone|desktop|other|fixes|wide|edge]   (no argument runs everything)
const { chromium } = require('playwright');
const fs = require('fs');
const URL = 'http://127.0.0.1:5180/shared/nav/demo.html';
const SHOTS = '/home/user/my-portfolio/deliverables/screens/nav-kit/';
const results = [];
const errors = [];
const rec = (group, name, pass, note = '') => { results.push({ group, name, pass: !!pass, note }); console.log((pass ? 'PASS ' : 'FAIL ') + group + ' | ' + name + (note ? ' | ' + note : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function open(browser, kind, extra = {}, opt = {}) {
  const phone = kind === 'phone';
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, ...extra }
    : { viewport: { width: 1440, height: 900 }, ...extra });
  if (!opt.realVibrate) await ctx.addInitScript(() => {
    window.__vib = [];
    try { Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value(p) { window.__vib.push(p); return true; } }); } catch {}
  });
  // Other agents are editing files on the shared dev server; stub the HMR client so their saves do not reload this page mid-test.
  await ctx.route('**/@vite/client', r => r.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext=()=>({accept(){},dispose(){},on(){}});export const updateStyle=()=>{};export const removeStyle=()=>{};' }));
  const page = await ctx.newPage();
  page.on('console', m => { opt.logs?.push(`${m.type()}: ${m.text()}`); if (m.type() === 'error' && !opt.expectErrors) errors.push(`[${kind}] ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${kind}] ${e.message}`));
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(350);
  const cdp = await ctx.newCDPSession(page);
  const t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
  const api = {
    ctx, page, cdp,
    async down(x, y) { await t('touchStart', x, y); },
    async move(x, y) { await t('touchMove', x, y); },
    async up() { await t('touchEnd'); },
    async swipe(x1, y1, x2, y2, { steps = 12, gap = 16, hold = 0, release = true } = {}) {
      await t('touchStart', x1, y1);
      for (let i = 1; i <= steps; i++) { await sleep(gap); await t('touchMove', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps); }
      if (hold) await sleep(hold);
      if (release) await t('touchEnd');
    },
    async press(x, y, ms) { await t('touchStart', x, y); await sleep(ms); await t('touchEnd'); },
    async tap(sel) { const b = await page.locator(sel).first().boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); },
    async settle() { let last = -1; for (let i = 0; i < 40; i++) { const y = await page.evaluate(() => scrollY); if (y === last) return y; last = y; await sleep(120); } return last; },
    async scrollTo(y) { await page.evaluate(v => scrollTo({ top: v, behavior: 'instant' }), y); await sleep(160); },
    async to(sel, offset = 0) { await page.evaluate(([s, o]) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY + o, behavior: 'instant' }), [sel, offset]); await sleep(200); },
    box: sel => page.locator(sel).first().boundingBox(),
    ev: (fn, arg) => page.evaluate(fn, arg),
    shot: name => page.screenshot({ path: SHOTS + name + '.png' }),
    theme: async th => { await page.evaluate(v => { document.documentElement.dataset.theme = v; }, th); await sleep(120); },
  };
  return api;
}

const navState = () => { const r = document.querySelector('[data-studio-nav]'); return { slim: 'slim' in r.dataset, away: 'away' in r.dataset, search: 'search' in r.dataset, p: +getComputedStyle(r).getPropertyValue('--sn-p') }; };
const visible = sel => { const e = document.querySelector(sel); if (!e) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.5; };

async function phoneSuite(browser) {
  const G = 'phone';
  // ---------- 1, 2, 9
  let a = await open(browser, 'phone');
  let { page } = a;
  const bar0 = await a.box('[data-studio-nav] > ul');
  const badge = await a.ev(() => { const b = document.querySelector('studio-badge'); const r = b && b.getBoundingClientRect(); return r && r.height ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null; });
  const cs = await a.ev(() => { const s = getComputedStyle(document.querySelector('[data-studio-nav] > ul')); return { bf: s.backdropFilter || s.webkitBackdropFilter, r: s.borderTopLeftRadius, pos: s.position }; });
  rec(G, 'Floating bar: detached from edges, blurred, rounded', bar0.x >= 6 && bar0.y + bar0.height <= 844 - 6 && /blur/.test(cs.bf) && cs.pos === 'fixed', `x=${bar0.x} bottom gap=${844 - bar0.y - bar0.height} backdrop=${cs.bf} radius=${cs.r}`);
  const hit = (p, q) => p && q && !(p.x + p.width <= q.left || q.right <= p.x || p.y + p.height <= q.top || q.bottom <= p.y);
  const act0 = await a.box('.sn-action');
  rec(G, 'Floating bar: bar and action button do not overlap the fixed "Demo site" tag', badge && !hit(bar0, badge) && !hit(act0, badge), badge ? `tag at x ${Math.round(badge.left)}-${Math.round(badge.right)}, y ${Math.round(badge.top)}-${Math.round(badge.bottom)}; bar y ${bar0.y}-${bar0.y + bar0.height}` : 'tag not found');
  await a.shot('phone-neutral-01-top');
  // real touch scroll down
  await a.swipe(200, 600, 200, 150, { steps: 14 });
  await sleep(500);
  let st = await a.ev(navState);
  const slimT = await a.ev(() => getComputedStyle(document.querySelector('[data-studio-nav] > ul')).transform);
  rec(G, 'Compact on scroll: touch-scrolling down slims the bar', st.slim && slimT !== 'none', `data-slim=${st.slim} transform=${slimT}`);
  const labelOp = await a.ev(() => getComputedStyle(document.querySelector('[data-studio-nav] > ul a span')).opacity);
  rec(G, 'Compact on scroll: labels fade out', +labelOp < 0.1, `label opacity ${labelOp}`);
  await a.shot('phone-neutral-02-slim');
  await a.swipe(200, 400, 200, 440, { steps: 4 });
  await sleep(150);
  st = await a.ev(navState);
  rec(G, 'Compact on scroll: first upward scroll restores at once', !st.slim, `data-slim=${st.slim}`);
  // 9 collapsing title
  await a.scrollTo(0);
  const p0 = (await a.ev(navState)).p;
  const tb = await a.box('[data-collapsing-title]');
  await a.scrollTo(tb.y - 52 + tb.height / 2);
  const p1 = (await a.ev(navState)).p;
  await a.shot('phone-neutral-03-title-half');
  await a.scrollTo(tb.y + tb.height + 200);
  const p2 = (await a.ev(navState)).p;
  const top = await a.ev(() => { const e = document.querySelector('.sn-title'); return { op: getComputedStyle(e).opacity, text: e.textContent, hidden: e.getAttribute('aria-hidden') }; });
  await a.shot('phone-neutral-04-title-in');
  await a.scrollTo(0);
  const p3 = (await a.ev(navState)).p;
  rec(G, 'Compact title: progress follows scroll and reverses', p0 === 0 && p1 > 0.2 && p1 < 0.8 && p2 === 1 && p3 === 0 && +top.op === 1 && top.hidden === 'true', `p: ${p0} -> ${p1} -> ${p2} -> ${p3}; copy="${top.text}" aria-hidden=${top.hidden}`);
  // last content not covered
  await a.ev(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await sleep(300);
  const last = await a.box('#last-line');
  const barEnd = await a.box('[data-studio-nav] > ul');
  rec(G, 'Floating bar: last line of the page is above the bar at the end of the page', last.y + last.height <= barEnd.y, `text bottom ${Math.round(last.y + last.height)} <= bar top ${Math.round(barEnd.y)}`);
  await a.shot('phone-neutral-05-page-end');
  await a.ctx.close();

  // ---------- 3 action menu
  a = await open(browser, 'phone'); page = a.page;
  await a.tap('.sn-action');
  await sleep(400);
  let m = await a.ev(() => { const p = document.querySelector('.sn-menu'), b = document.querySelector('.sn-action'), r = p.getBoundingClientRect(), q = b.getBoundingClientRect(); return { open: 'open' in p.dataset && !p.hidden, n: p.querySelectorAll('[role=menuitem]').length, exp: b.getAttribute('aria-expanded'), focusIn: p.contains(document.activeElement), corner: Math.abs(r.right - q.right) < 1.5 && Math.abs(r.bottom - q.bottom) < 1.5, contains: r.left <= q.left && r.top <= q.top, origin: getComputedStyle(p).transformOrigin, w: r.width, h: r.height }; });
  rec(G, 'Action menu: action button grows into a menu anchored on the button corner', m.open && m.n === 4 && m.exp === 'true' && m.corner && m.contains, `items=${m.n} shares corner=${m.corner} origin=${m.origin} size=${Math.round(m.w)}x${Math.round(m.h)}`);
  rec(G, 'Action menu: focus moves into the menu', m.focusIn);
  await a.shot('phone-neutral-06-menu');
  for (let i = 0; i < 7; i++) await page.keyboard.press('Tab');
  const trapped = await a.ev(() => document.querySelector('.sn-menu').contains(document.activeElement) || document.activeElement.classList.contains('sn-action'));
  rec(G, 'Action menu: focus is trapped while open (7 Tabs)', trapped);
  await page.keyboard.press('Escape');
  await sleep(300);
  let closed = await a.ev(() => ({ hidden: document.querySelector('.sn-menu').hidden, focus: document.activeElement.classList.contains('sn-action') }));
  rec(G, 'Action menu: Escape closes and returns focus to the button', closed.hidden && closed.focus, JSON.stringify(closed));
  await a.tap('.sn-action'); await sleep(350);
  await page.touchscreen.tap(120, 300); await sleep(300);
  rec(G, 'Action menu: outside tap closes', await a.ev(() => document.querySelector('.sn-menu').hidden));
  await a.tap('.sn-action'); await sleep(350);
  await a.tap('.sn-action'); await sleep(300);
  rec(G, 'Action menu: second tap on the button closes', await a.ev(() => document.querySelector('.sn-menu').hidden));
  // interrupt: tap, then tap again before the open transition ends
  await a.tap('.sn-action'); await sleep(60); await a.tap('.sn-action'); await sleep(300);
  rec(G, 'Action menu: opening is interruptible (second tap 60 ms later closes)', await a.ev(() => document.querySelector('.sn-menu').hidden));
  // an action does something real
  await a.tap('.sn-action'); await sleep(350);
  await page.locator('.sn-menu [role=menuitem]').nth(1).tap(); await sleep(250);
  rec(G, 'Action menu: a menu action runs (sends a dot to State)', await a.ev(() => !!document.querySelector('a[href="#state"] .sn-badge[data-dot]')));

  // ---------- 14 badges (dot is set from the action above)
  const live = await a.ev(() => document.querySelector('[data-studio-nav] [role=status]').textContent);
  await a.ev(() => window.__nav.setBadge('form', { count: 3 }));
  const b2 = await a.ev(() => { const l = document.querySelector('[data-studio-nav] > ul a[href="#form"]'); return { text: l.querySelector('.sn-badge').textContent, name: l.textContent.replace(/\s+/g, ' ').trim(), hidden: l.querySelector('.sn-badge').getAttribute('aria-hidden'), live: document.querySelector('[data-studio-nav] [role=status]').textContent }; });
  rec(G, 'Badges: setBadge dot and count render; polite announcement', live === 'State: new' && b2.text === '3' && b2.live === 'Form: 3 new' && b2.hidden === 'true', `live="${live}" then "${b2.live}"; link name="${b2.name}"`);
  await a.shot('phone-neutral-07-badges');
  await a.to('#state', 10); await sleep(400);
  const cleared = await a.ev(() => ({ state: !document.querySelector('a[href="#state"] .sn-badge'), form: !!document.querySelector('a[href="#form"] .sn-badge') }));
  rec(G, 'Badges: badge clears itself on reaching the section (other badge stays)', cleared.state && cleared.form, JSON.stringify(cleared));
  await a.ev(() => window.__nav.clearBadge('form'));
  rec(G, 'Badges: clearBadge removes it', await a.ev(() => !document.querySelector('a[href="#form"] .sn-badge')));

  // ---------- 15 haptic, 5 icons
  const vib = await a.ev(() => window.__vib.slice());
  rec(G, 'Haptic tick: navigator.vibrate(8) on section change', vib.length > 0 && vib.every(v => v === 8), `calls=${JSON.stringify(vib)}`);
  await a.scrollTo(0);
  await a.ev(() => { window.__anims = []; document.querySelector('[data-studio-nav]').addEventListener('animationstart', e => window.__anims.push(e.animationName), true); });
  await a.to('#swipe', 10); await sleep(500);
  await a.to('#menus', 10); await sleep(500);
  await a.to('#form', 10); await sleep(600);
  const an = await a.ev(() => ({ names: window.__anims, fill: getComputedStyle(document.querySelector('a[href="#menus"] svg')).fillOpacity, cur: document.querySelector('[aria-current]')?.getAttribute('href'), n: document.querySelectorAll('[aria-current]').length, val: document.querySelector('[aria-current]')?.getAttribute('aria-current') }));
  rec(G, 'Icon reaction: icons react once: bounce and draw animations start when items become current', an.names.includes('sn-bounce') && an.names.includes('sn-draw'), `animationstart: ${an.names.join(', ')}`);
  await a.to('#menus', 10); await sleep(600);
  const fill = await a.ev(() => getComputedStyle(document.querySelector('a[href="#menus"] svg')).fillOpacity);
  rec(G, 'Icon reaction: fill, current icon fills', +fill > 0.2, `fill-opacity=${fill}`);
  rec(G, 'active section tracked: exactly one aria-current', an.n === 1 && an.cur === '#form', `aria-current="${an.val}" on ${an.cur}`);
  await a.ctx.close();

  // ---------- 4 swipe tabs
  a = await open(browser, 'phone'); page = a.page;
  await a.to('#how', -150);
  let pb = await a.box('#how [data-tab-panels]');
  const y = pb.y + 40;
  await a.swipe(330, y, 200, y + 6, { steps: 8, release: false });
  await sleep(60);
  const mid = await a.ev(() => { const tr = document.querySelector('#how [data-tab-panels]'), ind = document.querySelector('#how .sn-ind'); return { tx: new DOMMatrix(getComputedStyle(tr).transform).m41, ix: new DOMMatrix(getComputedStyle(ind).transform).m41, t0: document.querySelector('#how-t1').offsetLeft, t1: document.querySelector('#how-t2').offsetLeft }; });
  await a.shot('phone-neutral-08-tabs-mid-swipe');
  await a.up(); await sleep(450);
  const after = await a.ev(() => ({ i: window.__tabs.index, sel: document.querySelector('#how [aria-selected=true]').id, inert: [...document.querySelectorAll('#how [role=tabpanel]')].map(p => p.inert) }));
  rec(G, 'Swipeable tabs: horizontal drag moves panels; indicator follows the finger in real time', mid.tx < -60 && mid.ix > mid.t0 + 5 && mid.ix < mid.t1, `mid-drag track x=${Math.round(mid.tx)} indicator x=${Math.round(mid.ix)} (between ${mid.t0} and ${mid.t1})`);
  rec(G, 'Swipeable tabs: release settles on the next tab', after.i === 1 && after.sel === 'how-t2' && after.inert.join() === 'true,false,true', JSON.stringify(after));
  // small drag springs back
  await a.swipe(300, y, 262, y, { steps: 5 }); await sleep(400);
  rec(G, 'Swipeable tabs: short drag springs back', (await a.ev(() => window.__tabs.index)) === 1);
  // vertical drag scrolls page, tab unchanged
  const sy0 = await a.ev(() => scrollY);
  await a.swipe(200, y + 60, 206, y - 140, { steps: 10 }); await sleep(400);
  const sy1 = await a.ev(() => scrollY);
  rec(G, 'Swipeable tabs: vertical drag on the panels scrolls the page and leaves the tab alone', sy1 > sy0 + 60 && (await a.ev(() => window.__tabs.index)) === 1, `scrollY ${sy0} -> ${sy1}`);
  // slider inside tab 1 does not swipe
  await a.ev(() => window.__tabs.go(0)); await sleep(100);
  await a.to('#how', -150);
  const rb = await a.box('#tab-range');
  await a.swipe(rb.x + rb.width * 0.7, rb.y + rb.height / 2, rb.x + rb.width * 0.2, rb.y + rb.height / 2, { steps: 8 }); await sleep(350);
  const rv = await a.ev(() => ({ i: window.__tabs.index, v: document.querySelector('#tab-range').value }));
  rec(G, 'Swipeable tabs: range slider inside a panel keeps its drag (tab does not change)', rv.i === 0, `tab=${rv.i} slider value=${rv.v}`);
  // carousel on the page keeps native scroll
  const cb = await a.box('#page-reel');
  await a.ev(() => document.querySelector('#page-reel').scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(200);
  const cb2 = await a.box('#page-reel');
  await a.swipe(cb2.x + 300, cb2.y + 50, cb2.x + 80, cb2.y + 54, { steps: 10 }); await sleep(500);
  rec(G, 'gestures: carousel keeps native horizontal scroll', (await a.ev(() => document.querySelector('#page-reel').scrollLeft)) > 60, `scrollLeft=${await a.ev(() => document.querySelector('#page-reel').scrollLeft)}`);
  // semantics
  const sem = await a.ev(() => ({ list: !!document.querySelector('#how [role=tablist][aria-label]'), tabs: [...document.querySelectorAll('#how [role=tab]')].map(t => [t.getAttribute('aria-selected'), t.tabIndex, t.getAttribute('aria-controls')].join('/')) }));
  rec(G, 'Swipeable tabs: tablist semantics and roving tabindex', sem.list && sem.tabs[0].startsWith('true/0'), sem.tabs.join(' '));
  await page.locator('#how-t1').focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  const k1 = await a.ev(() => [window.__tabs.index, document.activeElement.id]);
  await page.keyboard.press('Home');
  const k2 = await a.ev(() => [window.__tabs.index, document.activeElement.id]);
  rec(G, 'Swipeable tabs: arrow keys, Home move between tabs and move focus', k1[0] === 2 && k1[1] === 'how-t3' && k2[0] === 0, `${k1} then ${k2}`);

  // ---------- 10 swipe back
  await a.to('#open-detail', -300);
  await a.tap('#open-detail'); await sleep(450);
  const isOpen = () => a.ev(() => 'open' in document.querySelector('#detail').dataset);
  const px = () => a.ev(() => new DOMMatrix(getComputedStyle(document.querySelector('#detail')).transform).m41);
  // from the middle of the panel, not the edge
  const hb = await a.box('#detail h2');
  await a.swipe(230, hb.y + 10, 330, hb.y + 14, { steps: 8, release: false });
  const dragX = await px();
  await a.shot('phone-neutral-09-swipeback-mid');
  await a.move(250, hb.y + 12); await sleep(30); await a.up(); await sleep(500);
  rec(G, 'Drag to dismiss: drag from mid-panel moves the panel with the finger', dragX > 60, `panel x mid-drag=${Math.round(dragX)}`);
  rec(G, 'Drag to dismiss: released before the threshold: springs back', (await isOpen()) && Math.abs(await px()) < 1);
  await a.swipe(120, hb.y + 10, 340, hb.y + 16, { steps: 10 }); await sleep(500);
  rec(G, 'Drag to dismiss: past the threshold: dismissed, onBack called', !(await isOpen()));
  // ignored origins
  await a.tap('#open-detail'); await sleep(450);
  const tryFrom = async sel => { const b = await a.box(sel); const cy = b.y + b.height / 2; await a.swipe(b.x + 30, cy, b.x + 290, cy + 4, { steps: 10, release: false }); const x = await px(); await a.up(); await sleep(350); return { x, open: await isOpen() }; };
  const r1 = await tryFrom('#detail-range');
  const r2 = await tryFrom('#pad');
  const drawn = await a.ev(() => +document.querySelector('#pad').dataset.drawn || 0);
  const r3 = await tryFrom('#detail-text');
  const r4 = await tryFrom('#detail-zone');
  await a.ev(() => document.querySelector('#detail-reel').scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(150);
  const rr = await a.box('#detail-reel');
  await a.swipe(rr.x + 300, rr.y + 40, rr.x + 60, rr.y + 44, { steps: 10 }); await sleep(400);
  const reelLeft = await a.ev(() => document.querySelector('#detail-reel').scrollLeft);
  await a.swipe(rr.x + 40, rr.y + 40, rr.x + 300, rr.y + 44, { steps: 10, release: false });
  const r5x = await px(); await a.up(); await sleep(400);
  rec(G, 'Drag to dismiss: ignores drags that begin on a range input', r1.x === 0 && r1.open, `x=${r1.x}`);
  rec(G, 'Drag to dismiss: ignores drags that begin on a canvas (canvas still receives the drag)', r2.x === 0 && r2.open && drawn > 3, `x=${r2.x} canvas moves=${drawn}`);
  rec(G, 'Drag to dismiss: ignores drags that begin on a text field', r3.x === 0 && r3.open, `x=${r3.x}`);
  rec(G, 'Drag to dismiss: ignores drags inside [data-no-swipe]', r4.x === 0 && r4.open, `x=${r4.x}`);
  rec(G, 'Drag to dismiss: ignores horizontally scrollable rows (row scrolls instead)', reelLeft > 60 && r5x === 0 && (await isOpen()), `row scrollLeft=${reelLeft} panel x=${r5x}`);
  // mostly-vertical drag scrolls the panel
  await a.ev(() => { document.querySelector('#detail').scrollTop = 0; });
  await a.swipe(200, 600, 235, 380, { steps: 10, release: false });
  const vx = await px(); await a.up(); await sleep(350);
  const st2 = await a.ev(() => document.querySelector('#detail').scrollTop);
  rec(G, 'Drag to dismiss: only claims when horizontal clearly beats vertical (diagonal drag scrolls the panel)', vx === 0 && (await isOpen()), `panel x=${vx} scrollTop=${st2}`);
  await a.ctx.close();

  // ---------- 6 search
  a = await open(browser, 'phone'); page = a.page;
  await a.tap('.sn-li-search button'); await sleep(450);
  let s = await a.ev(() => { const f = document.querySelector('.sn-search'), r = f.getBoundingClientRect(), i = f.querySelector('input'); return { vis: getComputedStyle(f).visibility, bottomGap: innerHeight - r.bottom, focus: document.activeElement === i, note: f.querySelector('.sn-note').textContent, role: f.getAttribute('role'), combo: i.getAttribute('role'), barHidden: getComputedStyle(document.querySelector('[data-studio-nav] > ul')).visibility }; });
  rec(G, 'Search: search opens docked at the bottom with focus in the field', s.vis === 'visible' && s.focus && s.bottomGap < 120 && s.barHidden === 'hidden', `gap to bottom=${Math.round(s.bottomGap)}px`);
  rec(G, 'Search: helpful empty state before typing', /Type a word/.test(s.note), `"${s.note}"`);
  await a.shot('phone-neutral-10-search-empty');
  await page.keyboard.type('panel'); await sleep(200);
  let o = await a.ev(() => ({ n: document.querySelectorAll('.sn-search [role=option]').length, exp: document.querySelector('.sn-search input').getAttribute('aria-expanded'), ad: document.querySelector('.sn-search input').getAttribute('aria-activedescendant'), live: document.querySelector('[data-studio-nav] [role=status]').textContent }));
  rec(G, 'Search: results come from the site search(query) function', o.n === 2 && o.exp === 'true' && !!o.ad, `options=${o.n} announced="${o.live}"`);
  await a.shot('phone-neutral-11-search-results');
  await page.keyboard.press('Control+A'); await page.keyboard.type('zebra'); await sleep(200);
  const none = await a.ev(() => document.querySelector('.sn-note').textContent);
  rec(G, 'Search: no-results state says what happened and what to try', /No matches for "zebra"\. Try a shorter word\./.test(none), `"${none}"`);
  await a.shot('phone-neutral-12-search-none');
  await page.keyboard.press('Control+A'); await page.keyboard.type('focus'); await sleep(200);
  await page.keyboard.press('Enter'); await a.settle(); await sleep(300);
  const went = await a.ev(() => ({ top: Math.round(document.querySelector('#form').getBoundingClientRect().top), open: 'search' in document.querySelector('[data-studio-nav]').dataset, hash: location.hash }));
  rec(G, 'Search: Enter on a result goes to its href and closes the dock', Math.abs(went.top) < 12 && !went.open && went.hash === '#form', JSON.stringify(went));
  await a.tap('.sn-li-search button'); await sleep(350);
  await page.keyboard.press('Escape'); await sleep(300);
  const esc = await a.ev(() => ({ open: 'search' in document.querySelector('[data-studio-nav]').dataset, focus: document.activeElement.textContent.trim() }));
  rec(G, 'Search: Escape closes search and returns focus to the Search button', !esc.open && esc.focus === 'Search', JSON.stringify(esc));

  // ---------- 11 tap again
  await a.to('#menus', 320); await sleep(400);
  await a.tap('[data-studio-nav] > ul a[href="#menus"]'); await sleep(400); await a.settle(); await sleep(250);
  const t1 = await a.ev(() => Math.round(document.querySelector('#menus').getBoundingClientRect().top));
  await a.tap('[data-studio-nav] > ul a[href="#menus"]'); await sleep(400); await a.settle(); await sleep(250);
  const t2 = await a.ev(() => scrollY);
  rec(G, 'Re-tap to return: tap the current item: top of that section; tap again: top of the page', Math.abs(t1) < 8 && t2 === 0, `section top after 1st tap=${t1}px, scrollY after 2nd=${t2}`);

  // ---------- 8 hold for shortcuts
  await a.to('#swipe', 200); await sleep(300);
  const ib = await a.box('[data-studio-nav] > ul a[href="#swipe"]');
  const before = await a.ev(() => scrollY);
  await a.press(ib.x + ib.width / 2, ib.y + ib.height / 2, 650); await sleep(350);
  let h = await a.ev(() => { const p = document.querySelector('.sn-menu'); return { open: 'open' in p.dataset, n: p.querySelectorAll('[role=menuitem]').length, label: p.querySelector('[role=menu]')?.getAttribute('aria-label'), y: scrollY }; });
  rec(G, 'Item shortcuts: long press (650 ms touch) opens the item shortcuts; the tap is not also followed', h.open && h.n === 2 && Math.abs(h.y - before) < 2, `menu "${h.label}" items=${h.n}`);
  await a.shot('phone-neutral-13-shortcuts');
  await page.touchscreen.tap(150, 250); await sleep(300);
  await a.down(ib.x + ib.width / 2, ib.y + ib.height / 2); await sleep(120); await a.move(ib.x + ib.width / 2 + 24, ib.y + ib.height / 2 - 6); await sleep(600); await a.up(); await sleep(250);
  rec(G, 'Item shortcuts: moving the finger cancels the press', await a.ev(() => document.querySelector('.sn-menu').hidden || !('open' in document.querySelector('.sn-menu').dataset)));
  const callout = await a.ev(() => { const s = getComputedStyle(document.querySelector('[data-studio-nav] > ul a[href="#swipe"]')); return [s.webkitTouchCallout, s.userSelect, getComputedStyle(document.querySelector('#page p')).userSelect].join(' / '); });
  rec(G, 'Item shortcuts: callout and selection suppressed on nav items only', /none/.test(callout.split(' / ')[1]) && !/none/.test(callout.split(' / ')[2]), callout);
  const more = await a.ev(() => [...document.querySelectorAll('.sn-more')].map(b => b.textContent));
  rec(G, 'Item shortcuts: a "More for <item>" button exists for screen readers', more.join('|') === 'More for Swipe|More for State', more.join(', '));

  // ---------- 7 drawer
  await a.scrollTo(600);
  await a.tap('.sn-burger'); await sleep(500);
  let d = await a.ev(() => { const w = document.querySelector('#page'), m = new DOMMatrix(getComputedStyle(w).transform), dr = document.querySelector('.sn-drawer'); return { pushed: document.documentElement.classList.contains('sn-pushed'), tx: Math.round(m.m41), scale: +m.a.toFixed(3), inert: w.inert, focusIn: dr.contains(document.activeElement), role: dr.getAttribute('role'), links: dr.querySelectorAll('a').length, barVis: getComputedStyle(document.querySelector('[data-studio-nav] > ul')).visibility }; });
  rec(G, 'Section drawer: drawer pushes the page sideways and back (translate + scale), page inert', d.pushed && d.scale === 0.94 && d.tx > 200 && d.inert && d.focusIn, JSON.stringify(d));
  await a.shot('phone-neutral-14-drawer');
  await page.keyboard.press('Escape'); await sleep(350);
  rec(G, 'Section drawer: Escape closes, focus returns to the Menu button', await a.ev(() => !document.documentElement.classList.contains('sn-pushed') && document.activeElement.classList.contains('sn-burger') && !document.querySelector('#page').inert));
  await a.tap('.sn-burger'); await sleep(450);
  await page.touchscreen.tap(360, 400); await sleep(350);
  rec(G, 'Section drawer: tap on the pushed page closes', await a.ev(() => !document.documentElement.classList.contains('sn-pushed')));
  await a.tap('.sn-burger'); await sleep(450);
  await a.swipe(300, 420, 150, 424, { steps: 8, release: false });
  const dx = await a.ev(() => Math.round(new DOMMatrix(getComputedStyle(document.querySelector('#page')).transform).m41));
  await a.up(); await sleep(400);
  rec(G, 'Section drawer: swipe left follows the finger then closes', dx < 250 && (await a.ev(() => !document.documentElement.classList.contains('sn-pushed'))), `page x during swipe=${dx}`);
  await a.tap('.sn-burger'); await sleep(450);
  await page.locator('.sn-drawer a').nth(3).tap(); await sleep(350); await a.settle(); await sleep(300);
  rec(G, 'Section drawer: a drawer link closes the drawer and goes to the section', await a.ev(() => !document.documentElement.classList.contains('sn-pushed') && Math.abs(document.querySelector('#state').getBoundingClientRect().top) < 12));

  // ---------- 13 focus mode
  await a.to('#enquiry', -200); await sleep(300);
  await a.tap('#enquiry input[name=name]'); await sleep(450);
  let f = await a.ev(() => ({ away: 'away' in document.querySelector('[data-studio-nav]').dataset, bar: getComputedStyle(document.querySelector('[data-studio-nav] > ul')).visibility, act: getComputedStyle(document.querySelector('.sn-action')).visibility, pip: getComputedStyle(document.querySelector('.sn-pip')).visibility, pipText: document.querySelector('.sn-pip').textContent }));
  rec(G, 'Focus mode: focus mode: nav leaves while in the form; "Show menu" stays', f.away && f.bar === 'hidden' && f.act === 'hidden' && f.pip === 'visible' && f.pipText === 'Show menu', JSON.stringify(f));
  await a.shot('phone-neutral-15-focus-mode');
  const pipBox = await a.box('.sn-pip');
  rec(G, 'Focus mode: the "Show menu" target is at least 44 px tall', pipBox.height >= 44, `${Math.round(pipBox.width)}x${Math.round(pipBox.height)}`);
  await a.tap('.sn-pip'); await sleep(400);
  rec(G, 'Focus mode: "Show menu" brings the nav back', await a.ev(() => !('away' in document.querySelector('[data-studio-nav]').dataset) && getComputedStyle(document.querySelector('[data-studio-nav] > ul')).visibility === 'visible'));
  await a.tap('#enquiry textarea'); await sleep(300);
  const away2 = await a.ev(() => 'away' in document.querySelector('[data-studio-nav]').dataset);
  await a.ev(() => document.activeElement.blur());
  await a.scrollTo(0); await sleep(400);
  rec(G, 'Focus mode: nav returns when the visitor scrolls away from the region', away2 && (await a.ev(() => !('away' in document.querySelector('[data-studio-nav]').dataset))));
  // text field outside a focus region, on a phone
  await a.to('#open-detail', -300); await a.tap('#open-detail'); await sleep(400);
  await a.tap('#detail-text'); await sleep(300);
  rec(G, 'Focus mode: any text field focused on a phone also hides the nav', await a.ev(() => 'away' in document.querySelector('[data-studio-nav]').dataset));
  await a.ctx.close();

  // ---------- 12 remember
  a = await open(browser, 'phone'); page = a.page;
  await a.ev(() => { const r = document.querySelector('#panels'); r.value = 31; r.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#mount').value = 'Flat roof'; window.__tabs.go(2); });
  await a.to('#state', 137);
  const yBefore = await a.ev(() => scrollY);
  await page.reload({ waitUntil: 'load' }); await sleep(600);
  const r = await a.ev(() => ({ y: scrollY, n: document.querySelector('#panels').value, out: document.querySelector('#panels-out').textContent, m: document.querySelector('#mount').value, tab: window.__tabs.index, keys: Object.keys(sessionStorage).filter(k => k.startsWith('sn:')).length }));
  rec(G, 'State memory: reload restores scroll position, active tab and registered inputs', Math.abs(r.y - yBefore) < 3 && r.n === '31' && r.out === '31' && r.m === 'Flat roof' && r.tab === 2, `scrollY ${yBefore} -> ${r.y}; ${JSON.stringify(r)}`);
  await a.ev(() => document.querySelector('#open-detail').click()); await sleep(300);
  await page.goto('about:blank'); await page.goBack({ waitUntil: 'load' }); await sleep(600);
  rec(G, 'State memory: leave and return: an open panel registered by the site is restored', await a.ev(() => 'open' in document.querySelector('#detail').dataset));
  const safe = await a.ev(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('quota'); }; try { window.dispatchEvent(new Event('pagehide')); return true; } catch { return false; } finally { Storage.prototype.setItem = real; } });
  rec(G, 'State memory: storage failures are swallowed (try/catch)', safe);
  await a.ctx.close();

  // ---------- themes on phone
  for (const th of ['technical', 'soft']) {
    a = await open(browser, 'phone'); page = a.page;
    await a.theme(th);
    await a.shot(`phone-${th}-01-top`);
    await a.to('#menus', 200); await sleep(500);
    await a.ev(() => { delete document.querySelector('[data-studio-nav]').dataset.slim; window.__nav.setBadge('form', { count: 3 }); window.__nav.setBadge('state', { dot: true }); }); await sleep(350);
    await a.shot(`phone-${th}-02-scrolled-badges`);
    await a.tap('.sn-action'); await sleep(450);
    await a.shot(`phone-${th}-03-menu`);
    await page.keyboard.press('Escape'); await sleep(300);
    await a.tap('.sn-li-search button'); await sleep(400); await page.keyboard.type('s'); await sleep(250);
    await a.shot(`phone-${th}-04-search`);
    await page.keyboard.press('Escape'); await sleep(300);
    await a.tap('.sn-burger'); await sleep(500);
    await a.shot(`phone-${th}-05-drawer`);
    await page.keyboard.press('Escape'); await sleep(300);
    await a.swipe(200, 600, 200, 300, { steps: 10 }); await sleep(450);
    await a.shot(`phone-${th}-06-slim`);
    const ib = await a.box('[data-studio-nav] > ul a[href="#swipe"]');
    await a.swipe(200, 400, 200, 440, { steps: 4 }); await sleep(300);
    await a.press(ib.x + ib.width / 2, ib.y + ib.height / 2, 650); await sleep(400);
    await a.shot(`phone-${th}-07-shortcuts`);
    const tcs = await a.ev(() => { const s = getComputedStyle(document.querySelector('[data-studio-nav] > ul')); return `radius=${s.borderTopLeftRadius} font=${s.fontFamily.slice(0, 24)} bg=${s.backgroundColor}`; });
    rec(G, `theme "${th}" restyles the bar through CSS variables only`, th === 'technical' ? /radius=0px/.test(tcs) : /radius=999px/.test(tcs), tcs);
    await a.ctx.close();
  }
}

async function desktopSuite(browser) {
  const G = 'desktop';
  let a = await open(browser, 'desktop');
  let { page } = a;
  const bar = await a.box('[data-studio-nav] > ul');
  rec(G, 'wide screens get a top bar', bar.y <= 0 && bar.width >= 1440 && bar.height <= 64, `y=${bar.y} h=${bar.height}`);
  const sb = await a.box('.sn-search');
  rec(G, 'Search: search sits in the top bar', sb.y > 0 && sb.y + sb.height < 62, `y=${sb.y} h=${sb.height}`);
  await a.shot('desktop-neutral-01-top');
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 500); await sleep(500);
  const slim = await a.ev(() => ({ slim: 'slim' in document.querySelector('[data-studio-nav]').dataset, bottom: document.querySelector('[data-studio-nav] > ul').getBoundingClientRect().bottom }));
  rec(G, 'Compact on scroll: wheel down slims the top bar', slim.slim && slim.bottom < 52, JSON.stringify(slim));
  await a.shot('desktop-neutral-02-slim-title');
  await page.mouse.wheel(0, -30); await sleep(300);
  rec(G, 'Compact on scroll: first upward scroll restores', await a.ev(() => !('slim' in document.querySelector('[data-studio-nav]').dataset)));
  const tp = await a.ev(() => ({ p: getComputedStyle(document.querySelector('[data-studio-nav]')).getPropertyValue('--sn-p'), op: getComputedStyle(document.querySelector('.sn-title')).opacity }));
  rec(G, 'Compact title: compact title is in the bar after the big title leaves', +tp.p === 1 && +tp.op === 1, JSON.stringify(tp));

  // keyboard only
  await a.scrollTo(0);
  await a.ev(() => document.activeElement.blur());
  const order = [];
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); order.push(await a.ev(() => { const e = document.activeElement; return (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] + ':' : '') + (e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 22); })); }
  rec(G, 'keyboard: Tab reaches every nav control in a sensible order', order.join(' > ').includes('Menu') && order.some(x => x.includes('Search')) && order.some(x => x.includes('Quick actions')) && order.some(x => x.includes('More for Swipe')), order.join(' > '));
  const ring = await a.ev(() => { const e = document.querySelector('[data-studio-nav] > ul a[href="#start"]'); e.focus(); const s = getComputedStyle(e); return e.matches(':focus-visible') ? s.outlineStyle + ' ' + s.outlineWidth : 'no focus-visible'; });
  rec(G, 'visible focus ring on nav items', /solid 2px/.test(ring), ring);
  // more-for button shows on focus
  await page.locator('.sn-more').first().focus(); await sleep(100);
  const moreVis = await a.ev(() => getComputedStyle(document.activeElement).opacity);
  await a.shot('desktop-neutral-03-more-button-focus');
  await page.keyboard.press('Enter'); await sleep(350);
  let m = await a.ev(() => ({ open: 'open' in document.querySelector('.sn-menu').dataset, focus: document.activeElement.getAttribute('role') }));
  rec(G, 'Item shortcuts: keyboard: "More for Swipe" button (visible on focus) opens the shortcuts', +moreVis === 1 && m.open && m.focus === 'menuitem', `opacity on focus=${moreVis}`);
  await page.keyboard.press('ArrowDown');
  const second = await a.ev(() => document.activeElement.textContent);
  await page.keyboard.press('Escape'); await sleep(300);
  rec(G, 'Item shortcuts: arrow keys move in the menu; Escape returns focus to the opener', second === 'Open the detail panel' && (await a.ev(() => document.activeElement.classList.contains('sn-more'))), second);
  await page.locator('[data-studio-nav] > ul a[href="#swipe"]').focus();
  await page.keyboard.press('Shift+F10'); await sleep(350);
  rec(G, 'Item shortcuts: keyboard: Shift+F10 on the item opens the shortcuts', await a.ev(() => 'open' in document.querySelector('.sn-menu').dataset));
  await page.keyboard.press('Escape'); await sleep(300);
  await page.locator('[data-studio-nav] > ul a[href="#swipe"]').focus();
  await page.keyboard.press('ContextMenu'); await sleep(350);
  rec(G, 'Item shortcuts: keyboard: Menu key opens the shortcuts', await a.ev(() => 'open' in document.querySelector('.sn-menu').dataset));
  await page.keyboard.press('Escape'); await sleep(300);
  await page.locator('[data-studio-nav] > ul a[href="#state"]').click({ button: 'right' }); await sleep(350);
  m = await a.ev(() => ({ open: 'open' in document.querySelector('.sn-menu').dataset, label: document.querySelector('.sn-menu [role=menu]')?.getAttribute('aria-label') }));
  rec(G, 'Item shortcuts: right-click opens the same menu (browser menu suppressed)', m.open && m.label === 'More for State', m.label);
  await a.shot('desktop-neutral-04-shortcuts');
  await page.keyboard.press('Escape'); await sleep(300);
  // long press with the mouse too
  const ib = await a.box('[data-studio-nav] > ul a[href="#swipe"]');
  await page.mouse.move(ib.x + 20, ib.y + 20); await page.mouse.down(); await sleep(600); await page.mouse.up(); await sleep(300);
  const mh = await a.ev(() => ({ open: 'open' in document.querySelector('.sn-menu').dataset, y: scrollY, hash: location.hash, label: document.querySelector('.sn-menu [role=menu]')?.getAttribute('aria-label') }));
  rec(G, 'Item shortcuts: mouse press-and-hold also opens it, without following the link', mh.open && mh.label === 'More for Swipe' && mh.hash !== '#swipe', JSON.stringify(mh));
  await page.keyboard.press('Escape'); await sleep(300);

  // 3 action menu by keyboard
  await page.locator('.sn-action').focus();
  await page.keyboard.press('Enter'); await sleep(400);
  m = await a.ev(() => { const p = document.querySelector('.sn-menu').getBoundingClientRect(), b = document.querySelector('.sn-action').getBoundingClientRect(); return { open: 'open' in document.querySelector('.sn-menu').dataset, corner: Math.abs(p.right - b.right) < 1.5 && Math.abs(p.top - b.top) < 1.5, focus: document.activeElement.textContent, origin: getComputedStyle(document.querySelector('.sn-menu')).transformOrigin }; });
  rec(G, 'Action menu: keyboard: Enter opens the action menu from the button corner; focus on first action', m.open && m.corner && m.focus === 'Open the detail panel', JSON.stringify(m));
  await a.shot('desktop-neutral-05-menu');
  for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
  rec(G, 'Action menu: keyboard: focus trapped in the menu', await a.ev(() => document.querySelector('.sn-menu').contains(document.activeElement) || document.activeElement.classList.contains('sn-action')));
  await page.keyboard.press('End'); await page.keyboard.press('Enter'); await a.settle(); await sleep(300);
  rec(G, 'Action menu: keyboard: activating a link action goes there and closes the menu', await a.ev(() => document.querySelector('.sn-menu').hidden && location.hash === '#form'));

  // 6 search by keyboard
  await a.scrollTo(0);
  await page.locator('.sn-search input').focus(); await sleep(200);
  await a.shot('desktop-neutral-06-search-empty');
  await page.keyboard.type('compact'); await sleep(250);
  await a.shot('desktop-neutral-07-search-results');
  await page.keyboard.press('ArrowDown');
  const act = await a.ev(() => document.querySelector('.sn-search [aria-selected=true]').textContent);
  await page.keyboard.press('Enter'); await a.settle(); await sleep(300);
  rec(G, 'Search: keyboard: type, arrow to a result, Enter goes to it', /Compact title/.test(act) && (await a.ev(() => location.hash === '#start')), act);
  await page.locator('.sn-search input').focus(); await page.keyboard.type('zebra'); await sleep(250);
  await a.shot('desktop-neutral-08-search-none');
  await page.keyboard.press('Escape'); await sleep(200);
  rec(G, 'Search: keyboard: Escape clears and leaves the field', await a.ev(() => document.querySelector('.sn-search input').value === '' && document.activeElement.tagName !== 'INPUT'));

  // 7 drawer by keyboard
  await page.locator('.sn-burger').focus(); await page.keyboard.press('Enter'); await sleep(500);
  let d = await a.ev(() => ({ pushed: document.documentElement.classList.contains('sn-pushed'), focusIn: document.querySelector('.sn-drawer').contains(document.activeElement) }));
  await a.shot('desktop-neutral-09-drawer');
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  const stay = await a.ev(() => document.querySelector('.sn-drawer').contains(document.activeElement) || document.activeElement === document.body);
  await page.keyboard.press('Escape'); await sleep(350);
  rec(G, 'Section drawer: keyboard: Enter opens the drawer, Tab stays out of the inert page, Escape closes', d.pushed && d.focusIn && stay && (await a.ev(() => !document.documentElement.classList.contains('sn-pushed') && document.activeElement.classList.contains('sn-burger'))));
  await page.locator('.sn-burger').click(); await sleep(450);
  await page.mouse.click(1000, 500); await sleep(350);
  rec(G, 'Section drawer: click on the pushed page closes', await a.ev(() => !document.documentElement.classList.contains('sn-pushed')));

  // 11 tap again (mouse)
  await a.to('#state', 300); await sleep(400);
  await page.locator('[data-studio-nav] > ul a[href="#state"]').click(); await sleep(400); await a.settle(); await sleep(250);
  const t1 = await a.ev(() => Math.round(document.querySelector('#state').getBoundingClientRect().top));
  await page.locator('[data-studio-nav] > ul a[href="#state"]').click(); await sleep(400); await a.settle(); await sleep(250);
  rec(G, 'Re-tap to return: click current item: section top (under the bar); again: page top', t1 >= 60 && t1 <= 80 && (await a.ev(() => scrollY)) === 0, `section top=${t1}px`);

  // 13 focus mode by keyboard
  await a.to('#enquiry', -200); await sleep(300);
  await page.locator('#enquiry input[name=name]').focus(); await sleep(400);
  const f = await a.ev(() => ({ away: 'away' in document.querySelector('[data-studio-nav]').dataset, pip: getComputedStyle(document.querySelector('.sn-pip')).visibility }));
  await a.shot('desktop-neutral-10-focus-mode');
  await page.locator('.sn-pip').focus(); await page.keyboard.press('Enter'); await sleep(400);
  rec(G, 'Focus mode: keyboard: focusing the form hides the nav; "Show menu" restores it and moves focus to the nav', f.away && f.pip === 'visible' && (await a.ev(() => !('away' in document.querySelector('[data-studio-nav]').dataset) && document.activeElement.getAttribute('href') === '#start')));

  // 14 badge on desktop + landmarks
  await a.scrollTo(0);
  await a.ev(() => { window.__nav.setBadge('form', { count: 3 }); window.__nav.setBadge('state', { dot: true }); }); await sleep(300);
  await a.shot('desktop-neutral-11-badges');
  const lm = await a.ev(() => ({ nav: document.querySelectorAll('nav[aria-label]').length, status: document.querySelectorAll('[data-studio-nav] [role=status]').length, search: document.querySelectorAll('[role=search]').length, titleHidden: document.querySelector('.sn-title').getAttribute('aria-hidden'), btns: [...document.querySelectorAll('[data-studio-nav] button')].every(b => b.type === 'button') }));
  rec(G, 'a11y: one labelled nav landmark, one status region, search landmark, compact title hidden from AT', lm.nav === 1 && lm.status === 1 && lm.search === 1 && lm.titleHidden === 'true' && lm.btns, JSON.stringify(lm));
  const sizes = await a.ev(() => [...document.querySelectorAll('[data-studio-nav] > ul a, .sn-action, .sn-burger')].map(e => { const r = e.getBoundingClientRect(); return Math.round(r.height); }));
  rec(G, 'a11y: 44 px targets on desktop', Math.min(...sizes) >= 44, sizes.join(','));
  // destroy
  const des = await a.ev(() => { window.__nav.destroy(); const r = document.querySelector('[data-studio-nav]'); return { kids: r.children.length, extra: document.querySelectorAll('.sn-menu,.sn-action,.sn-drawer,.sn-pip,.sn-search,.sn-title,.sn-burger,.sn-more,.sn-badge').length, cur: document.querySelectorAll('[aria-current]').length, data: Object.keys(r.dataset).join() }; });
  rec(G, 'destroy() removes everything the kit added', des.kids === 1 && des.extra === 0 && des.cur === 0, JSON.stringify(des));
  await a.ctx.close();

  for (const th of ['technical', 'soft']) {
    a = await open(browser, 'desktop'); page = a.page;
    await a.theme(th);
    await a.ev(() => { window.__nav.setBadge('form', { count: 3 }); });
    await a.shot(`desktop-${th}-01-top`);
    await page.locator('.sn-action').click(); await sleep(450);
    await a.shot(`desktop-${th}-02-menu`);
    await page.keyboard.press('Escape'); await sleep(300);
    await page.locator('.sn-search input').focus(); await page.keyboard.type('s'); await sleep(300);
    await a.shot(`desktop-${th}-03-search`);
    await page.keyboard.press('Escape');
    await page.locator('.sn-burger').click(); await sleep(500);
    await a.shot(`desktop-${th}-04-drawer`);
    await page.keyboard.press('Escape'); await sleep(300);
    await page.mouse.move(700, 500); await page.mouse.wheel(0, 700); await sleep(500);
    await a.shot(`desktop-${th}-05-slim-title`);
    await a.ctx.close();
  }
}

async function otherSuites(browser) {
  // ---------- no JavaScript
  let G = 'no-js';
  let ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, javaScriptEnabled: false });
  let page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'load' });
  const links = await page.locator('[data-studio-nav] a').count();
  await page.locator('[data-studio-nav] a[href="#state"]').tap();
  await new Promise(r => setTimeout(r, 2500));
  const box = await page.locator('#state').boundingBox();
  rec(G, 'JavaScript off: the nav is a plain list of five anchor links and they work', links === 5 && page.url().endsWith('#state') && Math.abs(box.y) < 10, `url hash=${page.url().split('#')[1]} section top=${Math.round(box.y)}`);
  const extra = await page.locator('[data-studio-nav] button').count();
  rec(G, 'JavaScript off: no dead buttons (action, search, drawer are not rendered)', extra === 0);
  const tabsNoJs = await page.locator('#how [role=tablist]').isVisible();
  rec(G, 'JavaScript off: tab panels are all readable, tab row hidden', !tabsNoJs && (await page.locator('#how-p3').isVisible()));
  await page.screenshot({ path: SHOTS + 'phone-neutral-16-no-js.png' });
  await ctx.close();

  // ---------- reduced motion
  G = 'reduced-motion';
  const a = await open(browser, 'phone', { reducedMotion: 'reduce' });
  page = a.page;
  await a.ev(() => { window.__log = []; addEventListener('scroll', () => window.__log.push([Math.round(scrollY), 'slim' in document.querySelector('[data-studio-nav]').dataset])); });
  await a.swipe(200, 600, 200, 150, { steps: 12 }); await sleep(900);
  let r = await a.ev(() => { const u = document.querySelector('[data-studio-nav] > ul'), s = getComputedStyle(u); return { slim: 'slim' in document.querySelector('[data-studio-nav]').dataset, transform: s.transform, tp: s.transitionProperty, h: Math.round(u.getBoundingClientRect().height), label: getComputedStyle(u.querySelector('a span')).display }; });
  rec(G, 'slim still happens, with no transform (labels removed at once)', r.slim && r.transform === 'none' && r.label === 'none', JSON.stringify(r));
  await a.shot('phone-neutral-17-reduced-slim');
  await a.tap('.sn-action'); await sleep(250);
  r = await a.ev(() => { const p = document.querySelector('.sn-menu'), s = getComputedStyle(p); return { open: 'open' in p.dataset, transform: s.transform, tp: s.transitionProperty, dur: s.transitionDuration }; });
  rec(G, 'action menu opens with a quick fade only (no scale)', r.open && r.transform === 'none' && parseFloat(r.dur) <= 0.12, JSON.stringify(r));
  await page.keyboard.press('Escape'); await sleep(200);
  await a.to('#how', -150);
  const pb = await a.box('#how [data-tab-panels]');
  await a.swipe(330, pb.y + 40, 180, pb.y + 44, { steps: 8, release: false });
  const midT = await a.ev(() => getComputedStyle(document.querySelector('#how [data-tab-panels]')).transform);
  await a.up(); await sleep(200);
  r = await a.ev(() => ({ i: window.__tabs.index, transform: getComputedStyle(document.querySelector('#how [data-tab-panels]')).transform, hidden: getComputedStyle(document.querySelector('#how-p1')).display }));
  await sleep(600);
  rec(G, 'swipe tabs: nothing slides, the tab changes on release', midT === 'none' && r.i === 1 && r.transform === 'none' && r.hidden === 'none', `mid=${midT} ${JSON.stringify(r)}`);
  await a.tap('.sn-burger'); await sleep(250);
  r = await a.ev(() => ({ pushed: document.documentElement.classList.contains('sn-pushed'), transform: getComputedStyle(document.querySelector('#page')).transform, drawer: getComputedStyle(document.querySelector('.sn-drawer')).transform }));
  rec(G, 'drawer opens without moving the page', r.pushed && r.transform === 'none' && r.drawer === 'none', JSON.stringify(r));
  await a.shot('phone-neutral-18-reduced-drawer');
  await page.keyboard.press('Escape'); await sleep(200);
  await a.to('#open-detail', -300); await a.tap('#open-detail'); await sleep(200);
  const hb = await a.box('#detail h2');
  await a.swipe(100, hb.y + 10, 330, hb.y + 14, { steps: 8, release: false });
  const mx = await a.ev(() => getComputedStyle(document.querySelector('#detail')).transform);
  await a.up(); await sleep(200);
  rec(G, 'swipe back: no dragging, dismissed on release', (mx === 'none' || mx === 'matrix(1, 0, 0, 1, 0, 0)') && (await a.ev(() => !('open' in document.querySelector('#detail').dataset))), `mid=${mx}`);
  await a.to('#menus', 100); await sleep(400);
  const vib = await a.ev(() => window.__vib.length);
  rec(G, 'Haptic tick: no haptics with reduced motion', vib === 0, `vibrate calls=${vib}`);
  const anim = await a.ev(() => getComputedStyle(document.querySelector('[aria-current] svg')).animationName);
  rec(G, 'Icon reaction: no icon animation with reduced motion', anim === 'none', anim);
  const p = await a.ev(() => { scrollTo({ top: 80, behavior: 'instant' }); return new Promise(res => setTimeout(() => res(getComputedStyle(document.querySelector('[data-studio-nav]')).getPropertyValue('--sn-p')), 200)); });
  rec(G, 'Compact title: collapsing title snaps (0 or 1) instead of scrubbing', p === '0.000' || p === '1.000', `p=${p}`);
  await a.ctx.close();
}

// Two bugs found by the first site to use the kit: a haptic call before the first tap, and labels cut on narrow phones.
async function fixSuite(browser) {
  const G = 'fixes';
  const cur = () => document.querySelector('[data-studio-nav] > ul [aria-current]')?.getAttribute('href');
  // ---------- haptics, with the browser's real navigator.vibrate
  // Playwright's page.evaluate counts as a user gesture, which is why the first round of checks never saw the
  // refusal. Until the tap below, this page is driven only by raw touch input and gesture-free CDP evaluation.
  let logs = [];
  let a = await open(browser, 'phone', {}, { realVibrate: true, logs });
  const quiet = async expr => (await a.cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, userGesture: false })).result.value;
  const CUR = `document.querySelector('[data-studio-nav] > ul [aria-current]')?.getAttribute('href')`;
  const seen = new Set();
  for (let i = 0; i < 14; i++) { await a.swipe(200, 640, 200, 140, { steps: 10, gap: 12 }); await sleep(450); seen.add(await quiet(CUR)); }
  const pre = JSON.parse(await quiet(`JSON.stringify({ active: navigator.userActivation?.hasBeenActive, native: /native code/.test(String(navigator.vibrate)), y: scrollY })`));
  const vlog = () => logs.filter(l => /vibrate/i.test(l));
  rec(G, 'Haptic tick: touch-scrolling through the sections before any tap logs nothing about vibrate',
    pre.native && pre.active === false && seen.size >= 4 && !vlog().length,
    `native vibrate=${pre.native} hasBeenActive=${pre.active} sections passed=${[...seen].join(',')} scrollY=${pre.y} console lines=${logs.length} vibrate lines=${vlog().length}`);
  // now a real tap, then a section change: the tick goes through, still nothing logged
  await a.page.touchscreen.tap(195, 300); await sleep(350);
  await quiet(`window.__real = []; { const v = Navigator.prototype.vibrate; Navigator.prototype.vibrate = function (p) { window.__real.push(p); return v.call(this, p); }; } 0`);
  const before = await quiet(CUR);
  for (let i = 0; i < 3; i++) { await a.swipe(200, 200, 200, 640, { steps: 10, gap: 12 }); await sleep(450); }
  const post = JSON.parse(await quiet(`JSON.stringify({ active: navigator.userActivation?.hasBeenActive, calls: window.__real, cur: ${CUR} })`));
  rec(G, 'Haptic tick: after a real tap the tick is sent and nothing is logged', post.active === true && post.cur !== before && post.calls.length > 0 && post.calls.every(v => v === 8) && !vlog().length, `hasBeenActive=${post.active} ${before} to ${post.cur} calls=${JSON.stringify(post.calls)} vibrate lines=${vlog().length}`);
  await a.ctx.close();
  // the first check only means something if this browser does log an early call
  logs = [];
  a = await open(browser, 'phone', {}, { realVibrate: true, logs, expectErrors: true });
  await a.cdp.send('Runtime.evaluate', { expression: 'navigator.vibrate(8)', userGesture: false }); await sleep(250);
  rec(G, 'Haptic tick (control): a bare navigator.vibrate before any tap is logged by this browser', logs.some(l => /vibrate/i.test(l)), logs.filter(l => /vibrate/i.test(l))[0] || 'nothing logged');
  await a.ctx.close();

  // ---------- labels on narrow phones
  a = await open(browser, 'phone');
  const read = () => {
    const root = document.querySelector('[data-studio-nav]');
    const bar = root.querySelector('ul').getBoundingClientRect();
    const its = [...root.querySelectorAll(':scope > ul > li > :is(a, .sn-tool)')].map(e => {
      const s = e.querySelector('span'), cs = getComputedStyle(s), r = e.getBoundingClientRect();
      return { text: s.textContent, shown: +cs.opacity > 0.5, cut: s.scrollWidth > s.clientWidth, size: parseFloat(cs.fontSize), w: Math.round(r.width * 10) / 10, l: r.left, r: r.right, cur: e.hasAttribute('aria-current') };
    });
    return { fit: root.dataset.fit || '0', bar: { l: bar.left, r: bar.right }, vw: innerWidth, sw: document.documentElement.scrollWidth, its };
  };
  const setLabels = async labels => {
    await a.ev(ls => { document.querySelectorAll('[data-studio-nav] > ul a > span').forEach((s, i) => { if (ls[i]) s.textContent = ls[i]; }); dispatchEvent(new Event('resize')); }, labels);
    await sleep(200);
  };
  const SETS = {
    short: ['Start', 'Swipe', 'Menus', 'State', 'Form'],
    medium: ['Demos', 'Included', 'Plan', 'Planner', 'Contact'],
    long: ['Collections', 'Workshops', 'Journal', 'Stockists', 'Enquiries'],
  };
  for (const w of [320, 360, 375, 390]) {
    await a.page.setViewportSize({ width: w, height: 740 }); await sleep(200);
    for (const [key, labels] of Object.entries(SETS)) {
      await setLabels(labels);
      await a.to('#menus', 160); await a.to('#menus', 100); await sleep(350); // the step back up brings the labels out of the compact state
      const v = await a.ev(read);
      const links = v.its.filter(i => labels.includes(i.text));
      const shown = v.its.filter(i => i.shown);
      let names = 0;
      for (const l of labels) names += await a.page.locator('[data-studio-nav] > ul').getByRole('link', { name: l, exact: true }).count();
      const inside = v.its.every(i => i.l >= v.bar.l - 0.5 && i.r <= v.bar.r + 0.5) && v.sw <= v.vw;
      const order = v.its.every((i, n) => !n || i.l >= v.its[n - 1].r - 0.5);
      const ok = shown.length && shown.every(i => !i.cut && i.size >= 10) && names === 5 && inside && order && v.its.every(i => i.w >= 34)
        && (v.fit === '2' ? shown.length === 1 && shown[0].cur : shown.length === v.its.length);
      rec(G, `Narrow labels: ${w}px, ${key} set (${labels.join(', ')})`, ok,
        `mode=${v.fit} shown=${shown.map(i => i.text).join('/')} cut=${shown.filter(i => i.cut).map(i => i.text).join('/') || 'none'} size=${shown[0]?.size}px widths=${v.its.map(i => i.w).join(',')} full names=${names}/5 slots=${v.its.length}`);
      if (w !== 360) await a.shot(`fix-${w}-${key}`);
    }
  }
  await a.page.setViewportSize({ width: 390, height: 844 }); await sleep(200);
  await setLabels(SETS.short);
  rec(G, 'Narrow labels: 390px with the demo labels is left exactly as before', (await a.ev(read)).fit === '0', `mode=${(await a.ev(read)).fit}`);
  // technical theme (capitals, tracking) at 320 with the medium set
  await a.page.setViewportSize({ width: 320, height: 740 }); await a.theme('technical'); await setLabels(SETS.medium); await a.to('#state', 160); await a.to('#state', 100); await sleep(350);
  let v = await a.ev(read);
  rec(G, 'Narrow labels: 320px, technical theme, medium set: nothing shown is cut', v.its.some(i => i.shown) && v.its.filter(i => i.shown).every(i => !i.cut && i.size >= 10), `mode=${v.fit} shown=${v.its.filter(i => i.shown).map(i => i.text).join('/')} cut=${v.its.filter(i => i.shown && i.cut).map(i => i.text).join('/') || 'none'} widths=${v.its.map(i => i.w).join(',')}`);
  await a.shot('fix-320-medium-technical');
  await a.theme('neutral');
  await a.ctx.close();
}

// The wide bar between 768 px and the width where everything fits (found by two sites using the kit).
async function wideSuite(browser) {
  const G = 'wide fit';
  const a = await open(browser, 'desktop');
  const SETS = {
    short: ['Start', 'Swipe', 'Menus', 'State', 'Form'],
    medium: ['Demos', 'Included', 'Plan', 'Planner', 'Contact'],
    long: ['Collections', 'Workshops', 'Journal', 'Stockists', 'Enquiries'],
  };
  const read = () => {
    const root = document.querySelector('[data-studio-nav]'), de = document.documentElement;
    const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; };
    const vis = e => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.5; };
    const its = [...root.querySelectorAll(':scope > ul > li > a')].map(e => {
      const s = e.querySelector('span'), cs = getComputedStyle(s);
      return { ...R(e), text: s.textContent, inflow: cs.position !== 'absolute', cut: s.scrollWidth > s.clientWidth, cur: e.hasAttribute('aria-current') };
    });
    const q = sel => { const e = root.querySelector(sel); return e && vis(e) ? R(e) : null; };
    const t = root.querySelector('.sn-title');
    return { fit: root.dataset.fit || '0', vw: de.clientWidth, sw: de.scrollWidth, its, burger: q('.sn-burger'), action: q('.sn-action'), search: q('.sn-search'),
      title: t && vis(t) && t.getBoundingClientRect().width > 1 ? R(t) : null };
  };
  // what the bar did before it measured itself: same page with the fitting attribute taken off
  const before = () => {
    const root = document.querySelector('[data-studio-nav]'), keep = root.dataset.fit;
    delete root.dataset.fit;
    const act = root.querySelector('.sn-action'), aw = root.style.getPropertyValue('--sn-aw');
    root.style.setProperty('--sn-aw', act.offsetWidth + 12 + 'px');
    const first = root.querySelector(':scope > ul > li').getBoundingClientRect().left, burger = root.querySelector('.sn-burger').getBoundingClientRect().right;
    if (keep) root.dataset.fit = keep;
    root.style.setProperty('--sn-aw', aw);
    return Math.round(burger - first);
  };
  for (const theme of ['neutral', 'technical', 'soft']) {
    await a.theme(theme);
    for (const w of [768, 820, 900, 1024, 1100, 1179, 1440]) {
      await a.page.setViewportSize({ width: w, height: 800 }); await sleep(150);
      for (const [key, labels] of Object.entries(SETS)) {
        if (w === 1440 && key !== 'short') continue;
        await a.ev(ls => { document.querySelectorAll('[data-studio-nav] > ul a > span').forEach((s, i) => { s.textContent = ls[i]; }); }, labels);
        await a.to('#menus', 100); await sleep(350); // no resize event sent: the bar has to notice the new labels and theme itself
        const v = await a.ev(read), over = await a.ev(before);
        let names = 0;
        for (const l of labels) names += await a.page.locator('[data-studio-nav] > ul').getByRole('link', { name: l, exact: true }).count();
        const leftLimit = Math.max(v.burger ? v.burger.r : 0, v.title ? v.title.r : 0);
        const rightLimit = Math.min(v.vw, v.search ? v.search.l : v.vw, v.action ? v.action.l : v.vw);
        const noScroll = v.sw <= v.vw;
        const inView = v.its.every(i => i.l >= 0 && i.r <= v.vw);
        const clear = v.its.every(i => i.l >= leftLimit - 0.5 && i.r <= rightLimit + 0.5) && v.its.every((i, n) => !n || i.l >= v.its[n - 1].r - 0.5);
        const act = v.action && v.action.l >= 0 && v.action.r <= v.vw && v.action.t >= 0 && (!v.search || v.search.r <= v.action.l + 0.5);
        const uncut = v.its.filter(i => i.inflow).every(i => !i.cut);
        let tip = true, tipNote = '';
        if (+v.fit >= 3) { // a hidden label has to appear, whole and on screen, when its icon is pointed at
          const hidden = v.its.findIndex(i => !i.inflow);
          await a.page.locator('[data-studio-nav] > ul > li > a').nth(hidden).hover(); await sleep(350);
          const tt = await a.ev(n => { const s = document.querySelectorAll('[data-studio-nav] > ul > li > a > span')[n], r = s.getBoundingClientRect(); return { o: +getComputedStyle(s).opacity, l: r.left, r: r.right, cut: s.scrollWidth > s.clientWidth, vw: document.documentElement.clientWidth }; }, hidden);
          tip = tt.o > 0.9 && tt.l >= 0 && tt.r <= tt.vw && !tt.cut; tipNote = ` tooltip "${v.its[hidden].text}" opacity=${tt.o} x=${Math.round(tt.l)}-${Math.round(tt.r)}`;
          await a.page.mouse.move(w / 2, 500); await sleep(200);
        }
        rec(G, `${theme} ${w}px, ${key} labels`, noScroll && inView && clear && act && uncut && names === 5 && tip && (w < 1440 || v.fit === '0'),
          `step=${v.fit} unfitted overlap was ${over > 0 ? over + 'px' : 'none'} | scrollWidth=${v.sw}/${v.vw} items x=${Math.round(v.its[0].l)}-${Math.round(v.its[4].r)} left limit=${Math.round(leftLimit)} right limit=${Math.round(rightLimit)} action x=${v.action ? Math.round(v.action.l) + '-' + Math.round(v.action.r) : 'missing'} labels in flow=${v.its.filter(i => i.inflow).length} names=${names}/5${tipNote}`);
        if ([768, 1024, 1179].includes(w) && key !== 'short') await a.page.screenshot({ path: SHOTS + `wide-${theme}-${w}-${key}.png`, clip: { x: 0, y: 0, width: w, height: 110 } });
      }
    }
  }
  // the action button's own colour tokens
  await a.theme('neutral');
  const col = await a.ev(() => {
    const b = document.querySelector('.sn-action'), bg = () => getComputedStyle(b, '::before').backgroundColor, ink = () => getComputedStyle(b).color;
    const was = [bg(), ink()];
    document.documentElement.style.setProperty('--nav-action-bg', 'rgb(200, 30, 30)'); document.documentElement.style.setProperty('--nav-action-ink', 'rgb(1, 2, 3)');
    const now = [bg(), ink()], link = getComputedStyle(document.querySelector('[data-studio-nav] > ul [aria-current]')).color;
    document.documentElement.style.removeProperty('--nav-action-bg'); document.documentElement.style.removeProperty('--nav-action-ink');
    return { was, now, back: [bg(), ink()], link };
  });
  rec(G, 'Action colour: --nav-action-bg and --nav-action-ink recolour the button only, and unset they change nothing',
    col.now[0] === 'rgb(200, 30, 30)' && col.now[1] === 'rgb(1, 2, 3)' && col.back.join() === col.was.join() && col.link !== 'rgb(200, 30, 30)', JSON.stringify(col));
  await a.ctx.close();
}

// The attached wide bar used to sit 1 px outside the viewport on each side to hide its side borders.
async function edgeSuite(browser) {
  const G = 'edge';
  for (const rm of ['reduce', 'no-preference']) {
    const a = await open(browser, 'desktop', { reducedMotion: rm });
    for (const theme of ['neutral', 'technical', 'soft']) {
      await a.theme(theme);
      for (const w of [1024, 1280, 1440, 1920]) {
        await a.page.setViewportSize({ width: w, height: 800 }); await sleep(200);
        const v = await a.ev(() => {
          const de = document.documentElement, ul = document.querySelector('[data-studio-nav] > ul'), r = ul.getBoundingClientRect(), cs = getComputedStyle(ul);
          scrollBy(5, 0); const x = scrollX; scrollBy(-5, 0);
          return { sw: de.scrollWidth, cw: de.clientWidth, x, l: r.left, r: r.right, t: r.top, b: r.bottom, line: cs.borderBottomWidth, side: cs.borderRightWidth };
        });
        rec(G, `${rm === 'reduce' ? 'reduced motion' : 'motion on'}, ${theme} ${w}px: no sideways scroll and the bar is inside the viewport`,
          v.sw === v.cw && v.x === 0 && v.l >= 0 && v.r <= v.cw && v.t >= 0 && v.b === 61 && v.line === '1px',
          `scrollWidth=${v.sw} clientWidth=${v.cw} scrollX after a sideways nudge=${v.x} bar x=${v.l} to ${v.r}, y=${v.t} to ${v.b} bottom line=${v.line} side border=${v.side}`);
      }
    }
    await a.ctx.close();
  }
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const only = process.argv[2];
  try {
    if (!only || only === 'phone') await phoneSuite(browser);
    if (!only || only === 'desktop') await desktopSuite(browser);
    if (!only || only === 'other') await otherSuites(browser);
    if (!only || only === 'fixes') await fixSuite(browser);
    if (!only || only === 'wide') await wideSuite(browser);
    if (!only || only === 'edge') await edgeSuite(browser);
  } catch (e) { console.log('SUITE ERROR', e.stack); rec('runner', 'suite crashed', false, e.message.split('\n')[0]); }
  await browser.close();
  rec('console', 'no console errors or page errors in any run', errors.length === 0, errors.slice(0, 5).join(' || '));
  const pass = results.filter(r => r.pass).length;
  console.log(`\n${pass}/${results.length} passed`);
  fs.writeFileSync(require('os').tmpdir() + `/nav-check-${only || 'all'}.json`, JSON.stringify(results, null, 1));
})();
