// The bookshelf (case-studies/) and one readable page per book
// (case-studies/<slug>/). Every spine is a plain link to its book page, so the
// shelf works without JavaScript; src/shelf.js turns the link into the 3D book.
import { readFileSync } from 'node:fs';
import { SITE, PROFILE, CONTACT, FOOTER, SHELF } from '../content.js';
import { doc } from './pages.js';
import { coverHtml, dir } from '../shelf/cover.js';
import { esc, href, link, ICON } from './shared.js';

export const BOOKS = JSON.parse(readFileSync(new URL('../shelf/books.json', import.meta.url), 'utf8'));

// The accent's own hue, dark enough for cloth: a deep partner for each colour.
function deep(hex) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  let h = (Math.atan2(0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s) * 180) / Math.PI;
  // Dark yellow turns olive, so those hues lean towards leather.
  if (h > 62 && h < 112) h = 48;
  return `oklch(0.37 0.085 ${Math.round((h + 360) % 360)})`;
}

const plain = (html) => html.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '');
const url = (b) => dir(SITE.base, b.slug);
const shelfOf = (b) => BOOKS.filter((x) => x.kind === b.kind);
const nextOf = (b) => {
  const s = shelfOf(b);
  return s[(s.indexOf(b) + 1) % s.length];
};
const json = (data) => JSON.stringify(data).replace(/</g, '\\u003c');

// What the browser needs before a book's own page has loaded.
const card = (b) => ({
  slug: b.slug, ep: b.ep, title: b.title, acc: b.acc, bg: b.bg, deep: deep(b.acc), top: b.top, logos: b.logos, alt: b.alt,
  h1: b.h1, lead: b.lead, note: b.note, pdf: b.pdf, next: nextOf(b).slug,
});

// Cloth, size and band are fixed per book, so the shelf never reshuffles.
function spine(b) {
  const n = b.ep * 7919;
  const look = ['cloth', 'deep', 'cloth', 'paper', 'deep'][n % 5];
  const h = 84 + (n % 17);
  const size = b.title.length > 20 ? 'xs' : b.title.length > 13 ? 's' : 'm';
  const w = 46 + ((n >> 3) % 5) * 5;
  return `<li class="sh-slot" style="--w:${w}">
          <a class="sh-book" href="${url(b)}" data-slug="${b.slug}" data-line="${esc(plain(b.h1))}" aria-label="${esc(b.title)}: ${esc(plain(b.h1))}">
            <span class="sh-spine sh-spine--${look}" style="--acc:${b.acc};--deep:${deep(b.acc)};--h:${h}%"><span class="sh-name sh-name--${size}">${esc(b.title)}</span><span class="sh-num">${b.ep}</span></span>
          </a>
        </li>`;
}

const face = (b) => `<li class="sh-slot sh-slot--face">
          <a class="sh-book" href="${url(b)}" data-slug="${b.slug}" data-line="${esc(plain(b.h1))}" aria-label="${esc(b.title)}: ${esc(plain(b.h1))}">
            <span class="sh-face" aria-hidden="true">${coverHtml(b, SITE.base).replace('decoding="sync"', 'decoding="async"')}</span>
          </a>
        </li>`;

export function shelfPage() {
  const rows = SHELF.shelves.map((s) => {
    const books = BOOKS.filter((b) => b.kind === s.kind);
    const front = books.find((b) => SHELF.faceOut.includes(b.slug));
    const rest = books.filter((b) => b !== front);
    const mid = Math.round(rest.length * { live: 0.3, past: 0.72, why: 0.45 }[s.kind]);
    const order = [...rest.slice(0, mid), front, ...rest.slice(mid)];
    return `
      <section class="sh-row" aria-labelledby="shelf-${s.kind}">
        <div class="sh-lip">
          <h2 class="sh-label" id="shelf-${s.kind}">${esc(s.title)}</h2>
          <p class="sh-sub" data-sub>${esc(s.sub)}</p>
          <p class="sh-count mono">${books.length} books</p>
        </div>
        <ul class="sh-books" tabindex="-1">
        ${order.map((b) => (b === front ? face(b) : spine(b))).join('\n        ')}
        </ul>
      </section>`;
  });
  const body = `
    <div class="sh-room">
      <header class="sh-head">
        <h1 class="sh-title">${esc(SHELF.title)}</h1>
        <div class="sh-intro"><p>${esc(SHELF.lead)}</p><p class="sh-hint">${esc(SHELF.hint)}</p><p>${link(FOOTER.channel.href, `${ICON.instagram}<span>${esc(SHELF.watch)}</span>`, 'sh-watch')}</p></div>
      </header>
      <div class="sh-case">${rows.join('')}
      </div>
    </div>
    <script type="application/json" id="books">${json(BOOKS.map(card))}</script>`;
  return doc({
    title: `${SHELF.title}: 50 case studies | ${PROFILE.name}`,
    description: 'Fifty short product case studies by Prateek Mehta. Live apps, closed ones and single decisions, each with bets, a first test and sources.',
    path: 'case-studies/', page: 'shelf', entry: 'shelf', current: 'shelf', body,
  });
}

const plate = (b, k) => `<figure class="bk-plate" data-plate><img src="${url(b)}${k}.webp" alt="" loading="lazy" width="800" height="1422"></figure>`;

export function bookPage(b) {
  const next = nextOf(b);
  const sections = b.pages.map((p, i) => `<section class="bk-sec">${p}</section>${i < 2 ? plate(b, 'ab'[i]) : ''}`).join('\n');
  const body = `
    <article class="bk-src" id="book" style="--acc:${b.acc};--bg:${b.bg}">
      <header class="bk-front">${coverHtml(b, SITE.base, 'h1')}</header>
      <p class="bk-note">${esc(b.note)}</p>
      ${sections}
      <section class="bk-end">
        <h2>That is my case. What would you do?</h2>
        <div class="bk-acts">
          <a class="btn btn--ink" href="${url(b)}${b.pdf}" download>Download the PDF</a>
          ${link(PROFILE.calendly, esc(CONTACT.book), 'btn btn--ghost')}
        </div>
        <p class="bk-next">Next on the shelf: <a href="${url(next)}" data-next="${next.slug}">${esc(next.title)}. ${esc(plain(next.h1))}</a></p>
        <p class="bk-watch">${link(FOOTER.channel.href, esc(SHELF.watch))}</p>
      </section>
      <p class="bk-tools"><button type="button" class="btn btn--marigold" data-open-book hidden>${ICON.book}<span>Open the book</span></button> <a href="${href('case-studies/')}#${b.slug}">Back to the shelf</a></p>
    </article>
    <script type="application/json" id="books">${json([card(b)])}</script>`;
  return doc({
    title: `${b.title}: a product case study | ${PROFILE.name}`,
    description: plain(b.lead),
    path: `case-studies/${b.slug}/`, page: 'book', entry: 'shelf', image: `case-studies/${b.slug}/card.jpg`, body,
    // Hide the plain article until the 3D book is up. Lifts itself if the script never arrives.
    head: "<script>if(location.hash!=='#plain'){document.documentElement.classList.add('bk-wait');setTimeout(function(){document.documentElement.classList.remove('bk-wait')},5000)}</script>\n  ",
  });
}
