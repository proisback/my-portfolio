// Cross-site smoke test and accessibility scan for a served build.
// Usage: node tools/smoke-all.cjs <baseUrl> <outDir> [axePath]
//   baseUrl e.g. http://127.0.0.1:4180/   (vite preview of studio/dist)
// For the showcase and each site, at 1440x900 and 390x844: page errors, console
// errors, failed and external requests, horizontal overflow, h1 count, demo tab,
// navigation kit, links without a target, images without alt text, then axe-core
// (WCAG 2 A and AA rules) if a path to axe.min.js is given. Also loads each page
// once with JavaScript off and once with reduced motion. Writes report.json and
// one screenshot per page and width.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [base, outDir, axePath] = process.argv.slice(2);
if (!base || !outDir) { console.error('usage: smoke-all.cjs <baseUrl> <outDir> [axePath]'); process.exit(1); }
const PAGES = ['', 'sites/aangan-27/', 'sites/tapas-solar/', 'sites/fernhill/', 'sites/studio-mitti/', 'sites/vajra/', 'sites/hundred-ridges/'];
const SIZES = [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }];
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const axeSrc = axePath ? fs.readFileSync(axePath, 'utf8') : null;
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const report = [];
  for (const p of PAGES) {
    const slug = p ? p.split('/')[1] : 'showcase';
    for (const size of SIZES) {
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.name === 'phone', isMobile: size.name === 'phone' });
      const page = await ctx.newPage();
      const row = { slug, size: size.name, pageErrors: [], consoleErrors: [], failed: [], external: [] };
      page.on('pageerror', (e) => row.pageErrors.push(String(e).slice(0, 200)));
      page.on('console', (m) => m.type() === 'error' && row.consoleErrors.push(m.text().slice(0, 200)));
      page.on('requestfailed', (r) => row.failed.push(r.url().slice(0, 160)));
      page.on('request', (r) => { const u = r.url(); if (!u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:')) row.external.push(u.slice(0, 160)); });
      try {
      const res = await page.goto(base + p, { waitUntil: 'load' });
      row.status = res && res.status();
      await page.waitForTimeout(2500);
      // scroll through the page so lazy parts load, then return to the top
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < h; y += size.height) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(120); }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(600);
      Object.assign(row, await page.evaluate(() => ({
        title: document.title,
        height: document.documentElement.scrollHeight,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        h1: document.querySelectorAll('h1').length,
        badge: !!document.querySelector('studio-badge'),
        navKit: !!document.querySelector('[data-studio-nav]'),
        deadLinks: [...document.querySelectorAll('a')].filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length,
        imgNoAlt: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length,
        emDashes: (document.body.innerText.match(/\u2014/g) || []).length,
        canvases: document.querySelectorAll('canvas').length,
      })));
      if (axeSrc) {
        await page.evaluate(axeSrc);
        const res2 = await page.evaluate(async () => {
          const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
          return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0] && v.nodes[0].target.join(' ').slice(0, 120) }));
        });
        row.axe = res2;
      }
      await page.screenshot({ path: path.join(outDir, `${slug}-${size.name}.png`) });
      } catch (e) { row.runError = String(e).slice(0, 200); }
      await ctx.close();
      report.push(row);
    }
    // JavaScript off: is there readable text and a usable form?
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
      const page = await ctx.newPage();
      await page.goto(base + p, { waitUntil: 'load' });
      const info = await page.evaluate(() => ({ words: document.body.innerText.trim().split(/\s+/).length, forms: document.querySelectorAll('form').length, h1Visible: !!document.querySelector('h1') && document.querySelector('h1').getBoundingClientRect().height > 0 }));
      await page.screenshot({ path: path.join(outDir, `${slug}-nojs.png`) });
      report.push({ slug, size: 'no-js', ...info });
      await ctx.close();
    }
    // Reduced motion: any errors?
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
      await page.goto(base + p, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(outDir, `${slug}-reduced.png`) });
      report.push({ slug, size: 'reduced-motion', pageErrors: errs });
      await ctx.close();
    }
  }
  await browser.close();
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
  for (const r of report) {
    if (r.size === 'no-js') { console.log(`${r.slug.padEnd(15)} no-js    words ${r.words} forms ${r.forms} h1 ${r.h1Visible}`); continue; }
    if (r.size === 'reduced-motion') { console.log(`${r.slug.padEnd(15)} reduced  errors ${r.pageErrors.length}`); continue; }
    if (r.runError) { console.log(`${r.slug.padEnd(15)} ${r.size.padEnd(8)} RUN ERROR ${r.runError}`); continue; }
    const axe = r.axe ? ` axe ${r.axe.length} rules (${r.axe.map((v) => `${v.id}:${v.nodes}`).join(', ').slice(0, 160)})` : '';
    console.log(`${r.slug.padEnd(15)} ${r.size.padEnd(8)} status ${r.status} errs ${r.pageErrors.length}/${r.consoleErrors.length} failed ${r.failed.length} external ${r.external.length} overflowX ${r.overflowX} h1 ${r.h1} badge ${r.badge} nav ${r.navKit} dead ${r.deadLinks} emdash ${r.emDashes}${axe}`);
  }
})();
