const { chromium } = require('playwright');
const OUT = '/home/user/my-portfolio/deliverables/screens/aangan-27/';
const URL = 'http://127.0.0.1:5733/sites/aangan-27/?fail';
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: name === 'mobile' ? 2 : 1 });
    const errors = [];
    page.on('console', (x) => { if (x.type() === 'error') errors.push(x.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.locator('#visit').scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    // keyboard only from here
    await page.focus('#v-floor');
    const res = { name };
    await page.click('#v-next');
    await page.locator('#v-days .chip').nth(1).click();
    await page.locator('.chip:has(input[name="slot"])').nth(0).click();
    await page.click('#v-next');
    await page.fill('#v-name', 'Meera Kulkarni');
    await page.fill('#v-mobile', '9820012345');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    res.busy = await page.locator('#v-submit').getAttribute('aria-busy');
    res.disabledWhileSending = await page.locator('#v-submit').isDisabled();
    await page.waitForTimeout(3300);
    res.fail = (await page.locator('#visit-fail').innerText()).replace(/\s+/g, ' ');
    res.failVisible = await page.locator('#visit-fail').isVisible();
    res.nameKept = await page.inputValue('#v-name');
    res.doneVisible = await page.locator('#visit-done').isVisible();
    await page.locator('#visit-fail').scrollIntoViewIfNeeded();
    await page.screenshot({ path: OUT + name + '-13-form-send-failed.png' });
    res.errors = errors;
    console.log(JSON.stringify(res));
    await page.close();
  }
  // keyboard-only pass on desktop: tab order reaches the scrubber, rows and sheet
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:5733/sites/aangan-27/', { waitUntil: 'networkidle' });
  const seen = [];
  for (let i = 0; i < 26; i++) {
    await page.keyboard.press('Tab');
    seen.push(await page.evaluate(() => { const a = document.activeElement; return (a.id || a.className || a.tagName).toString().slice(0, 28); }));
  }
  console.log('tab order', seen.join(' > '));
  await page.focus('#scrub');
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
  const f = await page.textContent('#floor-n');
  await page.locator('.home-row__btn:not([disabled])').first().focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  const inSheet = await page.evaluate(() => document.getElementById('sheet').contains(document.activeElement));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const back = await page.evaluate(() => document.activeElement.className);
  console.log(JSON.stringify({ floorAfterTwoArrowUp: f.trim(), focusMovedIntoSheet: inSheet, focusAfterEsc: back }));
  await browser.close();
})();
