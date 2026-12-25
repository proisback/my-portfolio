// Records the phone walkthrough and the two final screenshots. Run: node tools/walkthrough.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/vajra';
const TMP = '/tmp/claude-0/s/853183720250/scratchpad/vajra-video';
fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
const URL = 'http://127.0.0.1:5917/sites/vajra/';
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args });
const hide = () => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} };
// final screenshots
for (const [name, vp, dsf] of [['final-desktop', { width: 1440, height: 900 }, 1], ['final-phone', { width: 390, height: 844 }, 2]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dsf, isMobile: vp.width < 700, hasTouch: vp.width < 700 });
  const p = await ctx.newPage(); await p.addInitScript(hide);
  await p.goto(URL, { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}/${name}.png` }); await ctx.close();
}
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, recordVideo: { dir: TMP, size: { width: 390, height: 844 } } });
const page = await ctx.newPage(); await page.addInitScript(hide);
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(2200);
const glide = async (to, ms) => { await page.evaluate(async ([to, ms]) => { const from = scrollY, t0 = performance.now(); document.documentElement.style.scrollBehavior = 'auto'; await new Promise((res) => { const step = (t) => { const k = Math.min(1, (t - t0) / ms); scrollTo(0, from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)); k < 1 ? requestAnimationFrame(step) : res(); }; requestAnimationFrame(step); }); document.documentElement.style.removeProperty('scroll-behavior'); }, [to, ms]); };
const yOf = (sel, off = 0) => page.evaluate(([s, o]) => Math.round(scrollY + document.querySelector(s).getBoundingClientRect().top + o), [sel, off]);
// signature moment: billet to finished flange
const pEnd = await page.evaluate(() => { const s = document.querySelectorAll('.step'); const r = s[3].getBoundingClientRect(); return Math.round(scrollY + r.top - innerHeight * 0.5); });
await glide(await yOf('#process', -60), 1200); await page.waitForTimeout(400);
await glide(pEnd, 8500); await page.waitForTimeout(1000);
// the tool
await glide(await yOf('#cfg', -60), 1400); await page.waitForTimeout(700);
await page.tap('[data-preset="so340"]'); await page.waitForTimeout(1300);
await page.tap('[data-preset="wn220"]'); await page.waitForTimeout(900);
await glide(await yOf('.num[data-field="od"]', -420), 700);
const plus = page.locator('.num[data-field="od"] button[data-step="1"]');
for (let i = 0; i < 5; i++) { await plus.tap(); await page.waitForTimeout(220); }
await page.waitForTimeout(700);
await page.tap('#barAdd'); await page.waitForTimeout(1100);
await glide(await yOf('#res', -70), 1100); await page.waitForTimeout(900);
await page.evaluate(() => document.querySelector('#listBtn').scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(300);
await page.tap('#listBtn'); await page.waitForTimeout(1600);
await page.locator('#listSheet .btn--primary, #listSheet a.btn').first().tap(); await page.waitForTimeout(1200);
// the request
await page.evaluate(() => document.querySelector('#rfq').scrollIntoView({ block: 'start', behavior: 'instant' })); await page.waitForTimeout(500);
const type = async (sel, text) => { await page.locator(sel).scrollIntoViewIfNeeded(); await page.locator(sel).pressSequentially(text, { delay: 18 }); };
await type('#r-company', 'Gulf Flow Controls'); await type('#r-name', 'Sara Haddad'); await type('#r-email', 'sara@gulfflow.example');
await page.selectOption('#r-inco', 'FOB'); await type('#r-country', 'UAE'); await type('#r-port', 'Jebel Ali');
await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(300);
await page.evaluate(() => document.querySelector('#sendBtn').scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(600);
await page.tap('#sendBtn'); await page.waitForTimeout(1600);
await page.evaluate(() => document.querySelector('#done').scrollIntoView({ block: 'start', behavior: 'instant' })); await page.waitForTimeout(2600);
const secs = (Date.now() - t0) / 1000;
const done = await page.locator('#done').isVisible();
await ctx.close(); await browser.close();
const webm = fs.readdirSync(TMP).find((f) => f.endsWith('.webm'));
execFileSync('/usr/local/bin/ffmpeg', ['-y', '-loglevel', 'error', '-i', `${TMP}/${webm}`, '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease:flags=lanczos,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x111417,fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', '-an', `${OUT}/walkthrough.mp4`]);
console.log(`recorded ${secs.toFixed(1)} s, success shown: ${done}, errors: ${errs.length ? errs.join('|') : 'none'}, mp4 ${(fs.statSync(`${OUT}/walkthrough.mp4`).size / 1e6).toFixed(2)} MB`);
