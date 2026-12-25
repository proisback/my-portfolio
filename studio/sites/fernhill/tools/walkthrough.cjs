// Records the phone walkthrough: opening, the essay chart scrubbed by scroll, the planner used,
// the fee table, the call form sent. Writes a .webm, then converts it with ffmpeg.
// Playwright records video at CSS pixel size whatever the device scale factor (a 780 by 1688 request
// gave a 390 by 844 picture in a grey frame), so the recording is 390 by 844 and ffmpeg enlarges it.
//   URL=http://127.0.0.1:PORT/sites/fernhill/ node sites/fernhill/tools/walkthrough.cjs
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const OUT = '/home/user/my-portfolio/deliverables/screens/fernhill/';
const TMP = '/tmp/studio-build/fernhill-video';
const URL = process.env.URL;
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, recordVideo: { dir: TMP, size: { width: 390, height: 844 } } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch (e) {} });
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('html[data-planner="ready"]');
  const loaded = Date.now() - t0;
  const glide = (to, ms) => page.evaluate(([to, ms]) => new Promise((done) => {
    const from = scrollY; const start = performance.now();
    const target = typeof to === 'number' ? to : (() => { const n = document.querySelector(to.sel); return n.getBoundingClientRect().top + scrollY - innerHeight * to.frac; })();
    const step = (now) => { const k = Math.min(1, (now - start) / ms); const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; scrollTo({ top: from + (target - from) * e, behavior: 'instant' }); if (k < 1) requestAnimationFrame(step); else done(); };
    requestAnimationFrame(step);
  }), [to, ms]);
  const hold = (ms) => page.waitForTimeout(ms);

  await hold(1900);                                                   // opening line draws
  await glide({ sel: '.passage[data-state="0"]', frac: 0.6 }, 1500); await hold(500);
  for (const s of [1, 2, 3, 4, 5]) { await glide({ sel: `.passage[data-state="${s}"]`, frac: 0.6 }, 1700); await hold(750); }
  await hold(400);
  await page.tap('[data-studio-nav] a[href="#planner"]'); await hold(1500);
  await glide({ sel: '.goals', frac: 0.3 }, 600);
  await page.tap('input[name="goal"][value="education"]', { force: true }); await hold(1100);
  await page.tap('[data-key="years"] .stepper__btn[data-dir="1"]'); await hold(350);
  await page.tap('[data-key="years"] .stepper__btn[data-dir="1"]'); await hold(700);
  await glide({ sel: '#planner-results', frac: 0.12 }, 1100); await hold(1500);
  await glide({ sel: '.fees__table', frac: 0.1 }, 1400); await hold(2300);
  await page.tap('[data-studio-nav] a[href="#call"]'); await hold(1300);
  await glide({ sel: '#call-form', frac: 0.08 }, 600);
  await page.locator('#c-name').pressSequentially('Ananya Rao', { delay: 45 });
  await page.locator('#c-email').pressSequentially('ananya@example.com', { delay: 30 });
  await page.selectOption('#c-prof', { label: 'Doctor, own practice' }); await hold(250);
  await glide({ sel: '#c-t1', frac: 0.3 }, 500);
  await page.selectOption('#c-t1', { label: 'Weekday, 6 to 8 pm' }); await hold(200);
  await page.selectOption('#c-t2', { label: 'Saturday, 10 am to 1 pm' }); await hold(350);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.tap('#call-submit');
  await page.waitForSelector('#sent.is-shown'); await hold(500);
  await glide({ sel: '#sent', frac: 0.1 }, 700); await hold(2600);
  const total = Date.now() - t0;
  const video = page.video();
  await ctx.close(); await browser.close();
  const webm = await video.path();
  const start = Math.max(0, loaded / 1000 - 0.2);
  const mp4 = path.join(OUT, 'walkthrough.mp4');
  execFileSync('/usr/local/bin/ffmpeg', ['-y', '-loglevel', 'error', '-ss', start.toFixed(2), '-i', webm, '-vf', 'scale=-2:1920:flags=lanczos,pad=1080:1920:(ow-iw)/2:0:color=0xF6F3EC,setsar=1,fps=30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4]);
  console.log('recorded', (total / 1000).toFixed(1), 's; load', loaded, 'ms; wrote', mp4, fs.statSync(mp4).size, 'bytes');
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
