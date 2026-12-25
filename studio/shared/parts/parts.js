// Parts kit: interface parts built on the browser's own controls. Vanilla ES module, no dependencies.
// Grouped the way README.md is: inputs, menus, disclosure and help, layers over the page, status and feedback.
// Import only what a page uses; initParts() wires everything that needs no options.

const doc = document
const rm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
// Durations come from the CSS tokens (which follow shared/motion.css), so CSS and JS never disagree.
const ms = (el, k = 'out') => {
  const v = getComputedStyle(el).getPropertyValue('--pk-dur-' + k).trim(), n = parseFloat(v)
  return isNaN(n) ? (k === 'in' ? 250 : 150) : /ms$/.test(v) ? n : n * 1000
}
const EASE = 'cubic-bezier(.23,1,.32,1)'
const wait = t => new Promise(r => setTimeout(r, t))
let seq = 0
const uid = p => `pk-${p}-${++seq}`
const h = (tag, cls, text) => {
  const e = doc.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  if (tag === 'button') e.type = 'button'
  return e
}
const attr = (e, o) => { for (const k in o) e.setAttribute(k, o[k]); return e }
// Layers are appended next to their trigger's dialog or themed wrapper so they inherit tokens.
const hostOf = a => (a && a.closest && a.closest('dialog,[data-pk-host]')) || doc.body
const canPop = 'popover' in HTMLElement.prototype
const showLayer = el => {
  if (canPop) { el.popover = 'manual'; el.matches(':popover-open') || el.showPopover() }
  el.classList.add('pk-open')
}
const hideLayer = el => {
  el.classList.remove('pk-open', 'pk-closing')
  if (canPop && el.isConnected && el.matches(':popover-open')) el.hidePopover()
}
// Each init runs once per element, so initParts() can follow manual calls.
const once = (el, k) => el['__pk' + k] ? false : (el['__pk' + k] = true)
const refocus = el => { if (el && el.isConnected && el.focus) el.focus() }

// Position a fixed layer against a rect; flips and clamps to stay on screen,
// and sets transform-origin so the layer grows from the control that opened it.
function place(el, r, prefer = 'bottom', align = 'start') {
  const w = el.offsetWidth, hh = el.offsetHeight, vw = doc.documentElement.clientWidth, vh = innerHeight, g = 6, m = 8
  let top = prefer === 'top' ? r.top - hh - g : r.bottom + g
  if (prefer === 'top' ? top < m : top + hh > vh - m) {
    const alt = prefer === 'top' ? r.bottom + g : r.top - hh - g
    if (alt >= m && alt + hh <= vh - m) top = alt
  }
  top = Math.max(m, Math.min(top, vh - hh - m))
  let left = align === 'center' ? (r.left + r.right) / 2 - w / 2 : align === 'end' ? r.right - w : r.left
  left = Math.max(m, Math.min(left, vw - w - m))
  el.style.left = left + 'px'
  el.style.top = top + 'px'
  el.style.transformOrigin = `${Math.max(0, Math.min(w, (r.left + r.right) / 2 - left))}px ${top >= r.bottom ? '0' : '100%'}`
}

const arrows = (e, btns) => {
  const i = btns.indexOf(doc.activeElement), n = btns.length, k = e.key
  const j = k === 'ArrowDown' ? i + 1 : k === 'ArrowUp' ? (i < 0 ? n - 1 : i - 1) : k === 'Home' ? 0 : k === 'End' ? n - 1 : null
  if (j == null) return false
  e.preventDefault()
  btns[(j + n) % n].focus()
  return true
}

/* ==================== Inputs ==================== */

/* Picker fields */
// Show or clear the error under a .pk-field control.
export function setFieldError(input, msg) {
  const e = input.closest('.pk-field').querySelector('.pk-error')
  e.id = e.id || uid('err')
  e.textContent = msg || ''
  e.hidden = !msg
  msg ? input.setAttribute('aria-invalid', 'true') : input.removeAttribute('aria-invalid')
  const ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
  if (!ids.includes(e.id)) input.setAttribute('aria-describedby', [...ids, e.id].join(' '))
}

// Wheel for a short ordered <select> on touch devices. The select stays the accessible control.
export function initWheel(sel, o = {}) {
  if (!(o.force || matchMedia('(pointer:coarse)').matches) || !once(sel, 'wh')) return
  const H = 44, wrap = h('div', 'pk-wheel-wrap'), w = attr(h('div', 'pk-wheel'), { 'aria-hidden': 'true' })
  const rows = [...sel.options].map((op, i) => {
    const row = h('div', '', op.textContent)
    row.onclick = () => go(i, true)
    w.append(row)
    return row
  })
  let t
  const mark = i => rows.forEach((row, j) => row.toggleAttribute('data-on', j === i))
  const go = (i, smooth) => w.scrollTo({ top: i * H, behavior: smooth && !rm() ? 'smooth' : 'auto' })
  const settle = () => {
    const i = Math.max(0, Math.min(rows.length - 1, Math.round(w.scrollTop / H)))
    mark(i)
    if (sel.selectedIndex === i) return
    sel.selectedIndex = i
    sel.dispatchEvent(new Event('input', { bubbles: true }))
    sel.dispatchEvent(new Event('change', { bubbles: true }))
  }
  w.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(settle, 90) }, { passive: true })
  sel.addEventListener('change', () => { mark(sel.selectedIndex); go(sel.selectedIndex) })
  wrap.append(w)
  sel.after(wrap)
  sel.classList.add('pk-sr')
  mark(sel.selectedIndex)
  go(sel.selectedIndex)
}

/* Slider */
// root: .pk-slider holding a label, an <output> and an <input type="range">. The paired number input is added here.
export function initSlider(root, o = {}) {
  if (!once(root, 'sl')) return
  const r = root.querySelector('input[type=range]'), out = root.querySelector('output'), lab = root.querySelector('label')
  let num = root.querySelector('input[type=number]')
  const fmt = o.format || String, min = +r.min || 0, max = r.max === '' ? 100 : +r.max, step = +r.step || 1
  if (!num) {
    num = h('input', 'pk-input')
    num.type = 'number'
    root.append(num)
  }
  attr(num, { min, max, step, inputmode: 'decimal', 'aria-label': o.exactLabel || `${lab ? lab.textContent.trim() : 'Value'}, exact value` })
  const ticks = o.ticks ?? root.dataset.pkTicks
  if (ticks != null && ticks !== false && !root.querySelector('.pk-slider-ticks')) {
    const t = h('div', 'pk-slider-ticks')
    t.style.setProperty('--pk-ticks', ticks === true || ticks === '' ? Math.round((max - min) / step) : ticks)
    root.append(t)
  }
  const sync = (from, fire) => {
    if (from === num) { if (num.value === '') return; r.value = num.value } else num.value = r.value
    r.style.setProperty('--pk-p', (r.value - min) / (max - min || 1))
    const text = fmt(+r.value)
    if (out) out.textContent = text
    r.setAttribute('aria-valuetext', text)
    fire && o.onInput && o.onInput(+r.value)
  }
  r.addEventListener('input', () => sync(r, true))
  num.addEventListener('input', () => sync(num, true))
  num.addEventListener('change', () => { num.value = r.value }) // snap what was typed to a valid step
  sync(r)
  return { get value() { return +r.value }, set value(v) { r.value = v; sync(r) } }
}

/* Rating stars */
// fs: fieldset.pk-rating with five radios, an <output> and an optional .pk-rating-clear button.
export function initRating(fs, o = {}) {
  if (!once(fs, 'rt')) return
  const radios = [...fs.querySelectorAll('input[type=radio]')], out = fs.querySelector('output'), clr = fs.querySelector('.pk-rating-clear')
  const words = o.labels || []
  const upd = () => {
    const r = radios.find(x => x.checked), v = r ? +r.value : 0
    if (out) out.textContent = v ? `${v} of ${radios.length}${words[v - 1] ? ', ' + words[v - 1] : ''}` : o.none || 'Not rated yet'
    if (clr) clr.hidden = !v
    return v
  }
  fs.addEventListener('change', () => { const v = upd(); o.onChange && o.onChange(v) })
  if (clr) clr.onclick = () => {
    radios.forEach(r => { r.checked = false })
    upd()
    radios[0].focus()
    o.onChange && o.onChange(0)
  }
  upd()
}

/* Search bar */
// root: .pk-search holding a label and .pk-search-box > input[type=search].
// o.search(query) returns (or resolves to) [{ label, hint?, href?, ... }]. o.onSelect(item) or item.href decides what a pick does.
export function initSearch(root, o) {
  const input = root.querySelector('input'), box = input.parentNode
  const clear = attr(h('button', 'pk-x'), { 'aria-label': o.clearLabel || 'Clear search' })
  const panel = h('div', 'pk-results'), list = attr(h('ul'), { role: 'listbox', id: uid('res'), 'aria-label': o.label || 'Search results' })
  const empty = h('p', 'pk-empty'), status = attr(h('p', 'pk-sr'), { role: 'status' })
  panel.append(list, empty)
  box.append(clear)
  root.append(panel, status)
  attr(input, { role: 'combobox', 'aria-expanded': 'false', 'aria-controls': list.id, 'aria-autocomplete': 'list', autocomplete: 'off' })
  let items = [], act = -1, run = 0, t
  const close = () => {
    panel.hidden = true
    input.setAttribute('aria-expanded', 'false')
    input.removeAttribute('aria-activedescendant')
    act = -1
  }
  const mark = (text, q) => {
    const f = doc.createDocumentFragment(), i = text.toLowerCase().indexOf(q.toLowerCase())
    if (i < 0) f.append(text)
    else f.append(text.slice(0, i), h('mark', '', text.slice(i, i + q.length)), text.slice(i + q.length))
    return f
  }
  const setAct = i => {
    const opts = list.children
    opts[act] && opts[act].setAttribute('aria-selected', 'false')
    act = i
    if (!opts[i]) return input.removeAttribute('aria-activedescendant')
    opts[i].setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', opts[i].id)
    opts[i].scrollIntoView({ block: 'nearest' })
  }
  const pick = it => {
    input.value = it.label
    close()
    if (o.onSelect) o.onSelect(it)
    else if (it.href) location.assign(it.href)
  }
  const search = async () => {
    const q = input.value.trim(), my = ++run
    clear.hidden = !input.value
    if (q.length < (o.minChars || 1)) { close(); status.textContent = ''; return }
    const res = await o.search(q)
    if (my !== run) return // a newer keystroke won
    items = res || []
    list.textContent = ''
    act = -1
    input.removeAttribute('aria-activedescendant')
    items.forEach((it, i) => {
      const li = attr(h('li', 'pk-option'), { role: 'option', id: `${list.id}-${i}`, 'aria-selected': 'false' }), s = h('span')
      s.append(mark(it.label, q))
      li.append(s)
      it.hint && li.append(h('small', '', it.hint))
      li.addEventListener('pointerdown', e => e.preventDefault()) // keep focus in the field
      li.addEventListener('click', () => pick(it))
      list.append(li)
    })
    list.hidden = !items.length
    empty.textContent = items.length ? '' : typeof o.empty === 'function' ? o.empty(q) : o.empty || `Nothing matches "${q}". Check the spelling or try a shorter word.`
    panel.hidden = false
    input.setAttribute('aria-expanded', 'true')
    status.textContent = items.length ? `${items.length} result${items.length > 1 ? 's' : ''}` : empty.textContent
  }
  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(search, o.debounce ?? 120) })
  input.addEventListener('keydown', e => {
    const n = items.length, k = e.key
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault()
      if (panel.hidden) search()
      else if (n) setAct(k === 'ArrowDown' ? (act + 1) % n : (act <= 0 ? n : act) - 1)
    } else if (k === 'Enter' && act >= 0 && !panel.hidden) { e.preventDefault(); pick(items[act]) }
    else if (k === 'Escape' && !panel.hidden) { e.preventDefault(); close() }
  })
  input.addEventListener('blur', () => setTimeout(close, 120))
  input.addEventListener('focus', () => { if (input.value.trim()) search() })
  clear.onclick = () => {
    input.value = ''
    clear.hidden = true
    close()
    status.textContent = 'Search cleared'
    input.focus()
    o.onClear && o.onClear()
  }
  clear.hidden = !input.value
  close()
}

/* ==================== Menus ==================== */

/* One menu component. The overflow button and the context menu both open it. */
let closeOpenMenu = null

// at: an element (anchored) or {x, y} (at a point). items: [{label, onSelect, danger, disabled}] with null as a separator.
export function openMenu(at, items, o = {}) {
  closeOpenMenu && closeOpenMenu(false, true)
  const anchor = at instanceof Element ? at : null, prev = o.returnFocus || anchor || doc.activeElement
  const menu = attr(h('div', 'pk-layer pk-menu pk-anim'), { role: 'menu', tabindex: -1, 'aria-label': o.label || o.title || 'Actions' })
  if (o.title) menu.append(h('div', 'pk-menu-title', o.title))
  const btns = [], ac = new AbortController(), opt = { capture: true, signal: ac.signal }, born = Date.now()
  let done = false
  const close = (focus = true, now = false) => {
    if (done) return
    done = true
    if (closeOpenMenu === close) closeOpenMenu = null
    ac.abort()
    anchor && anchor.setAttribute('aria-expanded', 'false')
    const gone = () => { hideLayer(menu); menu.remove() }
    if (now) gone()
    else { menu.classList.add('pk-closing'); setTimeout(gone, ms(menu)) }
    focus && refocus(prev)
    o.onClose && o.onClose()
  }
  items.forEach(it => {
    if (!it) return menu.append(attr(h('div', 'pk-sep'), { role: 'separator' }))
    const b = attr(h('button', 'pk-item', it.label), { role: 'menuitem', tabindex: -1 })
    if (it.danger) b.dataset.danger = ''
    if (it.disabled) b.setAttribute('aria-disabled', 'true')
    b.onclick = () => { if (!it.disabled) { close(); it.onSelect && it.onSelect(it) } }
    menu.append(b)
    btns.push(b)
  })
  hostOf(anchor || prev).append(menu)
  showLayer(menu)
  place(menu, anchor ? anchor.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y }, 'bottom', o.align)
  anchor && anchor.setAttribute('aria-expanded', 'true')
  ;(o.keyboard && btns[0] ? btns[0] : menu).focus({ preventScroll: true })
  menu.onkeydown = e => {
    const k = e.key
    if (arrows(e, btns)) return
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
    else if (k === 'Tab') close()
    else if (k.length === 1 && k !== ' ') {
      const i = btns.indexOf(doc.activeElement), c = k.toLowerCase(), hit = b => b.textContent.trim().toLowerCase().startsWith(c)
      const next = btns.find((b, x) => x > i && hit(b)) || btns.find(hit)
      next && next.focus()
    }
  }
  doc.addEventListener('pointerdown', e => { if (!menu.contains(e.target) && !(anchor && anchor.contains(e.target))) close(false) }, opt)
  addEventListener('scroll', e => { if (Date.now() - born > 350 && !menu.contains(e.target)) close(false) }, opt)
  addEventListener('resize', () => close(false), opt)
  addEventListener('blur', () => close(false), { signal: ac.signal })
  closeOpenMenu = close
  return close
}

// A three-dot button (class pk-more, with an aria-label) that opens the same menu.
export function attachOverflowMenu(btn, items, o = {}) {
  let close = null
  attr(btn, { 'aria-haspopup': 'menu', 'aria-expanded': 'false' })
  const open = kb => { close = openMenu(btn, typeof items === 'function' ? items(btn) : items, { align: 'end', ...o, keyboard: kb, onClose: () => { close = null } }) }
  btn.addEventListener('click', e => close ? close() : open(e.detail === 0))
  btn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' && !close) { e.preventDefault(); open(true) } })
}

// Press and hold (450ms, cancelled by 10px of movement), right-click, and the keyboard Menu key / Shift+F10.
export function attachContextMenu(el, items, o = {}) {
  let t, sx, sy, fired = false
  const list = () => typeof items === 'function' ? items(el) : items
  const cancel = () => clearTimeout(t)
  const on = (n, fn, opt) => el.addEventListener(n, fn, opt)
  el.classList.add('pk-ctx')
  on('contextmenu', e => {
    e.preventDefault()
    if (fired) return
    const kb = e.button !== 2 && e.pointerType !== 'touch' && !e.ctrlKey
    openMenu(kb ? el : { x: e.clientX, y: e.clientY }, list(), { ...o, returnFocus: el, keyboard: kb })
  })
  on('pointerdown', e => {
    fired = false
    cancel()
    if (e.pointerType === 'mouse' || e.button) return
    sx = e.clientX
    sy = e.clientY
    t = setTimeout(() => { fired = true; openMenu({ x: sx, y: sy }, list(), { ...o, returnFocus: el }) }, o.delay || 450)
  })
  on('pointermove', e => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel() })
  ;['pointerup', 'pointercancel', 'pointerleave'].forEach(n => on(n, cancel))
  // The lift after a long press must not also activate the item underneath.
  on('click', e => { if (fired) { fired = false; e.preventDefault(); e.stopPropagation() } }, true)
}

/* ==================== Disclosure and help ==================== */

/* Accordion */
// root: a wrapper holding details.pk-acc (or one details). One-open-at-a-time when o.single is true
// or the details share a name attribute (which is also what gives that behaviour with JavaScript off).
export function initAccordion(root, o = {}) {
  if (!once(root, 'acc')) return
  const all = root.matches('details') ? [root] : [...root.querySelectorAll('details.pk-acc')]
  const single = o.single ?? all.some(d => d.hasAttribute('name'))
  const anims = new WeakMap()
  const setOpen = (d, open) => {
    const body = d.querySelector('.pk-acc-body'), old = anims.get(d)
    if (!body || !body.animate) { d.open = open; return }
    const from = old ? body.offsetHeight : null // interrupted: carry on from where it is
    old && old.cancel()
    if (open) d.open = true
    d.classList.toggle('pk-closing', !open)
    const full = body.offsetHeight, start = from ?? (open ? 0 : full)
    // Reduced motion: no height travel, just a quick fade.
    const frames = rm() ? { opacity: open ? [0, 1] : [1, 0] } : { height: [start + 'px', (open ? full : 0) + 'px'], opacity: open ? [0, 1] : [1, 0] }
    const a = body.animate(frames, { duration: ms(d, open ? 'in' : 'out'), easing: EASE })
    anims.set(d, a)
    a.onfinish = () => {
      anims.delete(d)
      if (!open) d.open = false
      d.classList.remove('pk-closing')
    }
  }
  const closeOthers = d => all.forEach(x => { if (x !== d && x.open && !x.classList.contains('pk-closing')) setOpen(x, false) })
  all.forEach(d => {
    if (single) d.removeAttribute('name') // JavaScript takes over so the others can animate shut
    d.querySelector('summary').addEventListener('click', e => {
      e.preventDefault()
      const open = !d.open || d.classList.contains('pk-closing')
      setOpen(d, open)
      if (open && single) closeOthers(d)
    })
    // Opened by the browser (find-in-page, a #fragment): still keep to one open.
    d.addEventListener('toggle', () => { if (d.open && single) closeOthers(d) })
  })
}

/* Tooltip */
// One short sentence in data-pk-tip (or passed in). Hover, keyboard focus, tap to toggle on touch, Escape to dismiss.
export function initTooltip(el, text) {
  text = text || el.dataset.pkTip
  if (!text || !once(el, 'tip')) return
  const tip = attr(h('div', 'pk-layer pk-tip pk-anim', text), { role: 'tooltip', id: uid('tip') })
  el.setAttribute('aria-describedby', ((el.getAttribute('aria-describedby') || '') + ' ' + tip.id).trim())
  hostOf(el).append(tip)
  let open = false, t, ct, touch = false, ac
  const put = () => place(tip, el.getBoundingClientRect(), 'top', 'center')
  const show = () => {
    clearTimeout(t)
    clearTimeout(ct)
    tip.classList.remove('pk-closing')
    if (open) return
    open = true
    showLayer(tip)
    put()
    ac = new AbortController()
    const opt = { capture: true, signal: ac.signal }
    doc.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide() } }, opt)
    doc.addEventListener('pointerdown', e => { if (!el.contains(e.target) && !tip.contains(e.target)) hide() }, opt)
    addEventListener('scroll', put, { ...opt, passive: true })
  }
  const hide = () => {
    clearTimeout(t)
    if (!open) return
    open = false
    ac.abort()
    tip.classList.add('pk-closing')
    ct = setTimeout(() => hideLayer(tip), ms(tip))
  }
  const later = () => { clearTimeout(t); t = setTimeout(hide, 120) }
  el.addEventListener('pointerenter', e => {
    touch = e.pointerType !== 'mouse'
    if (!touch) { clearTimeout(t); t = setTimeout(show, 120) }
  })
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') later() })
  tip.addEventListener('pointerenter', () => clearTimeout(t)) // the tip itself can be hovered
  tip.addEventListener('pointerleave', later)
  el.addEventListener('focus', () => { if (!touch && el.matches(':focus-visible')) show() })
  el.addEventListener('blur', () => { touch = false; hide() })
  el.addEventListener('click', () => { if (touch) open ? hide() : show() })
}

/* Breadcrumbs */
// On phones, trails of four or more collapse their middle items behind a "show full path" button.
export function initBreadcrumbs(nav) {
  const lis = [...nav.querySelectorAll('li')]
  if (lis.length < 4 || !once(nav, 'bc')) return
  lis.slice(1, -2).forEach(li => { li.dataset.mid = '' })
  const li = h('li', 'pk-crumb-more'), b = attr(h('button', '', '...'), { 'aria-label': 'Show full path' })
  li.append(b)
  lis[0].after(li)
  nav.classList.add('pk-crumbs-collapsed')
  b.onclick = () => {
    nav.classList.remove('pk-crumbs-collapsed')
    li.remove()
    refocus(lis[1].querySelector('a'))
  }
}

/* ==================== Layers over the page ==================== */

/* Shared by the three dialog parts */
/* Back button. An open dialog layer owns one history entry, so Back closes the layer and the page stays.
   Closing any other way takes that entry out again, but only while it is still the current one.
   Opt out with { history: false } or data-pk-history="off". If the page pushes an entry of its own
   in the same turn as the open call, the kit sees that and leaves history to the page. */
const hist = [], tok = Math.random().toString(36).slice(2)
let seen = 0, hn = 0
const hid = () => { try { return (history.state || 0).pkLayer } catch { return 0 } }
const mark = () => { try { seen = [history.length, history.state] } catch { seen = 0 } }
// Our entry is on top and its layer is gone: step back over it (one at a time, checked each time).
// Stepping back takes a moment, so a layer opened meanwhile waits in `after` for its own entry.
let busy = 0, after = []
function settle() {
  busy = 0
  trim()
  if (!busy) for (const f of after.splice(0)) f()
}
function trim() {
  const t = hist[hist.length - 1]
  if (!t || !t.dead || hid() !== t.id) return
  hist.pop()
  try { history.back() } catch { return }
  clearTimeout(busy)
  return busy = setTimeout(settle, 500)
}
// The browser puts the page back where it was when the entry was made. Closing a layer should not move the page.
let keep = 0
const hold = () => { keep = [scrollX, scrollY] }
function track(d, close, off) {
  const t = { close }, base = seen
  if (off || d.dataset.pkHistory === 'off' || !base) return t
  const push = () => {
    try {
      if (!d.open) return
      t.id = tok + ++hn
      t.url = location.href
      history.pushState({ pkLayer: t.id }, '')
      hist.push(t)
      mark()
    } catch { /* history is not available here: the layer still works */ }
  }
  queueMicrotask(() => {
    try { if (history.length !== base[0] || history.state !== base[1]) return } catch { return }
    busy ? after.push(push) : push()
  })
  return t
}
addEventListener('popstate', () => {
  mark()
  const id = hid(), i = hist.findIndex(t => t.id === id)
  // Landed on a layer's entry: close what sat above it. Landed elsewhere on the same address: close all.
  // A different address is a #link followed from inside a layer, which is not a Back.
  if (i >= 0 || (hist[0] && hist[0].url === location.href))
    for (const t of hist.splice(i + 1)) t.dead || (hold(), t.close(null))
  clearTimeout(busy)
  settle()
  if (keep) {
    const [left, top] = keep
    keep = 0
    requestAnimationFrame(() => scrollTo({ left, top, behavior: 'instant' }))
  }
})
for (const t of ['pointerdown', 'keydown', 'click']) addEventListener(t, mark, true)
mark()

// One open-until-closed session on a <dialog>: animated close, Escape, Back, focus return, listener cleanup.
function session(d, prev, noHistory) {
  const ac = new AbortController(), signal = ac.signal
  let val = null, closing = false
  const close = async v => {
    if (closing) return
    closing = true
    val = v === undefined ? null : v
    d.classList.add('pk-closing')
    await wait(ms(d))
    d.open && d.close()
  }
  const t = track(d, close, noHistory)
  const closed = new Promise(res => d.addEventListener('close', () => {
    ac.abort()
    d.classList.remove('pk-closing')
    refocus(prev)
    if (hist.includes(t)) { t.dead = 1; trim() && hold() }
    res(val)
  }, { once: true }))
  d.addEventListener('cancel', e => { e.preventDefault(); close(null) }, { signal })
  closed.close = close
  return { closed, close, signal }
}

/* Modal. d is a <dialog class="pk-modal pk-anim"> in the page. Buttons with data-pk-close close it;
   the promise resolves with that button's value (null on Escape). */
export function openModal(d, o = {}) {
  const s = session(d, o.returnFocus || doc.activeElement, o.history === false)
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-pk-close]')
    if (b) s.close(b.value || b.dataset.pkClose || null)
    else if (o.dismissOnBackdrop && e.target === d) s.close(null)
  }, { signal: s.signal })
  d.showModal()
  return s.closed
}

/* Bottom sheet with grabber. d is a <dialog class="pk-sheet pk-anim">. Two heights on phones, a side panel from 720px.
   The sheet moves with transform only; --pk-rest keeps the scrollable area equal to the part on screen. */
export function openSheet(d, o = {}) {
  const s = session(d, o.returnFocus || doc.activeElement, o.history === false), { signal } = s
  const dets = o.detents || [.5, .92], last = dets.length - 1
  const body = d.querySelector('.pk-sheet-body'), grab = d.querySelector('.pk-grab')
  const wide = () => matchMedia('(min-width:720px)').matches
  const px = i => Math.round(innerHeight * dets[i]) // visible height at detent i
  const css = (k, v) => d.style.setProperty(k, v + 'px')
  let cur = 0, pid = null, drag = false, sx, sy, y0, y = 0, ly, lt, vel = 0, justDragged = false, restT
  const set = i => {
    cur = Math.max(0, Math.min(last, i))
    y = px(last) - px(cur)
    css('--pk-sheet-h', px(last))
    css('--pk-y', y)
    clearTimeout(restT)
    // Growing the scroll area happens off screen at once; shrinking it waits for the slide to finish.
    restT = setTimeout(() => css('--pk-rest', y), cur === last || rm() ? 0 : ms(d, 'in'))
    d.classList.toggle('pk-full', cur === last)
    grab && grab.setAttribute('aria-expanded', cur === last)
  }
  const on = (n, fn, opt) => d.addEventListener(n, fn, { signal, ...opt })
  on('click', e => {
    if (e.target.closest('[data-pk-close]') || e.target === d) s.close(null)
    else if (e.target === grab && !justDragged) set(cur === last ? 0 : cur + 1)
  })
  on('keydown', e => {
    if (e.target !== grab) return
    if (e.key === 'ArrowUp') { e.preventDefault(); set(cur + 1) }
    if (e.key === 'ArrowDown') { e.preventDefault(); set(cur - 1) }
  })
  on('pointerdown', e => {
    if (wide() || e.button || e.target === d) return
    const inBody = body && body.contains(e.target)
    if (inBody ? cur === last : e.target.closest('button,a,input,select,textarea') && e.target !== grab) return
    pid = e.pointerId
    sx = e.clientX
    sy = ly = e.clientY
    lt = e.timeStamp
    y0 = new DOMMatrixReadOnly(getComputedStyle(d).transform).m42 // wherever it is now, even mid-slide
    vel = 0
    drag = false
  })
  on('pointermove', e => {
    if (e.pointerId !== pid) return
    const dy = e.clientY - sy, dx = e.clientX - sx
    if (!drag) {
      if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return
      if (Math.abs(dx) > Math.abs(dy)) { pid = null; return } // direction lock: not a vertical drag
      drag = true
      d.classList.add('pk-dragging')
      clearTimeout(restT)
      css('--pk-rest', 0)
      try { d.setPointerCapture(pid) } catch {}
    }
    y = Math.max(0, Math.min(y0 + dy, px(last) - 40))
    css('--pk-y', y)
    if (e.timeStamp > lt) vel = (e.clientY - ly) / (e.timeStamp - lt)
    ly = e.clientY
    lt = e.timeStamp
  })
  const end = e => {
    if (e.pointerId !== pid) return
    pid = null
    if (!drag) return
    drag = false
    justDragged = true
    setTimeout(() => { justDragged = false }, 60)
    d.classList.remove('pk-dragging')
    const vis = px(last) - y, proj = vis - vel * 180 // visible height now, and where a flick would land
    // A flick dismisses only from the lowest height; from higher up it steps down first.
    if ((cur ? vis : proj) < px(0) * .62) return s.close(null)
    let best = 0
    dets.forEach((_, i) => { if (Math.abs(px(i) - proj) < Math.abs(px(best) - proj)) best = i })
    set(best)
  }
  on('pointerup', end)
  on('pointercancel', end)
  addEventListener('resize', () => set(cur), { signal })
  set(o.start || 0)
  d.showModal()
  s.closed.then(() => {
    clearTimeout(restT)
    d.classList.remove('pk-full', 'pk-dragging')
    ;['--pk-sheet-h', '--pk-y', '--pk-rest'].forEach(k => d.style.removeProperty(k))
  })
  return s.closed
}

/* Action sheet. Resolves with the chosen action's value (or label), or null on Cancel. */
export function openActionSheet({ title, message, actions = [], cancelLabel = 'Cancel', anchor, history: back } = {}) {
  const prev = doc.activeElement
  if (anchor && matchMedia('(min-width:600px)').matches) {
    // Wide screens with an anchor: a small anchored menu. Escape or an outside click is the Cancel.
    return new Promise(res => {
      let picked = false
      openMenu(anchor, actions.map(a => ({ ...a, onSelect: () => { picked = true; res(a.value ?? a.label); a.onSelect && a.onSelect() } })),
        { title, label: title, keyboard: true, onClose: () => setTimeout(() => picked || res(null)) })
    })
  }
  const d = h('dialog', 'pk-as pk-anim'), g = h('div', 'pk-as-group'), s = session(d, prev, back === false)
  if (title) {
    const hd = h('div', 'pk-as-head'), t = h('strong', '', title)
    t.id = uid('as')
    d.setAttribute('aria-labelledby', t.id)
    hd.append(t)
    message && hd.append(h('p', '', message))
    g.append(hd)
  } else d.setAttribute('aria-label', 'Choose an action')
  const btns = actions.map(a => {
    const b = h('button', 'pk-item', a.label)
    if (a.danger) b.dataset.danger = ''
    b.onclick = () => { s.close(a.value ?? a.label); s.closed.then(() => a.onSelect && a.onSelect()) }
    g.append(b)
    return b
  })
  const c = h('button', 'pk-item pk-as-cancel', cancelLabel)
  c.onclick = () => s.close(null)
  btns.push(c)
  d.append(g, c)
  d.addEventListener('click', e => e.target === d && s.close(null), { signal: s.signal })
  d.addEventListener('keydown', e => arrows(e, btns), { signal: s.signal })
  hostOf(prev).append(d)
  d.showModal()
  c.focus() // never rest on a destructive choice
  return s.closed.then(v => { d.remove(); return v })
}

/* ==================== Status and feedback ==================== */

/* Banner */
// banner(regionEl, { kind: 'info' | 'caution' | 'problem', message, action, onAction, dismissible }). Returns a remove function.
export function banner(regionEl, o) {
  const b = attr(h('div', 'pk-banner'), { role: 'status', 'data-kind': o.kind || 'info' }), p = h('p')
  const close = () => {
    const had = b.contains(doc.activeElement)
    b.remove()
    if (had) { regionEl.tabIndex = -1; regionEl.focus() }
    o.onClose && o.onClose()
  }
  b.append(p)
  if (o.action) {
    const a = h('button', 'pk-banner-action', o.action)
    a.onclick = () => o.onAction && o.onAction(close)
    b.append(a)
  }
  if (o.dismissible !== false) {
    const x = attr(h('button', 'pk-x'), { 'aria-label': 'Dismiss message' })
    x.onclick = close
    b.append(x)
  }
  regionEl.prepend(b)
  setTimeout(() => { p.textContent = o.message }, 30) // text lands after the live region exists
  return close
}

/* Toast with undo */
let region, closeToast

// toast('Removed Kuari Pass', { action: 'Undo', onAction() {...} }). Returns a function that dismisses it.
export function toast(message, o = {}) {
  closeToast && closeToast()
  if (!region) region = attr(h('div', 'pk-layer pk-toasts'), { role: 'status', 'aria-live': 'polite' })
  const host = hostOf(o.host)
  if (region.parentNode !== host) host.append(region)
  hideLayer(region)
  showLayer(region) // re-shown so it sits above any layer opened since
  const t = h('div', 'pk-toast pk-anim')
  t.append(h('span', '', message))
  let left = o.duration || 6000, started = 0, timer, holds = 0, gone = false
  const close = async () => {
    if (gone) return
    gone = true
    if (closeToast === close) closeToast = null
    clearTimeout(timer)
    doc.removeEventListener('keydown', key)
    t.classList.add('pk-closing')
    await wait(ms(region))
    t.remove()
    if (!region.children.length) hideLayer(region)
    o.onClose && o.onClose()
  }
  const act = () => { close(); o.onAction && o.onAction() }
  const run = () => { if (holds > 0 && --holds) return; started = Date.now(); timer = setTimeout(close, left) }
  const hold = () => { if (holds++) return; clearTimeout(timer); left = Math.max(1500, left - (Date.now() - started)) }
  // Ctrl/Cmd+Z runs the action too, so keyboard users are not racing the timer.
  const key = e => {
    if (o.onAction && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.closest('input,textarea,[contenteditable]')) { e.preventDefault(); act() }
  }
  if (o.action) {
    const b = h('button', '', o.action)
    b.onclick = act
    t.append(b)
  }
  t.addEventListener('pointerenter', hold)
  t.addEventListener('pointerleave', run)
  t.addEventListener('focusin', hold)
  t.addEventListener('focusout', run)
  doc.addEventListener('keydown', key)
  // Inserted a beat after the live region exists so screen readers announce it.
  setTimeout(() => { if (!gone) { region.append(t); run() } }, 30)
  closeToast = close
  return close
}

/* Avatar stack */
// avatarStack(el, { names: [...], max: 4, label: '7 of 10 places taken' })
export function avatarStack(el, { names = [], max = 4, label, pattern } = {}) {
  el.classList.add('pk-avatars')
  el.textContent = ''
  attr(el, { role: 'img', 'aria-label': label || `${names.length} people` })
  names.slice(0, max).forEach(name => {
    const a = h('span', 'pk-avatar', name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())
    let x = 7
    for (const c of name) x = (x * 31 + c.charCodeAt(0)) % 360
    a.style.setProperty('--pk-h', x)
    if (pattern) a.dataset.pattern = ''
    el.append(a)
  })
  if (names.length > max) el.append(h('span', 'pk-avatar pk-avatar-more', '+' + (names.length - max)))
}

/* ==================== Wiring ==================== */

/* Wire everything declarative under root */
export function initParts(root = doc) {
  const each = (sel, fn) => root.querySelectorAll(sel).forEach(fn)
  each('[data-pk-tip]', e => initTooltip(e))
  each('[data-pk-accordion]', e => initAccordion(e))
  each('.pk-slider', e => initSlider(e))
  each('.pk-crumbs', initBreadcrumbs)
  each('.pk-rating', e => initRating(e))
  each('select[data-pk-wheel]', e => initWheel(e))
  each('.pk-banner .pk-x', x => { if (!x.onclick) x.onclick = () => x.closest('.pk-banner').remove() })
}
