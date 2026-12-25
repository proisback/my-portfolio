// Element screenshots of the drawing sheet and the 3D view for each preset and a few awkward parts.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.env.OUT || '/home/user/my-portfolio/deliverables/screens/vajra';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const w = Number(process.argv[2] || 1440);
const ctx = await browser.newContext({ viewport: { width: w, height: 1000 }, deviceScaleFactor: w < 700 ? 2 : 1 });
const page = await ctx.newPage();
await page.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} });
await page.goto('http://127.0.0.1:5917/sites/vajra/');
await page.waitForTimeout(1500);
const cases = { wn220: null, so340: null, bl165: null, wn530: null, thick: { type: 'wn', od: 300, bore: 60, pipe: 76, t: 120, bc: 240, n: 8, hole: 22 }, ff: { face: 'ff' } };
for (const [k, set] of Object.entries(cases)) {
  await page.evaluate(([k, set]) => {
    const f = document.querySelector('#cfg');
    if (!set) return document.querySelector(`[data-preset="${k}"]`).click();
    document.querySelector('[data-preset="wn220"]').click();
    for (const [n, v] of Object.entries(set)) { if (['type', 'face'].includes(n)) f.elements[n].value = v; else f.elements[n].value = v; }
    f.querySelector('#i-od').dispatchEvent(new Event('input', { bubbles: true }));
  }, [k, set]);
  await page.waitForTimeout(500);
  await (await page.$('#paper')).screenshot({ path: `${out}/r2-dwg-${w}-${k}.png` });
}
await browser.close();
