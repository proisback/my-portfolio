// usage: node video.cjs [baseURL]  -> records the phone walkthrough, converts it with ffmpeg, saves the two final stills
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const URL = process.argv[2] || 'http://127.0.0.1:5733/sites/aangan-27/';
const OUT = '/home/user/my-portfolio/deliverables/screens/aangan-27';
const TMP = path.join(__dirname, '.video');
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // stills first, with the demo tag showing as visitors see it
  for (const [name, vp, m] of [['final-desktop', { width: 1440, height: 900 }, false], ['final-phone', { width: 390, height: 844 }, true]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: m ? 2 : 1, hasTouch: m, isMobile: m });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    await ctx.close();
  }
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    recordVideo: { dir: TMP, size: { width: 390, height: 844 } }, // the screencast is in CSS pixels; ffmpeg scales it up
  });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'networkidle' });
  const loaded = (Date.now() - t0) / 1000;
  const wait = (ms) => page.waitForTimeout(ms);
  // an eased scroll driven frame by frame, so the light change is seen the way a thumb would scroll it
  const glide = (target, ms) => page.evaluate(([sel, off, ms]) => new Promise((done) => {
    const el = typeof sel === 'string' ? document.querySelector(sel) : null;
    const to = el ? el.getBoundingClientRect().top + scrollY + off : sel;
    const from = scrollY; const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms); const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      window.scrollTo({ top: from + (to - from) * e, behavior: 'instant' });
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  }), target);
  await wait(2000);                                   // the tower in afternoon light
  await glide(['#plot', -300, 3200]); await wait(700);
  await glide(['#floors', -372, 4600]); await wait(1200); // sunset, then the lights come on
  // lift floors with the scrubber
  await page.focus('#scrub');
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowUp'); await wait(480); }
  await wait(700);
  await glide(['.floor', -390, 1200]); await wait(900);
  await glide(['#homes', -400, 1000]); await wait(500);
  await page.locator('.home-row__btn:not([disabled])').first().tap();
  await wait(1700);                                   // the sheet at half height, the home lit above it
  await page.evaluate(() => document.getElementById('sheet-inner').scrollTo({ top: 300, behavior: 'smooth' })); await wait(1800);
  await page.evaluate(() => document.getElementById('sheet-inner').scrollTo({ top: 1250, behavior: 'smooth' })); await wait(1700);
  await page.evaluate(() => document.getElementById('sheet-inner').scrollTo({ top: 99999, behavior: 'smooth' })); await wait(1500);
  await page.locator('#sheet-cta').tap();
  await wait(1600);
  await page.locator('#v-next').tap(); await wait(700);
  await page.locator('#v-days .chip').nth(2).tap(); await wait(450);
  await page.locator('.chip:has(input[name="slot"])').nth(3).tap(); await wait(700);
  await page.locator('#v-next').tap(); await wait(600);
  await page.locator('#v-name').tap();
  await page.keyboard.type('Meera Kulkarni', { delay: 55 });
  await page.locator('#v-mobile').tap();
  await page.keyboard.type('98200 12345', { delay: 60 });
  await wait(400);
  await page.locator('#v-submit').tap();
  await wait(1800);
  await glide(['#visit-wrap', -20, 600]);
  await wait(2300);                                   // the confirmation, with the next step
  const total = (Date.now() - t0) / 1000;
  const video = page.video();
  await ctx.close();
  const raw = await video.path();
  await browser.close();
  const out = `${OUT}/walkthrough.mp4`;
  execFileSync('/usr/local/bin/ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.max(0, loaded - 0.3).toFixed(2)), '-i', raw,
    '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease:flags=lanczos,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x10191c,fps=30',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out]);
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(JSON.stringify({ out, seconds: +(total - loaded + 0.3).toFixed(1), bytes: fs.statSync(out).size, errors }));
})();
