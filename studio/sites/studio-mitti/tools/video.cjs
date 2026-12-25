// Records the phone walkthrough (390x844) and the two final stills.
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');
const URL = process.env.MITTI_URL;
const OUT = '/home/user/my-portfolio/deliverables/screens/studio-mitti/';
const TMP = '/tmp/studio-build/mitti-video/';
fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
const hideBadge = () => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} };

(async () => {
  const browser = await chromium.launch();
  // stills
  for (const [name, w, h, mobile] of [['final-desktop.png', 1440, 900, false], ['final-phone.png', 390, 844, true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' }); await page.waitForTimeout(3000);
    await page.screenshot({ path: OUT + name });
    await ctx.close();
  }
  // walkthrough
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, recordVideo: { dir: TMP, size: { width: 390, height: 844 } } });
  await ctx.addInitScript(hideBadge);
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(URL, { waitUntil: 'load' });
  const glide = (y, ms) => page.evaluate(([y, ms]) => new Promise((done) => {
    const from = scrollY, t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / ms); const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; window.scrollTo({ top: from + (y - from) * e, behavior: 'instant' }); k < 1 ? requestAnimationFrame(step) : done(); };
    requestAnimationFrame(step);
  }), [y, ms]);
  const topOf = (sel, off = 0) => page.evaluate(([s, o]) => document.querySelector(s).getBoundingClientRect().top + scrollY + o, [sel, off]);
  await page.waitForTimeout(3200);                                   // the cover draws itself
  await glide(await topOf('.step[data-step="0"]', -520), 2200);      // into the section
  await page.waitForTimeout(500);
  await glide(await topOf('.step[data-step="5"]', -480), 9000);      // the house builds, layer by layer
  await page.waitForTimeout(700);
  // the sun slider
  const box = await page.locator('#sun-time').boundingBox();
  const cy = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.34, cy); await page.mouse.down();
  for (let i = 0; i <= 40; i++) { await page.mouse.move(box.x + box.width * (0.34 + 0.6 * i / 40), cy); await page.waitForTimeout(55); }
  await page.waitForTimeout(400);
  for (let i = 0; i <= 24; i++) { await page.mouse.move(box.x + box.width * (0.94 - 0.4 * i / 24), cy); await page.waitForTimeout(50); }
  await page.mouse.up(); await page.waitForTimeout(700);
  // the estimator
  await page.evaluate(() => window.scrollTo({ top: document.querySelector('#area').getBoundingClientRect().top + scrollY - 150, behavior: 'instant' }));
  await page.waitForTimeout(900);
  const ab = await page.locator('#area-range').boundingBox();
  const ay = ab.y + ab.height / 2;
  await page.mouse.move(ab.x + ab.width * 0.34, ay); await page.mouse.down();
  for (let i = 0; i <= 20; i++) { await page.mouse.move(ab.x + ab.width * (0.34 + 0.25 * i / 20), ay); await page.waitForTimeout(45); }
  await page.mouse.up(); await page.waitForTimeout(400);
  await page.locator('.seg__opt', { hasText: 'Renovation' }).tap(); await page.waitForTimeout(700);
  await glide(await topOf('#est-out', -80), 1400); await page.waitForTimeout(1600);
  // the brief
  await page.evaluate(() => window.scrollTo({ top: document.querySelector('#f-name').getBoundingClientRect().top + scrollY - 330, behavior: 'instant' }));
  await page.waitForTimeout(700);
  await page.locator('#f-name').pressSequentially('Ananya Rao', { delay: 45 });
  await page.fill('#f-email', 'ananya@example.com'); await page.waitForTimeout(250);
  await page.fill('#f-plot', 'Yelahanka, Bengaluru'); await page.selectOption('#f-start', { index: 2 }); await page.waitForTimeout(250);
  await glide(await topOf('#f-home', -200), 500);
  await page.fill('#f-home', 'Two adults, two children and a grandmother who wants her room on the ground floor, next to the courtyard.');
  await page.waitForTimeout(500);
  await glide(await topOf('#send', -520), 500);
  await page.locator('#send').tap(); await page.waitForTimeout(2200);
  await glide(await topOf('#brief', 240), 2000); await page.waitForTimeout(1500);
  console.log('recorded seconds:', ((Date.now() - t0) / 1000).toFixed(1));
  const video = page.video();
  await ctx.close();
  const src = await video.path();
  await browser.close();
  execFileSync('/usr/local/bin/ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease:flags=lanczos,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0xF2EFE8,fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', '-an', OUT + 'walkthrough.mp4']);
  console.log('walkthrough.mp4', (fs.statSync(OUT + 'walkthrough.mp4').size / 1e6).toFixed(2), 'MB');
})();
