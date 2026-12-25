// Studio nav kit: one navigation bar and its gesture helpers. Vanilla ES module, no dependencies.
// Exports: initNav, initSwipeTabs, initSwipeBack, remember, haptic. See README.md.
const d = document, de = d.documentElement;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const PHONE = matchMedia('(max-width: 767.98px)');
const still = () => RM.matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const h = (tag, at = {}, ...kids) => {
  const e = d.createElement(tag);
  for (const k in at) at[k] != null && e.setAttribute(k, at[k]);
  e.append(...kids.filter(Boolean));
  return e;
};
// Motion comes from shared/motion.css (--dur-in, --dur-out, --ease-out); these fallbacks match it.
const ms = (name, fb) => parseFloat(getComputedStyle(de).getPropertyValue(name)) || fb;
const EASE = 'var(--ease-out, cubic-bezier(.23, 1, .32, 1))';
const GLIDE = `transform var(--dur-in, 250ms) ${EASE}`;
const shift = el => new DOMMatrix(getComputedStyle(el).transform).m41; // where a transition has got to, in px
const ic = (p, c = '') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const PLUS = 'M12 5v14M5 12h14', FIND = 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4-4',
  BARS = 'M4 7h16M4 12h16M4 17h10', CROSS = 'M6 6l12 12M18 6 6 18', UP = 'm6 15 6-6 6 6';

// Listener registry: everything added through on() is removed by end().
const scope = () => {
  const off = [];
  return {
    on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); off.push(() => t.removeEventListener(ev, fn, opt)); },
    end: () => off.splice(0).forEach(f => f()),
  };
};

// Haptic tick. Only after the visitor has used the page (browsers refuse it before that and log the refusal),
// silent where unsupported, off with reduced motion.
let used = 0;
const use = e => { used ||= e.isTrusted; };
addEventListener('pointerup', use, true);
addEventListener('keydown', use, true);
export const haptic = () => {
  const ua = navigator.userActivation;
  if (still() || !(ua ? ua.hasBeenActive : used)) return;
  try { navigator.vibrate?.(8); } catch {}
};

// State memory. remember(key, getState, setState): restore now, save on leave.
export const remember = (key, get, set) => {
  const k = `sn:${location.pathname}:${key}`;
  const save = () => { try { sessionStorage.setItem(k, JSON.stringify(get())); } catch {} };
  try { const v = sessionStorage.getItem(k); v != null && set(JSON.parse(v)); } catch {}
  const vis = () => d.hidden && save();
  addEventListener('pagehide', save);
  d.addEventListener('visibilitychange', vis);
  return { save, stop() { removeEventListener('pagehide', save); d.removeEventListener('visibilitychange', vis); } };
};

// Shared drag engine: touch and pen only, direction lock, one owner per pointer.
const NO = 'input,textarea,select,canvas,[contenteditable]:not([contenteditable=false]),[data-no-swipe]';
const blocked = (t, root) => {
  for (let e = t; e && e.nodeType === 1; e = e.parentNode) {
    if (e.matches(NO)) return true;
    if (e === root) break;
    if (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
  }
  return false;
};
const claims = new Set();
const drag = (el, o, S, keepTouchAction) => {
  let s = 0;
  if (!keepTouchAction) el.style.touchAction = 'pan-y pinch-zoom';
  const end = e => {
    if (!s || e.pointerId !== s.id) return;
    claims.delete(s.id);
    s.on && o.end(s.dx, s.v, e.type !== 'pointerup');
    s = 0;
  };
  S.on(el, 'pointerdown', e => {
    s = e.pointerType === 'mouse' || blocked(e.target, el) ? 0
      : { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, v: 0 };
  });
  S.on(el, 'pointermove', e => {
    if (!s || e.pointerId !== s.id) return;
    let dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      // Claim only when horizontal clearly beats vertical and nobody inside claimed first.
      if (Math.abs(dx) < Math.abs(dy) * 1.5 || claims.has(s.id) || o.start(dx) === false) return void (s = 0);
      claims.add(s.id); s.on = 1; s.x = e.clientX; dx = 0;
      try { el.setPointerCapture(s.id); } catch {}
    }
    s.v = (dx - s.dx) / Math.max(1, e.timeStamp - s.t); s.t = e.timeStamp; s.dx = dx;
    o.move(dx);
  });
  S.on(el, 'pointerup', end);
  S.on(el, 'pointercancel', end);
};

// Swipeable tabs. el > [role=tablist] > [role=tab], el > [data-tab-panels] > [role=tabpanel]
export function initSwipeTabs(el, opt = {}) {
  const S = scope(), list = el.querySelector('[role=tablist]'), tabs = [...list.querySelectorAll('[role=tab]')],
    track = el.querySelector('[data-tab-panels]'), panels = [...track.children],
    ind = h('span', { class: 'sn-ind', 'aria-hidden': 'true' });
  let i = 0, W = 1, P = 0, mem;
  list.append(ind);
  const place = (p = i) => {
    const a = tabs[Math.floor(p)], b = tabs[Math.ceil(p)], f = p % 1;
    ind.style.transform = `translateX(${a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f}px) scaleX(${(a.offsetWidth + (b.offsetWidth - a.offsetWidth) * f) / 100})`;
  };
  // Taps and keys switch at once (nothing people do constantly is animated); only a released swipe glides.
  const go = (n, quiet, glide) => {
    n = clamp(n | 0, 0, tabs.length - 1);
    const changed = n !== i;
    i = n;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
    panels.forEach((p, k) => { p.inert = k !== i; });
    track.style.transition = ind.style.transition = glide && !still() ? GLIDE : 'none';
    track.style.transform = `translateX(${-i * 100}%)`;
    place();
    if (changed && !quiet) { haptic(); mem?.save(); opt.onChange?.(i); }
  };
  S.on(list, 'click', e => { const k = tabs.indexOf(e.target.closest('[role=tab]')); k >= 0 && go(k); });
  S.on(list, 'keydown', e => {
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (k == null) return;
    e.preventDefault(); go(k); tabs[i].focus();
  });
  S.on(window, 'resize', () => place());
  drag(track, {
    // At the first or last tab the outward drag is declined, so swipe-back (or the page) can have it.
    start: dx => {
      if (dx > 0 ? !i : i === tabs.length - 1) return false;
      W = track.offsetWidth || 1;
      P = still() ? i : -shift(track) / W; // pick up mid-glide if a settle is interrupted
      track.style.transition = ind.style.transition = 'none';
    },
    move: dx => { if (still()) return; const p = clamp(P - dx / W, 0, tabs.length - 1); track.style.transform = `translateX(${-p * 100}%)`; place(p); },
    end: (dx, v, cancel) => go(cancel ? i : dx < -W * 0.22 || v < -0.4 ? i + 1 : dx > W * 0.22 || v > 0.4 ? i - 1 : i, 0, 1),
  }, S);
  el.dataset.ready = '';
  go(0, 1);
  mem = remember('tabs:' + (opt.key || el.id || ''), () => i, v => go(v, 1));
  return { go, get index() { return i; }, destroy() { S.end(); mem.stop(); ind.remove(); delete el.dataset.ready; } };
}

// Drag-to-dismiss for a panel the site opens: a rightward drag from any point on it.
export function initSwipeBack(el, { onBack, threshold = 0.33 } = {}) {
  const S = scope();
  let W = 1, base = 0, tm = 0;
  const rest = () => { el.style.transition = el.style.transform = ''; };
  drag(el, {
    start: dx => {
      if (dx < 0) return false;
      clearTimeout(tm); // a new drag takes over from a spring-back or a dismissal in flight
      W = el.offsetWidth || 1;
      base = still() ? 0 : shift(el);
      el.style.transition = 'none';
    },
    move: dx => { still() || (el.style.transform = `translateX(${Math.max(0, base + dx)}px)`); },
    end: (dx, v, cancel) => {
      const out = !cancel && (base + dx > Math.min(160, W * threshold) || v > 0.5);
      if (still()) return void (rest(), out && onBack?.());
      // leaves in --dur-out, springs back in --dur-in
      el.style.transition = out ? `transform var(--dur-out, 150ms) ${EASE}` : GLIDE;
      el.style.transform = out ? `translateX(${W}px)` : 'translateX(0)';
      tm = setTimeout(() => { out && onBack?.(); rest(); }, out ? ms('--dur-out', 150) : ms('--dur-in', 250));
    },
  }, S);
  return { destroy() { clearTimeout(tm); S.end(); } };
}

export function initNav(root, o = {}) {
  if (!root) return null;
  const S = scope(), made = [];
  const L = {
    action: 'Quick actions', search: 'Search', menu: 'Menu', close: 'Close', show: 'Show menu', more: 'More for',
    hint: 'Type a word to find it on this page.', none: 'No matches for', tip: 'Try a shorter word.',
    results: 'results', fresh: 'new', ...o.labels,
  };
  const bar = root.querySelector('ul');
  const items = [...bar.querySelectorAll('a[href^="#"]')].slice(0, 5).map(a => ({
    a, id: a.dataset.navItem || a.hash.slice(1), sec: d.getElementById(a.hash.slice(1)), name: a.textContent.trim(),
  }));
  const wrap = o.pageWrapper || d.querySelector('[data-nav-page]');
  const add = (el, before) => { root.insertBefore(el, before || null); made.push(el); return el; };
  const btn = (cls, label, icon, fn) => {
    const b = h('button', { type: 'button', class: cls });
    b.innerHTML = icon;
    b.append(h('span', {}, label));
    S.on(b, 'click', fn);
    return b;
  };
  const live = add(h('div', { class: 'sn-vh', role: 'status' }));
  const say = t => { live.textContent = t; };
  const smooth = () => (still() ? 'auto' : 'smooth');
  let cur = null, hold = 0, M = null, dOpen = 0, awayEl = null, awayField = 0, searching = 0;
  let shut = () => {}, openD = () => {}, closeSearch = () => {}, openSearch = () => {};

  const go = href => {
    const t = href[0] === '#' && d.getElementById(href.slice(1));
    if (!t) return void (location.href = href);
    hold = Date.now() + 900;
    t.scrollIntoView({ behavior: smooth(), block: 'start' });
    history.replaceState(null, '', href);
  };

  // Badges on items.
  const clearBadge = id => items.find(x => x.id === id)?.a.querySelectorAll('.sn-badge,.sn-badge-t').forEach(e => e.remove());
  const setBadge = (id, { count } = {}) => {
    const it = items.find(x => x.id === id);
    if (!it) return;
    clearBadge(id);
    if (it === cur) return; // already there: nothing new to point at
    const txt = count ? `${count} ${L.fresh}` : L.fresh;
    it.a.append(
      h('i', { class: 'sn-badge', 'aria-hidden': 'true', 'data-dot': count ? null : '' }, count ? (count > 99 ? '99+' : '' + count) : ''),
      h('i', { class: 'sn-vh sn-badge-t' }, `, ${txt}`),
    );
    say(`${it.name}: ${txt}`);
  };

  // Current section (IntersectionObserver). The icon reaction is CSS keyed on [aria-current].
  const setCur = it => {
    if (it === cur) return;
    cur = it;
    items.forEach(x => (x === it ? x.a.setAttribute('aria-current', 'location') : x.a.removeAttribute('aria-current')));
    clearBadge(it.id); haptic(); o.onChange?.(it.id);
  };
  const seen = new Set();
  const atEnd = () => innerHeight + scrollY >= de.scrollHeight - 2;
  const pick = () => {
    const it = items.findLast(x => x.sec && (atEnd() || seen.has(x.sec)));
    it && setCur(it);
  };
  const io = new IntersectionObserver(es => {
    es.forEach(e => seen[e.isIntersecting ? 'add' : 'delete'](e.target));
    pick();
  }, { rootMargin: '-40% 0px -55% 0px' });
  items.forEach(x => {
    x.sec && io.observe(x.sec);
    x.a.matches('[data-icon-anim=draw]') && x.a.querySelectorAll('svg *').forEach(p => p.setAttribute('pathLength', 1));
  });

  // Re-tap to return: the current item goes to its section top, then to the page top.
  S.on(bar, 'click', e => {
    const it = items.find(x => x.a === e.target.closest('a'));
    if (!it?.sec) return;
    e.preventDefault();
    const pad = parseFloat(getComputedStyle(de).scrollPaddingTop) || 0;
    if (it === cur && (Math.abs(it.sec.getBoundingClientRect().top - pad) < 8 || atEnd())) {
      hold = Date.now() + 900;
      scrollTo({ top: 0, behavior: smooth() });
      history.replaceState(null, '', location.pathname + location.search);
    } else go(it.a.hash);
  });

  // Compact on scroll, and the compact title (scroll-linked progress).
  const big = d.querySelector('[data-collapsing-title]');
  const tEl = big && add(h('div', { class: 'sn-title', 'aria-hidden': 'true' }, h('span', {}, o.title || big.textContent.trim())));
  let ly = scrollY, anchor = ly, ldir = 0, raf = 0;
  const tick = () => {
    raf = 0;
    const y = scrollY, dir = Math.sign(y - ly);
    if (dir && dir !== ldir) { anchor = ly; ldir = dir; }
    if (dir > 0 && y - anchor > 24 && y > 96 && Date.now() > hold) root.dataset.slim = '';
    else if (dir < 0 && (anchor - y > 2 || y < 96)) delete root.dataset.slim;
    ly = y;
    if (big) {
      const r = big.getBoundingClientRect();
      let p = clamp(((PHONE.matches ? 52 : bar.offsetHeight) - r.top) / (r.height || 1));
      if (still()) p = p < 1 ? 0 : 1;
      root.style.setProperty('--sn-p', p.toFixed(3));
    }
    if (awayEl) { const r = awayEl.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) { awayEl = null; sync(); } }
    pick();
  };
  S.on(window, 'scroll', () => { raf ||= requestAnimationFrame(tick); }, { passive: true });

  // The action menu and the item shortcuts share one menu, anchored corner to corner on the control that opened it; it grows from that corner
  // (scale from --scale-from with a fade) and closes the same way. A CSS transition, so a second tap interrupts it.
  const pop = add(h('div', { class: 'sn-menu', hidden: '' }));
  let popT = 0;
  const closeMenu = (refocus = 1) => {
    if (!M) return;
    const m = M;
    M = null;
    m.cover && m.anchor.setAttribute('aria-expanded', 'false');
    delete pop.dataset.open;
    delete root.dataset.menu;
    popT = setTimeout(() => { pop.hidden = true; pop.replaceChildren(); }, ms('--dur-out', 150));
    refocus && m.opener.focus({ preventScroll: true });
  };
  const openMenu = (anchor, list, cover, label, opener = anchor) => {
    closeMenu(0);
    clearTimeout(popT);
    const a = anchor.getBoundingClientRect(), up = a.top > innerHeight / 2, right = a.left + a.width / 2 > innerWidth / 2;
    const ul = h('ul', { role: 'menu', 'aria-label': label });
    list.forEach(m => {
      const el = h(m.href ? 'a' : 'button', { role: 'menuitem', href: m.href, type: m.href ? null : 'button' });
      el.innerHTML = m.icon || '';
      el.append(h('span', {}, m.label));
      el.onclick = e => { e.preventDefault(); closeMenu(); m.onSelect ? m.onSelect() : go(m.href); };
      ul.append(h('li', { role: 'none' }, el));
    });
    pop.replaceChildren(ul, cover ? h('p', { 'aria-hidden': 'true' }, label) : '');
    const off = cover ? 0 : a.height + 8;
    Object.assign(pop.style, {
      minWidth: cover ? a.width + 'px' : '',
      top: up ? '' : a.top + off + 'px', bottom: up ? innerHeight - a.bottom + off + 'px' : '',
      left: right ? '' : Math.max(8, a.left) + 'px', right: right ? Math.max(8, innerWidth - a.right) + 'px' : '',
    });
    pop.style.setProperty('--sn-ah', a.height + 'px');
    pop.dataset.y = up ? 'b' : 't';
    pop.dataset.x = right ? 'r' : 'l';
    pop.toggleAttribute('data-cover', !!cover);
    pop.hidden = false;
    void pop.offsetWidth; // start from the closed style, then transition to open
    pop.dataset.open = '';
    M = { anchor, cover, opener };
    if (cover) { anchor.setAttribute('aria-expanded', 'true'); root.dataset.menu = ''; }
    ul.querySelector('[role=menuitem]')?.focus({ preventScroll: true });
  };

  const act = o.actions?.length && add(btn('sn-action', L.action, o.actionIcon || ic(PLUS, 'sn-plus'),
    () => (M?.anchor === act ? closeMenu() : openMenu(act, o.actions, 1, L.action))), pop);
  if (act) { act.setAttribute('aria-haspopup', 'menu'); act.setAttribute('aria-expanded', 'false'); root.dataset.hasAction = ''; }

  // Item shortcuts: long press, right-click, Menu key, Shift+F10, hidden "More for" button.
  items.forEach(it => {
    const sc = o.shortcuts?.[it.id];
    if (!sc) return;
    const label = `${L.more} ${it.name}`;
    const open = from => openMenu(it.a, sc, 0, label, from);
    let t = 0, x = 0, y = 0, fired = 0;
    const cancel = () => { clearTimeout(t); t = 0; };
    S.on(it.a, 'pointerdown', e => {
      if (e.button) return;
      x = e.clientX; y = e.clientY; fired = 0;
      cancel();
      t = setTimeout(() => { fired = 1; haptic(); open(); }, 450);
    });
    S.on(it.a, 'pointermove', e => { t && Math.hypot(e.clientX - x, e.clientY - y) > 8 && cancel(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => S.on(it.a, ev, cancel));
    S.on(it.a, 'click', e => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = 0; } }, true);
    S.on(it.a, 'contextmenu', e => { e.preventDefault(); cancel(); M?.anchor === it.a || open(); });
    S.on(it.a, 'keydown', e => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); open(); } });
    const more = h('button', { type: 'button', class: 'sn-more', 'aria-haspopup': 'menu' }, label);
    S.on(more, 'click', () => open(more));
    it.a.after(more);
    made.push(more);
  });

  // Search: bottom dock on phones, field in the top bar on wide screens.
  if (o.search) {
    const uid = 'sn-' + Math.random().toString(36).slice(2, 7);
    const input = h('input', { type: 'search', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': uid, 'aria-autocomplete': 'list',
      'aria-label': L.search, placeholder: L.search, autocomplete: 'off', enterkeyhint: 'search' });
    const out = h('ul', { id: uid, role: 'listbox', 'aria-label': L.search });
    const note = h('p', { class: 'sn-note' });
    const field = h('div', { class: 'sn-field' });
    field.innerHTML = ic(FIND);
    const box = add(h('form', { class: 'sn-search', role: 'search' }, out, note, field));
    const sb = btn('sn-tool', L.search, ic(FIND), () => openSearch());
    const li = h('li', { class: 'sn-li-search' }, sb);
    bar.append(li); made.push(li);
    field.append(input, btn('sn-cancel', L.close, '', () => closeSearch()));
    root.dataset.hasSearch = '';
    let res = [], sel = -1, n = 0;
    const mark = () => {
      [...out.children].forEach((x, j) => x.setAttribute('aria-selected', j === sel));
      sel < 0 ? input.removeAttribute('aria-activedescendant') : input.setAttribute('aria-activedescendant', `${uid}-${sel}`);
      out.children[sel]?.scrollIntoView({ block: 'nearest' });
    };
    const choose = j => { const r = res[j]; if (!r) return; closeSearch(); r.onSelect ? r.onSelect(r) : go(r.href); };
    const run = async () => {
      const q = input.value.trim(), k = ++n;
      const got = q ? (await o.search(q)) || [] : [];
      if (k !== n) return;
      res = got; sel = res.length ? 0 : -1;
      out.replaceChildren(...res.map((r, j) => {
        const el = h('li', { role: 'option', id: `${uid}-${j}` }, h('b', {}, r.label), r.hint && h('small', {}, r.hint));
        el.onpointerdown = e => e.preventDefault(); // keep focus in the field
        el.onclick = () => choose(j);
        return el;
      }));
      note.textContent = !q ? L.hint : res.length ? '' : `${L.none} "${q}". ${L.tip}`;
      input.setAttribute('aria-expanded', !!res.length);
      q && say(`${res.length} ${L.results}`);
      mark();
    };
    openSearch = () => { searching = 1; root.dataset.search = ''; run(); input.focus(); };
    closeSearch = () => {
      const was = searching;
      searching = 0; delete root.dataset.search; input.value = ''; run();
      was && PHONE.matches ? sb.focus() : input.blur();
    };
    S.on(input, 'input', run);
    S.on(input, 'focus', () => { searching = 1; run(); });
    S.on(input, 'blur', () => { PHONE.matches || (searching = 0); });
    S.on(box, 'submit', e => { e.preventDefault(); choose(sel); });
    S.on(input, 'keydown', e => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step || !res.length) return;
      e.preventDefault();
      sel = (sel + step + res.length) % res.length;
      mark();
    });
  }

  // Section drawer: the page is pushed aside and made inert.
  if (o.drawer && wrap) {
    const list = o.drawer === true ? items.map(it => ({ label: it.name, href: it.a.hash })) : o.drawer;
    const x = btn('sn-x', L.close, ic(CROSS), () => shut());
    const dr = add(h('div', { class: 'sn-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': L.menu, hidden: '' }, x,
      h('ul', {}, ...list.map(m => {
        // a row that runs an action has no address of its own; without one a link cannot take keyboard focus
        const a = h('a', { href: m.href || '#' }, h('b', {}, m.label), m.hint && h('small', {}, m.hint));
        // wait for the page to slide back before measuring where the section is
        a.onclick = e => { e.preventDefault(); shut(0); setTimeout(() => (m.onSelect ? m.onSelect() : go(m.href)), ms('--dur-out', 150) + 20); };
        return h('li', {}, a);
      }))));
    const burger = add(btn('sn-burger', L.menu, ic(BARS), () => openD()), bar);
    burger.setAttribute('aria-haspopup', 'dialog');
    root.dataset.hasDrawer = '';
    wrap.classList.add('sn-page');
    openD = () => {
      if (dOpen) return;
      closeMenu(0);
      dOpen = 1; dr.hidden = false;
      wrap.style.transformOrigin = `0 ${scrollY + innerHeight / 2}px`;
      void dr.offsetWidth; // let the hidden to shown change land before the transition starts
      de.classList.add('sn-pushed');
      wrap.inert = true;
      x.focus({ preventScroll: true });
    };
    shut = (refocus = 1) => {
      if (!dOpen) return;
      dOpen = 0;
      de.classList.remove('sn-pushed');
      wrap.inert = false;
      wrap.style.transition = '';
      wrap.style.removeProperty('--sn-dx');
      setTimeout(() => { dOpen || (dr.hidden = true); }, ms('--dur-out', 150));
      refocus && burger.focus({ preventScroll: true });
    };
    S.on(d, 'click', e => { dOpen && !dr.contains(e.target) && !burger.contains(e.target) && shut(); });
    drag(de, {
      start: dx => { if (!dOpen || dx > 0) return false; wrap.style.transition = 'none'; },
      move: dx => { still() || wrap.style.setProperty('--sn-dx', Math.min(0, dx) + 'px'); },
      end: (dx, v, cancel) => { wrap.style.transition = ''; !cancel && (dx < -70 || v < -0.4) ? shut() : wrap.style.removeProperty('--sn-dx'); },
    }, S, 1);
  }

  // Focus mode: the nav steps aside while the visitor works; the pip is the way back.
  const FIELD = 'input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=reset]),textarea,select,[contenteditable]';
  const sync = () => root.toggleAttribute('data-away', !!(awayEl || awayField));
  const pip = add(btn('sn-pip', L.show, ic(UP), () => { awayEl = null; awayField = 0; sync(); (items[0]?.a || bar).focus({ preventScroll: true }); }));
  const enter = e => {
    const t = e.target;
    if (!(t instanceof Element) || root.contains(t)) return;
    awayEl = t.closest('[data-focus-mode]');
    if (e.type === 'focusin') awayField = PHONE.matches && t.matches(FIELD) ? 1 : 0;
    sync();
  };
  S.on(d, 'focusin', enter);
  S.on(d, 'pointerdown', enter);
  S.on(d, 'focusout', () => { awayField = 0; setTimeout(sync); });

  // Keyboard: Escape closes the top layer; menus trap focus and take arrow keys.
  S.on(d, 'keydown', e => {
    if (e.key === 'Escape') return void (M ? closeMenu() : searching ? closeSearch() : dOpen && shut());
    if (!M) return;
    const mi = [...pop.querySelectorAll('[role=menuitem]')], ring = M.cover ? [M.anchor, ...mi] : mi;
    const at = ring.indexOf(d.activeElement);
    const step = e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? ring.length - 1 : step ? (at + step + ring.length) % ring.length : -1;
    if (to < 0) return;
    e.preventDefault();
    ring[to].focus({ preventScroll: true });
  });
  S.on(d, 'pointerdown', e => { M && !pop.contains(e.target) && !M.anchor.contains(e.target) && !M.opener.contains(e.target) && closeMenu(0); }, true);

  // Keep clear of fixed things at the bottom-left (the demo tag) and of the on-screen keyboard.
  // Fit: step data-fit up only while something does not fit (the stages for each layout are in nav.css).
  // Phones ask whether a label is cut; the wide bar asks whether its items have run out of room on the left.
  const aw = () => root.style.setProperty('--sn-aw', act && !PHONE.matches ? act.offsetWidth + 12 + 'px' : '0px');
  const fit = () => {
    const labs = [...bar.querySelectorAll('li > :is(a, .sn-tool) > span')];
    if (labs.length && !labs.some(s => s.clientWidth)) return; // labels not laid out right now: keep the last answer
    const wide = !PHONE.matches, max = wide ? 4 : labs.length > 4 ? 2 : 1;
    const cut = () => wide
      ? (aw(), bar.firstElementChild.getBoundingClientRect().left < bar.getBoundingClientRect().left + parseFloat(getComputedStyle(bar).paddingLeft) - 0.5)
      : labs.some(s => s.scrollWidth > s.clientWidth);
    let n = 0;
    delete root.dataset.fit;
    while (n < max && cut()) root.dataset.fit = ++n;
  };
  let gone = 0;
  const measure = () => {
    if (gone) return;
    fit();
    let lift = 0;
    if (PHONE.matches) d.querySelectorAll(o.avoid || 'studio-badge,[data-nav-avoid]').forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.height && r.bottom > innerHeight - 80) lift = Math.max(lift, innerHeight - r.top);
    });
    de.style.setProperty('--sn-lift', lift + 'px');
    aw();
    if (tEl) {
      const first = bar.querySelector('li')?.getBoundingClientRect().left || 0, left = tEl.getBoundingClientRect().left;
      const w = first - left - 24;
      tEl.style.maxWidth = PHONE.matches ? '' : (w < 72 ? 0 : w) + 'px'; // no room for a readable title: show none
    }
    tick();
  };
  const vv = window.visualViewport;
  const kb = () => root.style.setProperty('--sn-kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px');
  if (vv) { S.on(vv, 'resize', kb); S.on(vv, 'scroll', kb); }
  S.on(window, 'resize', measure);
  S.on(window, 'load', measure);
  const mo = new MutationObserver(measure);
  mo.observe(d.body, { childList: true });
  measure();
  d.fonts?.ready.then(measure);
  // Items change size when a font arrives or a theme changes: fit again, outside the observer's own pass.
  const ro = new ResizeObserver(() => requestAnimationFrame(measure));
  [...bar.children].forEach(c => ro.observe(c));

  // State memory for the page scroll position.
  const mem = o.remember === false ? null : remember('scroll', () => scrollY, y => requestAnimationFrame(() => scrollTo(0, y)));
  root.dataset.ready = '';

  return {
    setBadge, clearBadge, closeMenu,
    openDrawer: () => openD(), closeDrawer: () => shut(),
    openSearch: () => openSearch(), closeSearch: () => closeSearch(),
    get active() { return cur?.id || null; },
    destroy() {
      gone = 1;
      closeMenu(0); shut(0);
      S.end(); io.disconnect(); mo.disconnect(); ro.disconnect(); mem?.stop();
      cancelAnimationFrame(raf);
      made.forEach(e => e.remove());
      items.forEach(x => { x.a.removeAttribute('aria-current'); clearBadge(x.id); });
      wrap?.classList.remove('sn-page');
      ['slim', 'away', 'search', 'menu', 'ready', 'fit', 'hasAction', 'hasSearch', 'hasDrawer'].forEach(k => delete root.dataset[k]);
      de.style.removeProperty('--sn-lift');
    },
  };
}
