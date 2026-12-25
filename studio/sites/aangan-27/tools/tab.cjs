const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:5391/sites/aangan-27/', { waitUntil: 'networkidle' });
  const seen = [];
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(450);
    seen.push(await page.evaluate(() => { const a = document.activeElement; return (a.id || a.className || a.tagName).toString().slice(0, 20); }));
  }
  console.log(seen.join(' > '));
  await browser.close();
})();
