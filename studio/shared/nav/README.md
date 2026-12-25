# Studio nav kit

One navigation bar for every page, plus the gesture and state helpers that go with it. Phones (under 768 px) get a floating bar at the bottom; wider screens get a bar along the top. One `initNav()` call, themed only through CSS variables. Vanilla ES modules, no dependencies, no network requests. With JavaScript off the nav is a plain list of in-page links that works.

Test page: `shared/nav/demo.html` (three themes, every feature). Test results: `nav.spec.md`.

## Wire it up

### 1. Styles (order matters)

```html
<link rel="stylesheet" href="../../shared/motion.css">   <!-- first: durations and curves -->
<link rel="stylesheet" href="../../shared/nav/nav.css">
<!-- then your own CSS, which sets the --nav-* variables -->
```

Import `shared/motion.css` first. The kit takes `--dur-in`, `--dur-out`, `--ease-out`, `--dur-max` and `--scale-from` from it, so the nav moves like the rest of the studio. Where that file is not loaded the kit falls back to the same values (250 ms, 150 ms, `cubic-bezier(0.23, 1, 0.32, 1)`, 400 ms, 0.95).

### 2. Markup

```html
<body>
  <nav data-studio-nav aria-label="Page sections">
    <ul>
      <li><a href="#overview" data-icon-anim="draw">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="..."/></svg><span>Overview</span></a></li>
      <li><a href="#plans" data-icon-anim="bounce"><svg ...>...</svg><span>Plans</span></a></li>
      <!-- five items at most -->
    </ul>
  </nav>

  <div data-nav-page>            <!-- everything else on the page goes in here -->
    <h1 data-collapsing-title>Aangan 27</h1>
    <section id="overview">...</section>
    <section id="plans">...</section>
  </div>
</body>
```

- `<nav data-studio-nav>` is a direct child of `<body>` and sits **outside** `[data-nav-page]`. The section drawer transforms the page wrapper and makes it inert; the nav must not be inside it.
- Each item is `li > a[href="#section-id"]` holding one inline `<svg>` (24 by 24 viewBox, stroked shapes, no colour attributes: the kit colours it) and one `<span>` label. An item's id in the API is its hash without `#`, or `data-nav-item="id"` if you set one.
- Short labels read best, but the bar copes with long ones by itself: when a label would be cut it first drops every label to a 10 px floor and sizes each item to its own label, and if five or more items still do not fit it shows icons with the label of the current item only (the other labels stay in each link's accessible name). An ellipsis is the last resort.
- At 320 px wide in the default theme, five items keep every label visible up to about 8 letters each on their own, 7 with the action button, and 4 to 5 with the action button and Search; beyond that you get icons plus the current label.
- The wide bar measures itself the same way, so there is no width at which five items, Search and the action button collide. When the items run out of room it steps down, stopping as soon as they fit: gaps and padding tighten and the search field narrows; then the menu and action buttons lose their captions; then items show icons, with a label on the current one only; last, icons alone. A hidden label stays the link's accessible name and appears under its icon on hover and keyboard focus. In the demo (menu button, five items, Search, action button) labels of 4 to 8 letters all stay visible from 768 px up in the default theme, and nothing tightens from about 1,024 px.
- Give the page wrapper its own `background`, so it reads as a sheet when the drawer pushes it aside.

### 3. Init

```js
import { initNav, initSwipeTabs, initSwipeBack, remember } from '../../shared/nav/nav.js';

const nav = initNav(document.querySelector('[data-studio-nav]'), {
  actions: [
    { label: 'Book a visit', href: '#visit' },
    { label: 'Download the plan', onSelect: () => openPlan() },
  ],
  shortcuts: {
    plans: [{ label: '3 BHK east', href: '#plan-3e' }, { label: 'Compare plans', onSelect: compare }],
  },
  search: q => index.filter(x => x.label.toLowerCase().includes(q.toLowerCase())),
  drawer: true,
});
```

Everything in the options object is optional. With none, you get the bar and its states.

## Features

### The bar and its states (no options needed)

| Feature | What it does | Your part |
| --- | --- | --- |
| Floating bar | Phones: a bar detached from the screen edges with a blurred backing (solid fallback), clear of the home indicator, of the "Demo site" tag and of the last line of the page. Wide screens: a top bar. | Theme it (see CSS variables). |
| Current section | The item for the section in view gets `aria-current="location"`. Tracked with IntersectionObserver. | Items link to section ids. |
| Compact on scroll | Scrolling down fades the labels and draws the bar in (phones) or slides it 12 px up (wide). The first upward scroll restores it at once. | Nothing. |
| Re-tap to return | Tapping the item for the section you are in goes to the top of that section; tapping it again goes to the top of the page. | Nothing. |
| Icon reaction | The icon reacts once when its item becomes current: `bounce`, `fill` or `draw`. | `data-icon-anim` on the link. `draw` needs stroked shapes. |
| Compact title | As the page's large title scrolls away, a small copy fades into the bar (a strip at the top on phones), tied to the scroll position. | `data-collapsing-title` on the large title. |
| Badges | `nav.setBadge(id, { dot: true })` or `{ count: 3 }`; `nav.clearBadge(id)`. A badge clears itself when the visitor reaches that section, and is announced once through a polite status region. | Call the API. Use a count only when the number matters. |
| Haptic tick | `navigator.vibrate(8)` on section and tab change where the browser has it, and only once the visitor has tapped or pressed a key (browsers refuse it earlier and log the refusal). | Nothing. |

### Menus

| Feature | What it does | Your part |
| --- | --- | --- |
| Action menu | One primary button. It opens a menu of two to four real actions that grows from the button's own corner; the button stays in that corner as the close control. Escape, a tap outside and a second tap close it. Focus is trapped while open and returns to the button. | `actions` |
| Item shortcuts | A small menu for one nav item. Opens on a 450 ms hold (cancelled if the finger moves), right-click, the Menu key, Shift+F10, and a "More for <item>" button that is invisible until focused. The browser's own callout is suppressed on nav items only. | `shortcuts` |

### Search

A search item on phones opens a field docked at the bottom, above the keyboard; on wide screens the field sits in the top bar. The kit owns the field, focus, the results list (combobox and listbox semantics, arrow keys, Enter) and the empty and no-result messages. You supply `search(query)`, which returns `[{ label, hint?, href | onSelect }]` or a promise of it.

### Section drawer

An optional menu of sections. Opening it pushes the page wrapper sideways and slightly back (translate and scale) and makes it inert. It closes by swiping left, tapping the page, Escape or its close button. Pass `drawer: true` to list the nav items, or an array of `{ label, hint?, href | onSelect }`.

### Gesture helpers for your own components

**Swipeable tabs**: `initSwipeTabs(el, { onChange, key })`

```html
<div data-swipe-tabs id="specs">
  <div role="tablist" aria-label="Specifications">
    <button type="button" role="tab" id="t1" aria-controls="p1">Electrical</button>
    <button type="button" role="tab" id="t2" aria-controls="p2">Mechanical</button>
  </div>
  <div data-tab-panels>
    <div role="tabpanel" id="p1" aria-labelledby="t1">...</div>
    <div role="tabpanel" id="p2" aria-labelledby="t2">...</div>
  </div>
</div>
```

A sideways drag moves between panels and the indicator follows the finger, then settles. Arrow keys, Home and End move between tabs. Tab taps switch at once. The kit supplies structure, behaviour and the indicator (`.sn-ind`, coloured by `--nav-accent` or `currentColor`); you style the tabs. With JavaScript off the tab row is hidden and every panel is readable in order. Returns `{ go(i), index, destroy() }`. Give the block an `id` (or pass `key`) so its active tab is remembered.

**Drag to dismiss**: `initSwipeBack(panelEl, { onBack, threshold = 0.33 })`

For any panel, sheet or drawer you open yourself. A rightward drag that starts anywhere on the panel moves it with the finger; past the threshold it leaves and `onBack` runs, otherwise it springs back. It ignores drags that begin on range inputs, text fields, selects, canvases, anything that scrolls sideways and anything inside `[data-no-swipe]`.

### State and focus

**State memory**: `remember(key, getState, setState)` restores at once if a value was saved, and saves to `sessionStorage` on `pagehide` and when the tab is hidden (all wrapped in try/catch). It returns `{ save(), stop() }`; call `save()` after a change you want stored straight away. The kit already remembers the page scroll position and the active tab of each swipeable tab block. Register the rest: tool inputs, filters, an open panel.

**Focus mode**: mark a form, stepper or full-screen tool with `data-focus-mode`. While the visitor is working inside it (focus or a tap), and whenever a text field has focus on a phone, the nav leaves. It returns when they tap or focus elsewhere or scroll the region out of view. A small "Show menu" button stays on screen the whole time.

## `initNav(root, options)`

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `actions` | `[{ label, href \| onSelect, icon? }]` | none | Adds the action button and its menu. |
| `actionIcon` | SVG markup string | a plus that turns into a close | Icon for the action button. |
| `shortcuts` | `{ [itemId]: [{ label, href \| onSelect, icon? }] }` | none | Item shortcuts, per item id. |
| `search` | `(query) => items \| Promise<items>` | none | Adds search. Stale async answers are dropped. |
| `drawer` | `true` or `[{ label, hint?, href \| onSelect }]` | none | Adds the section drawer. Needs a page wrapper. |
| `pageWrapper` | element | `[data-nav-page]` | The element the drawer pushes and makes inert. |
| `title` | string | text of `[data-collapsing-title]` | Text of the compact title. |
| `avoid` | selector | `'studio-badge,[data-nav-avoid]'` | Fixed elements near the bottom edge that the phone bar must sit above. Measured on load, on resize and when body children change. |
| `remember` | boolean | `true` | Save and restore the page scroll position. |
| `onChange` | `(itemId) => void` | none | Called when the current section changes. |
| `labels` | object | English | Override any UI string: `action, search, menu, close, show, more, hint, none, tip, results, fresh`. |

`icon` in menu items is SVG markup you wrote yourself; it is inserted as HTML, so never pass visitor input there.

Returns `{ setBadge, clearBadge, openDrawer, closeDrawer, openSearch, closeSearch, closeMenu, active, destroy }`. `destroy()` removes every listener, observer and element the kit added. The module exports `initNav`, `initSwipeTabs`, `initSwipeBack`, `remember` and `haptic`, and sets no globals.

## CSS variables

Set them on `:root`, `body` or the nav. They inherit, and the kit's defaults have zero specificity, so load order does not matter. The default theme is monochrome: no gradient, no glow.

| Variable | Default | Controls |
| --- | --- | --- |
| `--nav-bg` | `#fff` | Background of bar, menus, drawer, search |
| `--nav-ink` | `#16181d` | Text and icons (inactive items use 66 % of it) |
| `--nav-accent` | same as ink | Current item, action button, badges, focus ring, tab indicator |
| `--nav-accent-ink` | same as bg | Text on the accent (action button, badge) |
| `--nav-action-bg` | same as accent | Fill of the action button alone, when it should differ from the accent |
| `--nav-action-ink` | same as accent ink | Icon and caption on the action button |
| `--nav-border` | ink at 16 % | Hairlines |
| `--nav-radius` | `999px` | Shape of the bar and buttons. Menus and panels use `min(radius, 16px)`. `0px` gives hard edges everywhere. |
| `--nav-blur` | `16px` | Backdrop blur of the bar |
| `--nav-opacity` | `82%` | How solid the bar is over its blur. Use `100%` with `--nav-blur: 0px` for an opaque bar. |
| `--nav-font` | `inherit` | Font family |
| `--nav-label-size` | `0.6875rem` | Label size on phones (wide screens use 1.27 times this) |
| `--nav-label-case` | `none` | `text-transform` of labels |
| `--nav-label-track` | `0` | `letter-spacing` of labels |
| `--nav-shadow` | soft two-layer shadow | Floating bar, menus, search dock |
| `--nav-wide-shadow` | `none` | Shadow under the top bar on wide screens |
| `--nav-page-shadow` | large soft shadow | Shadow of the page while the drawer has pushed it |
| `--nav-icon-stroke` | `1.75` | Icon stroke width |
| `--nav-icon-cap` | `round` | Icon line caps (`square` or `butt` for a technical look) |
| `--nav-gap` | `8px` | Distance between the phone bar and the screen edges |
| `--nav-inset` | `0px` | Wide screens: `0px` is an attached full-width bar; `12px` floats it and applies `--nav-radius` |
| `--nav-z` | `900` | Base z-index (the kit uses up to +3) |

Two complete themes (a soft serif pill and a hard-edged dark technical bar) are at the top of `demo.html`.

Layout the kit handles for you: on phones it pads the bottom of `body` so the bar never covers the last content; on wide screens the nav reserves 60 px at the top and sets `scroll-padding-top` so sections land below the bar. To let a hero run under the top bar, set `[data-studio-nav] { height: 0 }`.

## Behaviour notes

- **Gestures.** Drags are touch and pen only (a mouse drag selects text). A component claims a drag after 10 px, and only if horizontal travel is at least 1.5 times vertical, so vertical scrolling is never taken. Swipeable tabs inside a drag-to-dismiss panel work: the tabs get the drag first, and at the first tab a rightward drag is handed to the panel. The kit sets `touch-action: pan-y pinch-zoom` on tab panels and dismissible panels. Mark a custom slider or a draggable 3D wrapper with `data-no-swipe` if it is not a `<canvas>` or an `<input>`.
- **Motion.** Arrivals take `--dur-in`, departures `--dur-out`, all on `--ease-out`; only transform and opacity animate. Movement linked to the scroll or the finger is not eased. Tab taps and section changes are not animated beyond the single icon reaction. Menus scale from `--scale-from` with a fade, with their origin on the control that opened them, and close the same way. These are CSS transitions, so a second tap or a new drag takes over mid-flight.
- **Reduced motion.** No transforms and no icon animation; states change with a short fade. Tabs switch at once, drag-to-dismiss acts on release without following the finger, the drawer overlays a dimmed page, the compact title snaps in, haptics are off.
- **Accessibility.** One labelled `nav` landmark, real links and buttons, visible focus rings, 44 px targets, Escape closes the top layer and returns focus to what opened it. The compact title is `aria-hidden` because the real title is already on the page. Badge text is part of the link's name ("Plans, 3 new").
- **A tap right after a flick.** Chrome treats a tap within about 200 ms of a fast swipe as "stop the fling" and sends no click. That is the browser, not the kit, and matches how tapping a scrolling page behaves.

## Known limits

- Size: 6.7 KB gzipped JS after minification and 4.2 KB CSS, a little over the 6 KB and 3 KB targets.
- The compact title on wide screens is left out whenever fewer than 72 px remain for it beside the items.
- At 320 px with five items, Search and the action button, an item is 34 to 38 px wide (50 px tall), under the 44 px guideline. Drop Search or the action button on sites where that matters.
- In the compact state on a phone the bar is scaled to 92 %, so with six slots a target is about 43 by 46 px until the visitor scrolls up.
- The action menu is a grow-and-fade from the button's corner, not a frame-by-frame morph of the button's outline: the studio motion rules allow transform and opacity only.
- Swipeable tabs do not animate panel height; the block is as tall as its tallest panel.
- The drawer always opens from the left. Arrow keys in tabs are not mirrored for right-to-left pages.
- On phones the action menu overlaps the end of the bar; the bar dims while it is open.
- The search dock rides above the on-screen keyboard through `visualViewport`; this was checked in emulation, not on a physical phone.

## Sources and credit

The selection of behaviours was prompted by checklists the owner supplied from a third-party creator; the code and the wording here are this project's own.
