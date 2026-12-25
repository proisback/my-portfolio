// Usage: node contact-sheet.cjs <out.png> <cols> <thumbWidth> <img1> <img2> ...
const { chromium } = require('playwright');
(async () => {
  const [out, cols, tw, ...imgs] = process.argv.slice(2);
  const html = `<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${tw}px);gap:8px;padding:8px">` +
    imgs.map(i => `<img src="file://${i}" style="width:${tw}px;display:block">`).join('') + '</body>';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: cols * (Number(tw) + 8) + 8, height: 800 } });
  const tmp = out + '.html'; require('fs').writeFileSync(tmp, html); await p.goto('file://' + require('path').resolve(tmp)); await p.waitForTimeout(800);
  await p.screenshot({ path: out, fullPage: true }); require('fs').unlinkSync(tmp);
  await b.close();
})();
