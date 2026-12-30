// One 3D book: splits a case study into pages that fit the screen, then draws
// any position between two pages as a curling leaf.
//
// `pos` counts turned leaves. 0 is the closed book, 1 is the cover open, `last`
// is the final spread. Wide screens show two pages, narrow ones show one.
import { coverHtml } from './cover.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const h = (cls, html = '') => {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return el;
};

export class Book {
  constructor(meta, base) {
    this.meta = meta;
    this.base = base;
    this.pos = 0;
    this.sections = null;
    this.leaves = new Map();
    this.el = h('bk', '<div class="bk-bd bk-bd--l"></div><div class="bk-bd bk-bd--r"></div><div class="bk-stk bk-stk--l"></div><div class="bk-stk bk-stk--r"></div><div class="bk-slot bk-slot--l"></div><div class="bk-slot bk-slot--r"></div><div class="bk-spine" aria-hidden="true"></div>');
    this.el.style.setProperty('--acc', meta.acc);
    this.el.style.setProperty('--bg', meta.bg);
    this.el.style.setProperty('--deep', meta.deep);
    this.pan = this.el;
    const $ = (c) => this.el.querySelector(`.bk-${c}`);
    this.dom = { bdL: $('bd--l'), bdR: $('bd--r'), stkL: $('stk--l'), stkR: $('stk--r'), left: $('slot--l'), right: $('slot--r'), spine: $('spine') };
    this.dom.shadeL = h('bk-cast bk-cast--l');
    this.dom.shadeR = h('bk-cast bk-cast--r');
    this.pages = [this.page(coverHtml(meta, base), 'bp--cover')];
    this.last = 0;
  }

  /* ---------- Size ---------- */

  size(vw, vh) {
    const single = vw < 820 || vw / vh < 1.05;
    const room = vh - (vh < 480 ? 96 : 136);
    let H = Math.min(room, 900);
    let W;
    if (single) {
      W = Math.min(vw - 28, 600);
      H = Math.min(H, W * 1.72);
      W = Math.min(W, H * 0.86);
    } else W = Math.min(Math.max(H * 0.75, 350), (vw - 150) / 2);
    W = Math.round(W);
    H = Math.round(H);
    const u = single ? clamp(W / 1080, 0.533, 0.64) : clamp(W / 1080, 0.5, 0.72);
    Object.assign(this, { single, W, H, u });
    const st = this.el.style;
    st.setProperty('--W', `${W}px`);
    st.setProperty('--H', `${H}px`);
    st.setProperty('--u', `${u}px`);
    st.setProperty('--cu', `${W / 1080}px`);
    this.el.classList.toggle('bk--single', single);
    this.dropLeaves();
    if (this.sections) this.paginate();
  }

  /* ---------- Pages ---------- */

  page(inner, cls = '', foot) {
    const el = h(`bp ${cls}`, '');
    if (typeof inner === 'string') el.innerHTML = inner;
    else {
      const box = h('bp-in bk-type');
      // A block taller than the page (a phone on its side) is scaled to fit.
      if (inner.fit < 1) {
        const f = h('bp-fit bk-type');
        f.style.cssText = `--fit:${inner.fit};transform:scale(${inner.fit});width:${100 / inner.fit}%`;
        f.append(...inner);
        box.append(f);
      } else box.append(...inner);
      el.append(box);
    }
    if (foot) {
      el.dataset.n = foot;
      const f = h('bp-no');
      f.append(Object.assign(document.createElement('span'), { textContent: this.meta.title }), Object.assign(document.createElement('span'), { textContent: foot }));
      el.append(f);
    }
    return el;
  }

  setContent(sections, plates, end) {
    this.sections = sections;
    this.plates = plates;
    this.end = end;
    this.paginate();
  }

  paginate() {
    const { meta, single } = this;
    const out = [this.page(coverHtml(meta, this.base), 'bp--cover')];
    const plate = (i) => {
      const p = this.page('', 'bp--plate');
      const img = this.plates[i]?.querySelector('img')?.cloneNode();
      if (img) {
        img.loading = 'eager';
        img.decoding = 'sync';
        p.append(img);
      }
      return p;
    };
    const label = () => h('bk-label', '').appendChild(Object.assign(document.createElement('p'), { textContent: meta.note })).parentNode;
    if (!single) {
      const e = this.page('', 'bp--end-paper');
      const l = label();
      l.prepend(Object.assign(document.createElement('strong'), { textContent: meta.title }));
      e.append(l);
      out.push(e);
    }
    let n = 0;
    this.sections.forEach((sec, i) => {
      for (const blocks of this.split(sec)) out.push(this.page(blocks, blocks.solo ? 'bp--solo' : '', ++n));
      const more = i < this.sections.length - 1;
      // Each part starts on a right-hand page; a picture fills the gap.
      if (more && (single || out.length % 2)) out.push(plate(i));
    });
    out.push(this.page([this.end.cloneNode(true)], 'bp--end'));
    if (!single && out.length % 2 === 0) out.push(this.page('', 'bp--end-paper'));
    this.count = n;
    this.pages = out;
    this.last = single ? out.length - 1 : (out.length - 1) / 2;
    this.dropLeaves();
    this.pos = clamp(this.pos, 0, this.last);
    this.draw();
  }

  // Loose blocks that may be separated by a page break. Tables break between rows.
  blocks(sec) {
    const list = [];
    for (const el of sec.children) {
      const rows = el.tagName === 'DIV' && !el.className && el.children.length > 1 && [...el.children].every((c) => c.classList.contains('row'));
      if (!rows) {
        list.push(el.cloneNode(true));
        continue;
      }
      [...el.children].forEach((r, i) => {
        const c = r.cloneNode(true);
        if (!i) c.style.marginTop = el.style.marginTop;
        list.push(c);
      });
    }
    if (!this.single) return list;
    // On a phone a wide drawing gets its own page, turned on its side.
    return list.flatMap((el) => {
      const svg = el.matches('svg') ? el : el.querySelector('svg');
      if (!svg || svg.viewBox.baseVal.width < 600) return [el];
      const { width, height } = svg.viewBox.baseVal;
      const box = h('bk-turned');
      box.style.setProperty('--vw', width);
      box.style.setProperty('--vh', height);
      box.solo = true;
      svg.removeAttribute('style');
      if (el !== svg) svg.remove();
      box.append(svg);
      return el === svg ? [box] : [el, box];
    });
  }

  split(sec) {
    const list = this.blocks(sec);
    const probe = this.page(list.filter((b) => !b.solo), 'bp--probe', '0');
    this.el.append(probe);
    const box = probe.firstChild;
    const cs = getComputedStyle(box);
    const room = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    box.classList.add('is-measuring');
    const size = new Map([...box.children].map((el) => {
      const s = getComputedStyle(el);
      return [el, { top: parseFloat(s.marginTop) || 0, h: el.getBoundingClientRect().height + (parseFloat(s.marginBottom) || 0) }];
    }));
    probe.remove();

    // A heading never ends a page.
    const units = [];
    let hold = [];
    for (const b of list) {
      hold.push(b);
      if (/^H[23]$/.test(b.tagName) || b.matches('.row.h')) continue;
      units.push(hold);
      hold = [];
    }
    if (hold.length) units.push(hold);

    const fill = (limit) => {
      const pages = [];
      let cur = [];
      let used = 0;
      let later = [];
      const close = () => {
        if (cur.length) pages.push(cur);
        pages.push(...later);
        cur = [];
        later = [];
        used = 0;
      };
      for (const unit of units) {
        const solo = unit.find((b) => b.solo);
        if (solo) {
          later.push(Object.assign([solo], { solo: true }));
          unit.splice(0, unit.length, ...unit.filter((b) => b !== solo), solo);
        }
        const flow = unit.filter((b) => !b.solo);
        if (!flow.length) continue;
        const tall = flow.reduce((a, b) => a + size.get(b).top + size.get(b).h, 0);
        if (cur.length && used + tall > limit) {
          const keep = solo ? later.pop() : null;
          close();
          if (keep) later.push(keep);
        }
        used += tall - (cur.length ? 0 : size.get(flow[0]).top);
        cur.push(...flow);
      }
      close();
      return pages;
    };
    // Even the pages out, so the last one isn't left with a single line.
    let best = fill(room);
    for (let f = 0.94; f > 0.5; f -= 0.06) {
      const p = fill(room * f);
      if (p.length > best.length) break;
      best = p;
    }
    for (const p of best) {
      if (p.solo) continue;
      const tall = p.reduce((a, el, i) => a + (i ? size.get(el).top : 0) + size.get(el).h, 0);
      if (tall > room) p.fit = Math.max(0.55, (room / tall) * 0.98);
    }
    return best;
  }

  /* ---------- Leaves ---------- */

  dropLeaves() {
    for (const l of this.leaves.values()) l.el.remove();
    this.leaves.clear();
    this.closing?.el.remove();
    this.closing = null;
    this.shown = null;
  }

  leaf(front, back, hard) {
    const { W, H } = this;
    const N = hard ? 1 : this.single ? 6 : 9;
    const w = W / N;
    const el = h(`leaf${hard ? ' leaf--hard' : ''}`);
    el.setAttribute('aria-hidden', 'true');
    el.inert = true;
    const strips = [];
    let parent = el;
    for (let k = 0; k < N; k++) {
      const s = h('leaf-s');
      s.style.cssText = `left:${k ? w : 0}px;width:${w}px;height:${H}px`;
      const side = (cls, page, x) => {
        const f = h(`leaf-f ${cls}`);
        // A pixel of overlap hides the seams between strips.
        f.style.width = `${w + (k < N - 1 ? 1.2 : 0)}px`;
        if (page) {
          const c = page.cloneNode(true);
          c.style.left = `${x}px`;
          f.append(c);
        }
        const shade = h('leaf-sh');
        f.append(shade);
        s.append(f);
        return shade;
      };
      const a = side('leaf-f--a', front, -k * w);
      const over = k < N - 1 ? 1.2 : 0;
      const b = side('leaf-f--b', back, -(W - (k + 1) * w) + over);
      parent.append(s);
      parent = s;
      strips.push({ s, a, b });
    }
    return { el, strips, hard };
  }

  getLeaf(i) {
    let l = this.leaves.get(i);
    if (!l) {
      const p = this.pages;
      l = this.single ? this.leaf(p[i], null, i === 0) : this.leaf(p[2 * i], p[2 * i + 1], i === 0);
      this.leaves.set(i, l);
    }
    return l;
  }

  // Build the neighbours while nothing moves, so a turn starts without a hitch.
  warm() {
    const i = Math.round(this.pos);
    for (const k of this.leaves.keys()) if (Math.abs(k - i) > 2) {
      this.leaves.get(k).el.remove();
      this.leaves.delete(k);
    }
    if (i < this.last) this.getLeaf(i);
    if (i > 0) this.getLeaf(i - 1);
  }

  // t: 0 lies on the right, 1 lies on the left. The free edge leads as the page
  // lifts and trails as it lands.
  bend(leaf, t) {
    const N = leaf.strips.length;
    const curl = leaf.hard ? 0 : 78 * Math.sin(Math.PI * t) * (Math.cos(Math.PI * t) * 0.9 + 0.32);
    const root = 180 * t - curl / 2;
    const step = N > 1 ? curl / (N - 1) : 0;
    leaf.strips.forEach(({ s, a, b }, k) => {
      const deg = k ? step : root;
      s.style.transform = `rotateY(${(-deg).toFixed(3)}deg)`;
      const c = Math.cos(((root + step * k) * Math.PI) / 180);
      a.style.opacity = (0.5 * (1 - Math.max(0, c)) ** 1.2).toFixed(3);
      b.style.opacity = (0.42 * (1 - Math.max(0, -c)) ** 1.2).toFixed(3);
    });
    leaf.el.style.opacity = this.single && t > 0.82 ? ((1 - t) / 0.18).toFixed(3) : 1;
  }

  /* ---------- Draw ---------- */

  put(slot, page, key) {
    if (slot.key === key) return;
    slot.key = key;
    slot.replaceChildren(...(page ? [page] : []));
  }

  draw() {
    const { pos, pages, single, dom, last } = this;
    const i = Math.min(Math.floor(pos), last);
    const t = pos - i;
    const turning = t > 0.0005;
    const L = single ? null : i ? pages[2 * i - 1] : null;
    const R = single ? pages[turning ? i + 1 : i] : pages[turning ? 2 * i + 2 : 2 * i];
    // Move the turning leaf in before the slots change, so nothing blinks.
    const leaf = turning ? this.getLeaf(i) : null;
    if (leaf) {
      if (!leaf.el.isConnected) this.el.append(leaf.el);
      this.bend(leaf, t);
    }
    this.put(dom.left, L, L);
    this.put(dom.right, R, R);
    if (this.shown && this.shown !== leaf) this.shown.el.remove();
    this.shown = leaf;
    dom.left.style.visibility = dom.bdL.style.visibility = L ? 'visible' : 'hidden';
    dom.left.inert = dom.right.inert = turning;
    this.cast(turning ? t : 0);
    const done = last ? pos / last : 0;
    const thick = Math.min(10, 2 + last * 0.9);
    dom.stkR.style.width = `${(pos < 0.02 ? 0 : (1 - done) * thick).toFixed(2)}px`;
    dom.stkL.style.width = `${(single || !L ? 0 : done * thick).toFixed(2)}px`;
    // Closed, the book is one page wide and sits in the middle.
    this.pan.style.setProperty('--shift', single ? '0px' : `${(-(this.W / 2) * (1 - Math.min(1, pos))).toFixed(2)}px`);
  }

  cast(t) {
    const { shadeL, shadeR, left } = this.dom;
    if (!t) {
      shadeL.remove();
      shadeR.remove();
      return;
    }
    if (!shadeR.isConnected) {
      this.el.append(shadeL, shadeR);
    }
    shadeR.style.opacity = (Math.sin(Math.PI * Math.min(1, t * 1.1)) * 0.75 * (1 - t * 0.6)).toFixed(3);
    shadeL.style.opacity = this.single || !left.firstChild ? 0 : (Math.sin(Math.PI * t) * 0.7 * t).toFixed(3);
  }

  // Close from any page: everything on the left swings back with the cover.
  startClosing() {
    const i = Math.round(this.pos);
    const back = this.single ? null : this.pages[Math.max(1, 2 * i - 1)];
    const leaf = this.leaf(this.pages[0], back, true);
    this.closing = leaf;
    this.el.append(leaf.el);
    this.bend(leaf, 1);
    this.put(this.dom.left, null, null);
    this.dom.left.style.visibility = this.dom.bdL.style.visibility = 'hidden';
    this.dom.stkL.style.width = 0;
    this.dom.right.inert = true;
    return (t) => {
      this.bend(leaf, t);
      if (this.single) leaf.el.style.opacity = t > 0.82 ? (1 - t) / 0.18 : 1;
      this.cast(t);
      this.pan.style.setProperty('--shift', this.single ? '0px' : `${-(this.W / 2) * (1 - t)}px`);
      if (t <= 0) {
        this.put(this.dom.right, this.pages[0], this.pages[0]);
        this.dom.stkR.style.width = 0;
        leaf.el.remove();
        this.closing = null;
        this.pos = 0;
      }
    };
  }

  /* ---------- Words for the counter ---------- */

  where() {
    const i = Math.round(this.pos);
    if (!i) return 'Cover';
    const on = this.single ? [this.pages[i]] : [this.pages[2 * i - 1], this.pages[2 * i]];
    const n = on.map((p) => p?.dataset.n).filter(Boolean);
    if (n.length) return `Page ${n.join(' and ')} of ${this.count}`;
    return i === this.last ? 'The end' : 'Picture';
  }
}
