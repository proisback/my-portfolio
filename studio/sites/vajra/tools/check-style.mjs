// Sections A and B of the audit, measured on the built page: text floor, radii, touch targets, hues,
// banned copy, off-scale spacing in the stylesheet, and the 3D part's size when the page loads mid-scroll.
// Run: node tools/check-style.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const URL = 'http://127.0.0.1:5917/sites/vajra/';
const out = []; let fail = 0;
const ok = (name, cond, detail = '') => { out.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + String(detail).slice(0, 400) + ']' : ''}`); if (!cond) fail++; };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

// ---- copy
const html = fs.readFileSync(path.join(here, '../index.html'), 'utf8');
const js = ['main.js', 'flange.js', 'ledger.js', 'drawing.js'].map((f) => fs.readFileSync(path.join(here, '../src', f), 'utf8')).join('\n');
const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
ok('no em-dash or en-dash in the page or in script strings', !/[\u2014\u2013]/.test(html) && !/[\u2014\u2013]/.test(js));
const banned = ['elevate', 'seamless', 'unlock', 'cutting-edge', 'solutions', 'passionate', 'we believe', 'lorem'];
const hits = banned.filter((w) => new RegExp('\\b' + w, 'i').test(text) || new RegExp("['\"`][^'\"`\\n]*\\b" + w + "[^'\"`\\n]*['\"`]", 'i').test(js));
ok('no banned words', hits.length === 0, hits.join(','));
ok('no exclamation marks in copy', !/[a-z]!(\s|$)/i.test(text), (text.match(/.{20}[a-z]!(\s|$)/i) || [''])[0]);
ok('demo and honesty lines are present', /Demo site: nothing is sent or stored\./.test(text) && /Registration details appear here on the live site\./.test(text) && /dimensions here are for enquiry only/.test(text) && /shop rules of thumb, not a standard/.test(text));
ok('one h1, noindex, demo tab script last', (html.match(/<h1[\s>]/g) || []).length === 1 && /name="robots" content="noindex"/.test(html) && /shared\/badge\.js"><\/script>\s*<\/body>/.test(html));
ok('no certificate numbers or claims of approval', !/\b(certified|accredited|approved by|ISO 9001|PED|API 6A|licen[cs]e no)/i.test(text), (text.match(/.{30}\b(certified|accredited|approved by|ISO 9001|PED|API 6A)/i) || [''])[0]);

// ---- stylesheet: spacing on the scale, no stray durations
const css = fs.readFileSync(path.join(here, '../styles/main.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const scale = new Set([0, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 44, 48, 64, 96]);
const stray = [];
for (const m of css.matchAll(/(?:^|[;{\s])((?:margin|padding|gap|row-gap|column-gap|inset|top|right|bottom|left)(?:-[a-z-]+)?)\s*:\s*([^;}]+)/g)) {
  for (const px of m[2].matchAll(/(-?\d*\.?\d+)px/g)) if (!scale.has(Math.abs(+px[1]))) stray.push(`${m[1]}: ${m[2].trim()}`);
}
ok('spacing declarations use the token scale (px literals only for 0 to 4 px nudges and scale steps)', stray.length === 0, stray.slice(0, 8).join(' | ') + (stray.length > 8 ? ` (+${stray.length - 8})` : ''));
const durs = [...css.matchAll(/(?:transition|animation)[a-z-]*\s*:[^;}]*?(\d*\.?\d+m?s|cubic-bezier|ease-in|ease-out|ease\b)/g)].filter((m) => !/var\(--(dur|ease)/.test(m[0]) || /\d+m?s/.test(m[0].replace(/var\([^)]*\)/g, '')));
ok('no duration or curve numbers of our own in the stylesheet', durs.length === 0, durs.slice(0, 4).map((m) => m[0].slice(0, 70)).join(' | '));
const jsDur = [...js.matchAll(/(duration|setTimeout\([^,]+,)\s*:?\s*(\d{3,4})\b/g)].map((m) => m[0].slice(-40));
out.push(`INFO  timer and duration literals in scripts (each is a wait, not an animation): ${jsDur.join(' ; ')}`);

// ---- measured on the page
for (const [label, vp] of [['phone 375', { width: 375, height: 667 }], ['tablet 768', { width: 768, height: 1024 }], ['desktop 1440', { width: 1440, height: 900 }]]) {
  const phone = vp.width < 700;
  const ctx = await browser.newContext({ viewport: vp, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1200);
  await page.locator('#addBtn').scrollIntoViewIfNeeded(); await page.locator('#addBtn').click(); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const vis = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest('details:not([open]) > :not(summary)') && !e.closest('.hp, .sn-vh, [hidden], studio-badge');
    const small = new Map(), radii = new Map(), hues = new Map(), fams = new Set();
    const hue = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a = 1] = m.map(Number); if (a < 0.2) return null; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 26 || d / (mx || 1) < 0.22) return 'neutral'; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; return h < 12 || h >= 350 ? 'red' : h < 40 ? 'orange' : h < 70 ? 'yellow' : h < 170 ? 'green' : h < 255 ? 'blue' : 'violet'; };
    for (const e of document.querySelectorAll('body *')) {
      if (!vis(e)) continue;
      const cs = getComputedStyle(e);
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own) { const fs = parseFloat(cs.fontSize); if (fs < 11.99 && !e.closest('svg')) small.set(e.tagName + '.' + String(e.className).slice(0, 24), fs); fams.add(cs.fontFamily.split(',')[0].replace(/["']/g, '')); }
      for (const k of ['borderTopLeftRadius']) { const v = cs[k]; if (v !== '0px') radii.set(v, (radii.get(v) || 0) + 1); }
      for (const [k, v] of [['text', own ? cs.color : ''], ['bg', cs.backgroundColor], ['border', parseFloat(cs.borderTopWidth) ? cs.borderTopColor : '']]) { const h = v && hue(v); if (h && h !== 'neutral') hues.set(h, (hues.get(h) || '') + (hues.get(h)?.includes(k) ? '' : k + ' ')); }
    }
    const svgSmall = [...document.querySelectorAll('svg text')].filter(vis).map((t) => t.getBoundingClientRect().height / 1.2).filter((h) => h > 0 && h < 9.5).length;
    const tiny = [];
    for (const e of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=tab]')) {
      if (!vis(e) || e.tabIndex === -1 && !e.closest('.num__box')) continue;
      let box = e.getBoundingClientRect();
      if (e.matches('input[type=radio], input[type=checkbox]')) box = (e.closest('label') || e).getBoundingClientRect();
      // a control may sit inside a larger tap area (label, row link); use the tallest ancestor that is the same tap target
      const unit = e.closest('.num__box') && e.tagName === 'INPUT' ? e.nextElementSibling : null; // the unit is part of the field's target
      if (unit) { const ub = unit.getBoundingClientRect(); box = { width: box.width + ub.width, height: box.height }; }
      const lab = e.closest('label'); if (lab) { const lb = lab.getBoundingClientRect(); if (lb.height > box.height) box = lb; }
      const inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline';
      if (!inline && (box.height < 43.5 || box.width < 43.5) && box.width > 0) tiny.push(`${e.tagName}.${String(e.className).slice(0, 18)} "${(e.textContent || e.name || e.getAttribute('aria-label') || '').trim().slice(0, 16)}" ${Math.round(box.width)}x${Math.round(box.height)}`);
    }
    return { small: [...small], radii: [...radii], hues: [...hues], fams: [...fams], svgSmall, tiny: [...new Set(tiny)], overflow: document.documentElement.scrollWidth - innerWidth };
  });
  ok(`${label}: no text under 12 px`, r.small.length === 0, r.small.map((s) => s.join(' ')).join(' | '));
  ok(`${label}: drawing labels are at least about 10 px on screen`, r.svgSmall === 0, `${r.svgSmall} labels smaller`);
  ok(`${label}: zero radii (hard-edged), four at most`, r.radii.length <= 1, r.radii.map((s) => s.join(' x')).join(' | '));
  ok(`${label}: hues beyond the neutrals are blue, orange and error red only`, r.hues.every(([h]) => ['blue', 'orange', 'red'].includes(h)), r.hues.map((s) => s.join(': ')).join(' | '));
  ok(`${label}: two families plus a mono`, r.fams.length <= 3, r.fams.join(', '));
  if (vp.width < 1000) ok(`${label}: touch targets are 44 px (inline text links excepted)`, r.tiny.length === 0, r.tiny.slice(0, 8).join(' | ') + (r.tiny.length > 8 ? ` (+${r.tiny.length - 8})` : ''));
  ok(`${label}: no sideways scroll`, r.overflow <= 0, r.overflow);
  await ctx.close();
}

// ---- the 3D part is the same size whether the page loads at the top or part-way down the process
{
  const bbox = async (reloadMid) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
    await page.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} });
    await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(1500);
    const yEnd = await page.evaluate(() => { const s = document.querySelectorAll('.step')[3].getBoundingClientRect(); return Math.round(scrollY + s.top + s.height / 2 - innerHeight / 2); });
    if (reloadMid) { const s1 = await page.evaluate(() => { const s = document.querySelectorAll('.step')[0].getBoundingClientRect(); return Math.round(scrollY + s.top); }); await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), s1); await page.waitForTimeout(300); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500); }
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), yEnd); await page.waitForTimeout(1500);
    const box = await page.locator('#stageView').boundingBox();
    const png = await page.screenshot({ clip: box });
    const dims = await page.evaluate(() => { const c = document.querySelector('#stageView canvas'), h = document.querySelector('#stageView'); return [c.clientWidth, c.clientHeight, h.clientWidth, h.clientHeight, c.width / c.clientWidth].map((n) => Math.round(n * 100) / 100); });
    const b = await page.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let y = 60; y < c.height - 90; y += 2) for (let xx = 0; xx < c.width; xx += 2) { const i = (y * c.width + xx) * 4; if (d[i] > 120 && d[i + 1] > 120 && d[i + 2] > 120) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; } } return [x1 - x0, y1 - y0, c.width, c.height]; }, png.toString('base64'));
    await ctx.close();
    return { b, dims };
  };
  const a = await bbox(false), m = await bbox(true);
  ok('canvas matches its container and the pixel ratio is clamped', a.dims[0] === a.dims[2] && a.dims[1] === a.dims[3] && m.dims[0] === m.dims[2] && a.dims[4] <= 2, a.dims.join(',') + ' / ' + m.dims.join(','));
  ok('finished part is the same size loaded at the top or loaded mid-process, and sits inside the stage', Math.abs(a.b[0] - m.b[0]) < 12 && Math.abs(a.b[1] - m.b[1]) < 12 && a.b[0] < a.b[2] * 0.8 && a.b[1] < a.b[3] * 0.8, `top-load ${a.b.join('x')} mid-load ${m.b.join('x')}`);
}

console.log(out.join('\n'));
console.log(`\n${out.filter((l) => !l.startsWith('INFO')).length - fail} of ${out.filter((l) => !l.startsWith('INFO')).length} passed`);
await browser.close();
process.exit(fail ? 1 : 0);
