// Phone walkthrough for the showcase. usage: node video.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');
const OUT = '/home/user/my-portfolio/deliverables/screens/showcase';
const TMP = '/tmp/claude-0/s/853183720250/scratchpad/video';
const URL = 'http://127.0.0.1:5180/';
const isoIn = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'], recordVideo: { dir: TMP, size: { width: 390, height: 844 } } });
  await ctx.addInitScript(() => {
    try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {}
    // A dot where each tap lands, so the recording shows what was pressed. Recording only.
    addEventListener('pointerdown', (e) => {
      const d = document.createElement('div');
      d.style.cssText = `position:fixed;z-index:2147483647;left:${e.clientX - 18}px;top:${e.clientY - 18}px;width:36px;height:36px;border-radius:50%;background:rgba(31,26,29,.28);border:2px solid rgba(253,251,244,.9);pointer-events:none;transition:opacity .35s, transform .35s;`;
      (document.querySelector('dialog[open]') || document.body).append(d);
      requestAnimationFrame(() => { d.style.opacity = '0'; d.style.transform = 'scale(1.5)'; });
      setTimeout(() => d.remove(), 420);
    }, true);
    window.__glide = (to, ms) => new Promise((res) => {
      const from = scrollY, t0 = performance.now();
      const step = (t) => { const p = Math.min(1, (t - t0) / ms); const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; scrollTo(0, from + (to - from) * e); p < 1 ? requestAnimationFrame(step) : res(); };
      requestAnimationFrame(step);
    });
  });
  const page = await ctx.newPage();
  await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export {}' }));
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('rp')?.dataset.ready === '1');
  await page.evaluate(() => document.fonts.ready);
  const startAt = (Date.now() - t0) / 1000;
  const yOf = (sel, off = 0) => page.evaluate(([s, o]) => document.querySelector(s).getBoundingClientRect().top + scrollY + o, [sel, off]);
  const glide = (y, ms) => page.evaluate(([y, ms]) => window.__glide(y, ms), [y, ms]);
  const tap = async (sel) => { const b = await page.locator(sel).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };

  await page.waitForTimeout(1800);                                   // the claim and the first capture
  await glide(await yOf('.board', -90), 1700); await page.waitForTimeout(900);   // the departures board
  await glide(await yOf('#ch-01 .shots', -700), 1500);
  await glide(await yOf('#ch-01 .shots', -150), 2600); await page.waitForTimeout(700);  // signature: blueprint to colour
  await glide(await yOf('#ch-02 .shots', -640), 1800);
  await glide(await yOf('#ch-02 .shots', -120), 2400); await page.waitForTimeout(500);
  await glide(await yOf('#ch-03 .shots', -200), 2600); await page.waitForTimeout(500);
  // to the planner by the nav
  await tap('[data-studio-nav] a[href="#planner"]'); await page.waitForTimeout(1500);
  await glide(await yOf('#rp', -70), 700); await page.waitForTimeout(400);
  await tap('input[name="kind"][value="design"] + span'); await page.waitForTimeout(650);
  await glide(await yOf('input[name="goal"]', -260), 800);
  await tap('input[name="goal"][value="Enquiries"] + span'); await page.waitForTimeout(650);
  await glide(await yOf('input[name="tool"]', -230), 800);
  await tap('input[name="tool"][value="calculator"] + span'); await page.waitForTimeout(650);
  await glide(await yOf('input[name="size"]', -230), 800);
  await tap('input[name="size"][value="five"] + span'); await page.waitForTimeout(650);
  await glide(await yOf('#rp-date', -200), 800);
  await page.locator('#rp-date').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, isoIn(42));
  await page.waitForTimeout(1900);                                   // the runway verdict and week chart
  await tap('#bar-open'); await page.waitForTimeout(2200);           // the brief, in the sheet
  await tap('#brief-sheet #brief-copy'); await page.waitForTimeout(2600);  // success state
  const total = (Date.now() - t0) / 1000;
  await page.screenshot({ path: `${OUT}/r2-video-last-frame.png` });
  await ctx.close(); await browser.close();
  const webm = fs.readdirSync(TMP).find((f) => f.endsWith('.webm'));
  const dur = total - startAt;
  execFileSync('/usr/local/bin/ffmpeg', ['-y', '-loglevel', 'error', '-ss', startAt.toFixed(2), '-i', `${TMP}/${webm}`, '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease:flags=lanczos,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0xF5EFE1,fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', '-an', `${OUT}/walkthrough.mp4`]);
  console.log('recorded', dur.toFixed(1), 's; trimmed first', startAt.toFixed(1), 's');
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
