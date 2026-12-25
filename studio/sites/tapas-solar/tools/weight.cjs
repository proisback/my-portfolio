const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  let total = 0; const rows = [];
  p.on('response', async (r) => { try { const n = (await r.body()).length; total += n; rows.push([n, r.url().split('/').pop()]); } catch {} });
  await p.goto('http://127.0.0.1:5687/sites/tapas-solar/', { waitUntil: 'networkidle' });
  const before = total;
  await p.evaluate(() => document.querySelector('#sun-stage').scrollIntoView());
  await p.waitForTimeout(2500);
  console.log('first load bytes (uncompressed):', before, '| after 3D chunk:', total, '| requests:', rows.length);
  console.log(rows.sort((a, c) => c[0] - a[0]).map((r) => r.join(' ')).join('\n'));
  await b.close();
})();
