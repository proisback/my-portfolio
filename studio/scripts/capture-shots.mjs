// Captures the screenshot pairs shown on the showcase page.
//
//   node scripts/capture-shots.mjs                 all six demos
//   node scripts/capture-shots.mjs vajra fernhill  only these
//   BASE=http://127.0.0.1:4180 node scripts/capture-shots.mjs   against a preview build
//
// For each slug it opens <BASE>/sites/<slug>/, waits for fonts and for the
// scene to settle, and writes public/shots/<slug>-desktop.webp (1440x900
// viewport, top of the page, saved 1200x750) and <slug>-phone.webp (390x844
// at 2x, scrolled to the demo's working tool, saved 520x1125). The two
// captures show different things on purpose: the page, and the tool.
// Every file is kept under 150 KB. A demo that does not load is skipped and
// its old capture, if any, is left alone.

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'shots');
const BASE = (process.env.BASE || 'http://127.0.0.1:5180').replace(/\/$/, '');
const ALL = ['aangan-27', 'tapas-solar', 'fernhill', 'studio-mitti', 'vajra', 'hundred-ridges'];
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const MAX_BYTES = 150 * 1024;
// Where each demo's working tool starts. If a section is renamed the phone
// capture falls back to the top of the page and the report says so.
const TOOL = {
  'aangan-27': '#floors',
  'tapas-solar': '#estimate',
  fernhill: '#planner',
  'studio-mitti': '#estimate',
  vajra: '#configure',
  'hundred-ridges': '#match',
};
const SETTLE_MS = Number(process.env.SETTLE_MS || 3500);

const VIEWS = [
  { name: 'desktop', outWidth: 1200, context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
  { name: 'phone', outWidth: 520, tool: true, context: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
];

function toWebp(png, webp, width) {
  for (const quality of [80, 72, 64, 56, 48, 40, 32]) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', `scale=${width}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '6', webp]);
    const size = statSync(webp).size;
    if (size <= MAX_BYTES) return { size, quality };
  }
  return { size: statSync(webp).size, quality: 32 };
}

mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'shots-'));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = [];

try {
  for (const slug of slugs) {
    for (const view of VIEWS) {
      const context = await browser.newContext(view.context);
      // The captures show the demo itself, so the "Demo site" tag is switched off.
      await context.addInitScript(() => { try { sessionStorage.setItem('studio-badge-hidden', '1'); } catch {} });
      const page = await context.newPage();
      const label = `${slug} ${view.name}`;
      try {
        const png = join(tmp, `${slug}-${view.name}.png`);
        let note = '';
        // Two tries: a dev server can reload the page under us while it is being edited.
        for (let attempt = 1; ; attempt += 1) {
          try {
            const res = await page.goto(`${BASE}/sites/${slug}/`, { waitUntil: 'load', timeout: 30000 });
            if (!res || !res.ok()) throw new Error(`HTTP ${res ? res.status() : 'no response'}`);
            const words = await page.evaluate(() => document.body.innerText.trim().length);
            if (words < 200) throw new Error('page is nearly empty, not built yet');
            await page.evaluate(() => document.fonts.ready);
            await page.waitForTimeout(SETTLE_MS);
            if (await page.evaluate(() => Boolean(document.querySelector('vite-error-overlay')))) throw new Error('dev server error overlay is showing, site is mid-edit');
            if (view.tool) {
              const found = await page.evaluate((sel) => {
                const el = sel && document.querySelector(sel);
                if (!el) return false;
                const y = el.getBoundingClientRect().top + window.scrollY - 12;
                window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
                return true;
              }, TOOL[slug]);
              note = found ? `  at ${TOOL[slug]}` : '  tool section not found, top of page instead';
              if (found) await page.waitForTimeout(1800);
            }
            // Let anything still moving (a bar settling, a scene easing in) finish before the picture is taken.
            await page.evaluate(() => Promise.race([
              Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))),
              new Promise((done) => setTimeout(done, 4000)),
            ]));
            await page.waitForTimeout(300);
            await page.screenshot({ path: png });
            break;
          } catch (err) {
            if (attempt >= 2) throw err;
          }
        }
        const webp = join(OUT, `${slug}-${view.name}.webp`);
        const { size, quality } = toWebp(png, webp, view.outWidth);
        report.push(`ok    ${label.padEnd(26)} ${(size / 1024).toFixed(0).padStart(4)} KB  q${quality}${note}`);
      } catch (err) {
        report.push(`skip  ${label.padEnd(26)} ${String(err.message).split('\n')[0]}`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}

console.log(report.join('\n'));
if (report.some((line) => line.startsWith('skip'))) process.exitCode = 1;
