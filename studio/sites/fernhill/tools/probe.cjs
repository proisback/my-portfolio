const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); await p.goto(process.env.URL, { waitUntil: 'load' });
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push({ t: f.metadata.timestamp, n: f.data.length, w: f.metadata.deviceWidth, h: f.metadata.deviceHeight, data: frames.length === 3 ? f.data : null }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
  await p.evaluate(() => new Promise((done) => { const s = performance.now(); const step = (n) => { scrollTo({ top: (n - s) * 0.8, behavior: 'instant' }); if (n - s < 2000) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); }));
  await cdp.send('Page.stopScreencast');
  const f = frames.find((x) => x.data); fs.writeFileSync('/tmp/studio-build/fernhill-video/f.jpg', Buffer.from(f.data, 'base64'));
  console.log(frames.length, 'frames in 2 s', frames[1].w, frames[1].h);
  await b.close();
})();
