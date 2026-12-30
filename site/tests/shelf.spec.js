// The bookshelf: 50 books on three shelves, the 3D book, and its fallbacks.
import { readFileSync } from 'node:fs';
import { test, expect, only } from './fixtures.js';

const BOOKS = JSON.parse(readFileSync(new URL('../src/shelf/books.json', import.meta.url), 'utf8'));
const where = (page) => page.locator('.rm-where');
const title = (b) => b.h1.replace(/<br\s*\/?>/g, ' ');

async function openBook(page, slug) {
  await page.goto('case-studies/', { waitUntil: 'load' });
  await page.locator(`.sh-book[data-slug="${slug}"]`).scrollIntoViewIfNeeded();
  await page.locator(`.sh-book[data-slug="${slug}"]`).click();
  await expect(where(page)).toContainText('Page 1 of', { timeout: 15_000 });
  await expect(page.locator('.leaf')).toHaveCount(0);
}

test('the shelf holds all 50 books, each a working link', async ({ page, request, errors }, info) => {
  await page.goto('case-studies/', { waitUntil: 'load' });
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.sh-row')).toHaveCount(3);
  const links = await page.$$eval('.sh-book', (as) => as.map((a) => a.getAttribute('href')));
  expect(new Set(links).size).toBe(BOOKS.length);
  expect(BOOKS.length).toBe(50);
  if (info.project.name === 'desktop') {
    const wanted = BOOKS.flatMap((b) => ['', 'cover.webp', 'a.webp', 'b.webp', 'card.jpg', b.pdf].map((f) => `case-studies/${b.slug}/${f}`));
    const bad = [];
    await Promise.all([0, 1, 2, 3, 4, 5].map(async (k) => {
      for (let i = k; i < wanted.length; i += 6) if ((await request.get(wanted[i])).status() !== 200) bad.push(wanted[i]);
    }));
    expect(bad).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test('open, scroll through to the end, put it back', async ({ page, errors }, info) => {
  await openBook(page, 'purplle');
  await expect(page).toHaveURL(/case-studies\/purplle\/$/);
  if (info.project.name === 'mobile') await page.locator('.rm-next').click();
  else {
    await page.mouse.move(600, 400);
    await page.mouse.wheel(0, 120);
  }
  await expect(where(page)).not.toContainText('Page 1 of');
  for (let i = 0; i < 16 && (await page.locator('.rm-next').isEnabled()); i++) {
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.leaf')).toHaveCount(0);
    // Nothing on the visible pages runs past the paper.
    const cut = await page.$$eval('.bk-slot .bp', (ps) => ps.flatMap((p) => {
      const r = p.getBoundingClientRect();
      return [...p.querySelectorAll('.bp-in *')].filter((e) => e.getBoundingClientRect().bottom > r.bottom + 1 || e.getBoundingClientRect().right > r.right + 1).map((e) => e.textContent.slice(0, 40));
    }));
    expect(cut).toEqual([]);
  }
  await expect(page.locator('.bk-slot .bk-end')).toBeVisible();
  await expect(page.locator('.bk-slot .bk-end a[download]')).toHaveAttribute('href', /purplle\/ep05_purplle_case-study\.pdf$/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.rm')).toBeHidden();
  await expect(page).toHaveURL(/case-studies\/$/);
  await expect(page.locator('.sh-book[data-slug="purplle"]')).toBeFocused();
  expect(errors).toEqual([]);
});

test('the shelf and every book link to the Instagram channel', async ({ page }) => {
  const ig = 'https://www.instagram.com/agar.me.iska.pm.hota.toh/';
  await page.goto('case-studies/', { waitUntil: 'load' });
  await expect(page.locator('h1')).toHaveText('Agar Me Iska PM Hota Toh');
  await expect(page.locator(`main a[href="${ig}"]`)).toBeVisible();
  await expect(page.locator(`footer a[href="${ig}"]`)).toBeVisible();
  await page.goto('case-studies/koo/#plain', { waitUntil: 'load' });
  await expect(page.locator(`.bk-end a[href="${ig}"]`)).toBeVisible();
  await page.goto('./', { waitUntil: 'load' });
  await expect(page.locator(`footer a[href="${ig}"]`)).toHaveCount(1);
});

test('the back button closes the book', async ({ page }) => {
  await openBook(page, 'orkut');
  await page.goBack();
  await expect(page.locator('.rm')).toBeHidden();
  await expect(page).toHaveURL(/case-studies\/$/);
});

// `freeze` stalls the page partway, the way a busy phone does.
for (const [name, freeze] of [['one hard flick turns one page', 0], ['a flick on a computer that freezes still turns one page', 220]]) {
  test(name, async ({ page }, info) => {
    only(info, 'desktop');
    await openBook(page, 'uber-upfront-fare');
    const first = await where(page).textContent();
    // A trackpad flick: a burst, then two seconds of fading momentum.
    await page.evaluate(async (freeze) => {
      const room = document.querySelector('.rm');
      const t0 = performance.now();
      let stall = freeze;
      for (let t = 0; t < 2000; t = performance.now() - t0) {
        if (stall && t > 300) {
          for (const end = performance.now() + stall; performance.now() < end; );
          stall = 0;
          t = performance.now() - t0;
        }
        room.dispatchEvent(new WheelEvent('wheel', { deltaY: 160 * Math.exp(-t / 550), bubbles: true, cancelable: true }));
        await new Promise((r) => setTimeout(r, 16));
      }
    }, freeze);
    await expect(where(page)).not.toHaveText(first);
    await expect(page.locator('.leaf')).toHaveCount(0);
    await expect(page.locator('.bk-slot--r h2')).toHaveText('Three ways to use it in your product');
  });
}

test('a direct link opens the book by itself and closes to the shelf', async ({ page, errors }) => {
  await page.goto('case-studies/swiggy/', { waitUntil: 'load' });
  await expect(where(page)).toContainText('Page 1 of', { timeout: 15_000 });
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/case-studies\/#swiggy$/);
  await expect(page.locator('.sh-book[data-slug="swiggy"]')).toBeFocused();
  expect(errors).toEqual([]);
});

test('the plain page shows every word, and can open the book', async ({ page }) => {
  await page.goto('case-studies/swiggy/#plain', { waitUntil: 'load' });
  await expect(page.locator('.rm')).toBeHidden();
  await expect(page.locator('main h1')).toHaveText(title(BOOKS.find((b) => b.slug === 'swiggy')), { useInnerText: true });
  await expect(page.locator('main .bk-sec')).toHaveCount(3);
  await page.locator('[data-open-book]').click();
  await expect(where(page)).toContainText('Page 1 of', { timeout: 15_000 });
});

test('a book that fails to load says so and can be tried again', async ({ page }) => {
  let block = true;
  await page.route('**/case-studies/vine/', (r) => (block ? r.abort() : r.continue()));
  await page.goto('case-studies/', { waitUntil: 'load' });
  await page.locator('.sh-book[data-slug="vine"]').click();
  await expect(page.locator('.rm-oops')).toBeVisible({ timeout: 15_000 });
  block = false;
  await page.locator('.rm-retry').click();
  await expect(where(page)).toContainText('Page 1 of', { timeout: 15_000 });
});

test('without JavaScript the shelf is a list of readable pages', async ({ browser }, info) => {
  only(info, 'desktop');
  const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL: info.project.use.baseURL });
  const page = await ctx.newPage();
  await page.goto('case-studies/');
  await page.locator('.sh-book[data-slug="koo"]').click();
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('main .bk-sec').first()).toBeVisible();
  await ctx.close();
});
