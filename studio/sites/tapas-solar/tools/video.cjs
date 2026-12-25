// Walkthrough recording at phone size. Writes tools/out/video/*.webm, then ffmpeg makes the mp4.
const { chromium } = require('playwright');
const fs = require('fs');
const dir = __dirname + '/out/video';
fs.rmSync(dir, { recursive: true, force: true });
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, recordVideo: { dir, size: { width: 390, height: 844 } } });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} });
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto('http://127.0.0.1:5687/sites/tapas-solar/', { waitUntil: 'networkidle' });
  const wait = (ms) => page.waitForTimeout(ms);
  const glide = (sel, off, ms) => page.evaluate(([sel, off, ms]) => new Promise((done) => {
    const from = scrollY; const to = document.querySelector(sel).getBoundingClientRect().top + scrollY - off; const t = performance.now();
    const step = (now) => { const p = Math.min(1, (now - t) / ms); const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; scrollTo(0, from + (to - from) * e); if (p < 1) requestAnimationFrame(step); else done(); };
    requestAnimationFrame(step);
  }), [sel, off, ms]);
  await wait(900);
  // two numbers in, one figure out
  await glide('.hero-slab', 60, 1100); await wait(500);
  await glide('#q-bill', 330, 900);
  await page.locator('#q-bill').tap(); await wait(300); await page.keyboard.press('Control+A'); await page.keyboard.type('72000', { delay: 90 }); await wait(500);
  await page.locator('#q-bill').blur();
  await glide('.hero-slab', 60, 700); await wait(900);
  // the sun crosses the roof as the page scrolls
  await glide('#sun-stage', 420, 1200); await wait(300);
  await glide('#sun-stage', 66, 4400); await wait(500);
  // take the controls: December, then drag the model through the afternoon
  await page.selectOption('#sun-month-exact', '11'); await wait(700);
  const box = await page.locator('#sun-canvas').boundingBox();
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5); await page.mouse.down();
  for (let i = 1; i <= 30; i += 1) { await page.mouse.move(box.x + box.width * (0.7 - i * 0.017), box.y + box.height * 0.5); await wait(40); }
  await page.mouse.up(); await wait(500);
  // the estimate
  await glide('#estimate', 56, 1100); await wait(400);
  await glide('#bill', 260, 900);
  for (let i = 0; i < 3; i += 1) { await page.locator('[data-step="bill"][data-dir="1"]').tap(); await wait(260); }
  await wait(300);
  await glide('#assumptions', 420, 1100);
  await page.locator('#assumptions summary').tap(); await wait(800);
  await page.locator('#a-genPerKw').tap(); await wait(250); await page.keyboard.press('Control+A'); await page.keyboard.type('4.4', { delay: 120 }); await wait(800);
  await page.locator('#assume-sheet .pk-x').tap(); await wait(600);
  await glide('#results', 120, 1100); await wait(1100);
  // survey request
  await glide('#survey-form', 110, 1400); await wait(300);
  await page.locator('#f-name').tap(); await page.keyboard.type('Anjali Kulkarni', { delay: 32 });
  await page.selectOption('#f-role', { index: 1 });
  await page.locator('#f-phone').tap(); await page.keyboard.type('98220 12345', { delay: 32 });
  await glide('#f-org', 200, 500);
  await page.locator('#f-org').tap(); await page.keyboard.type('Sahyadri Heights CHS', { delay: 30 });
  await page.locator('#f-pin').tap(); await page.keyboard.type('411018', { delay: 45 });
  await page.locator('#f-pin').blur();
  await glide('#f-send', 520, 700);
  await page.locator('#f-send').tap(); await wait(1500);
  await glide('#confirm', 70, 800); await wait(1900);
  console.log('seconds', ((Date.now() - t0) / 1000).toFixed(1));
  console.log(await page.evaluate(() => [document.querySelector('#bill').value, document.querySelector('#a-genPerKw').value, document.querySelector('[data-cap="estimate"]').textContent].join(' | ')));
  await ctx.close(); await browser.close();
  console.log(fs.readdirSync(dir).join(','));
})();
