# Parts kit

Interface parts for the studio's sites, each built once on the browser's own control and themed through CSS variables. One stylesheet and one vanilla ES module, no dependencies, no network requests.

- Live page with every part in use: `shared/parts/demo.html` (`?theme=dusk` or `?theme=sheet`).
- Test results: `parts.spec.md`.

| Group | Parts | Needs script? |
| --- | --- | --- |
| [Inputs](#inputs) | picker fields (date, time, select, optional wheel), slider, switch, rating stars, search bar | switch: no. Others: enhancement only, except search results |
| [Menus](#menus) | overflow menu, context menu | yes |
| [Disclosure and help](#disclosure-and-help) | accordion, tooltip, breadcrumbs | accordion and breadcrumbs work without it |
| [Layers over the page](#layers-over-the-page) | bottom sheet, modal, action sheet | yes |
| [Status and feedback](#status-and-feedback) | banner, toast with undo, avatar stack | static banners and avatars: no |

## Add it to a site

```html
<link rel="stylesheet" href="../../shared/motion.css">   <!-- first: the kit takes its durations and curve from here -->
<link rel="stylesheet" href="../../shared/parts/parts.css">
<script type="module">
  import { initParts, toast } from '../../shared/parts/parts.js'
  initParts()
</script>
```

`initParts(root = document)` wires everything that needs no options: tooltips (`data-pk-tip`), accordions (`data-pk-accordion`), sliders (`.pk-slider`), breadcrumbs (`.pk-crumbs`), ratings (`.pk-rating`), wheels (`select[data-pk-wheel]`) and banner close buttons. Call it again after adding markup; each element is wired once. To pass options to one part (a slider formatter, rating words), call its own init before `initParts()`. Search, menus, layers and toasts take functions from the site and are called by name.

Import `shared/motion.css` before `parts.css`. If it is missing the kit still works: every motion token has the same numbers as a fallback.

## Theme it

Set these on `:root`. The kit declares them with zero specificity (`:where(:root)`), so your values win whatever the load order. If only part of a page is themed, put the tokens on that wrapper and add `data-pk-host` to it: menus, tooltips and toasts opened from inside are then created in the wrapper and inherit its theme.

| Token | Default | What it paints |
| --- | --- | --- |
| `--pk-surface` | `#fff` | ground of every part |
| `--pk-ink` | `#1b1d22` | text and icons. Toast and tooltip swap ink and surface |
| `--pk-muted` | `#5d6168` | secondary text, quiet icons, empty stars |
| `--pk-accent` | `#1d4fd7` | filled and selected states, primary button |
| `--pk-on-accent` | `#fff` | text on accent |
| `--pk-danger` | `#b3261e` | destructive choices, field errors, problem banner |
| `--pk-caution` | `#8a5a00` | caution banner |
| `--pk-border`, `--pk-border-w` | `#c8ccd3`, `1px` | outlines and dividers |
| `--pk-radius` | `10px` | boxes. `0px` gives hard edges |
| `--pk-round` | `999px` | thumbs, pills, grabber, dots. `0px` gives hard edges |
| `--pk-font`, `--pk-font-label` | `inherit` | body family; labels, numbers and metadata |
| `--pk-focus`, `--pk-focus-offset` | `2px solid` accent, `2px` | the focus ring (an `outline` value) |
| `--pk-shadow` | soft drop | raised layers. Any `box-shadow`: a hard offset, a hairline, or `none` |
| `--pk-scrim` | `rgb(0 0 0 / .42)` | behind the dialog parts |
| `--pk-scheme` | `light` | `light` or `dark`. Native date, time and select chrome follow it |
| `--pk-dur-in`, `--pk-dur-out`, `--pk-dur-micro`, `--pk-ease`, `--pk-scale` | from `motion.css` | motion. Leave alone unless a site needs its own pace |
| `--pk-avatar`, `--pk-avatar-radius` | `36px`, `50%` | avatar size and shape |
| `--pk-crumb-sep` | `"/"` | breadcrumb separator |

The top of `demo.html` has two complete examples: a soft, rounded serif theme on a light ground and a square, monospaced one on a dark ground.

## How it moves

Durations and the curve come from `shared/motion.css`. In this kit that means:

- Dialogs, menus, tooltips and toasts enter over `--dur-in` and leave over the shorter `--dur-out`, by the same path reversed. The sheet goes back down, the side panel goes back to the right.
- Menus and tooltips scale from 0.95 with a fade, and `transform-origin` is set to the point on the trigger they are attached to.
- The bottom sheet tracks the finger directly while dragged and only eases once released. A drag can start while it is still sliding.
- Values never wait on animation. Slider, stars and switch change at once; the switch thumb then glides for `--dur-micro`.
- An accordion tapped twice reverses from where it is. A tooltip re-entered while leaving comes straight back.
- Everything animates transform and opacity only, except the accordion, which animates the height of its content.

Under `prefers-reduced-motion: reduce` nothing travels: layers cross-fade (120 ms in, 80 ms out), the accordion fades without changing height over time, and the sheet and switch jump to position.

---

## Inputs

Shared markup for any labelled control:

```html
<div class="pk-field">
  <label for="start">Start date</label>
  <input class="pk-input" type="date" id="start" aria-describedby="start-hint start-err">
  <p class="pk-hint" id="start-hint">Batches leave on Saturdays.</p>
  <p class="pk-error" id="start-err" hidden></p>
</div>
```

### Picker fields

`.pk-input` styles native `type="date"`, `type="time"` and `<select>` to one height (44 px), border and focus ring, and leaves the browser's own picker in charge. Nothing here needs script.

```js
import { setFieldError } from '.../parts.js'
setFieldError(input, 'Choose a Saturday.')   // shows the message, sets aria-invalid, links it with aria-describedby
setFieldError(input, '')                     // clears it
```

In a dark theme set `--pk-scheme: dark` or the native calendar and clock icons stay dark.

**Wheel.** Add `data-pk-wheel` to a `<select>` holding a short ordered list (roughly three to nine options). On coarse pointers a scroll-snap wheel is shown in its place; the select is kept, visually hidden, as the control that keyboards and screen readers use, and the two stay in sync (the select fires `input` and `change`). On a mouse, or with script off, people get the plain select. `initWheel(select, { force: true })` shows it everywhere. A wheel captures vertical swipes that start on it, so keep it for lists short enough to justify that.

### Slider

```html
<div class="pk-slider" data-pk-ticks>              <!-- one tick per step; data-pk-ticks="5" draws five intervals -->
  <label for="people">People in your group</label>
  <output for="people"></output>
  <input type="range" id="people" min="1" max="10" step="1" value="4">
  <div class="pk-slider-scale"><span>1</span><span>10</span></div>
</div>
```
```js
import { initSlider } from '.../parts.js'
const s = initSlider(el, { format: n => n + ' people', onInput: n => {} })
s.value = 6
```

The script adds a number input bound to the same value, because dragging is a poor way to hit an exact figure. It is labelled from the slider's label ("People in your group, exact value"), accepts typing freely and snaps to a valid step when the field is left. The formatted text goes to the `<output>` and to `aria-valuetext`. The focus ring is drawn on the thumb. Without script the native range still works.

### Switch

```html
<label class="pk-row"><span>Show heights in feet<small>Changes every height on this page.</small></span>
  <input type="checkbox" role="switch" class="pk-switch" id="feet"></label>
```

CSS only. Listen for `change` and apply the setting there and then.

Switch or checkbox: a switch tells people the change has already happened. If the control sits in a form that is sent with a Save or Submit button, nothing has happened yet, so use an ordinary checkbox there. If applying a switch can fail, set it back and explain in a banner.

### Rating stars

```html
<fieldset class="pk-rating">
  <legend>Was this estimate useful?</legend>
  <div class="pk-rating-row">
    <div class="pk-stars">
      <input type="radio" name="est" id="est1" value="1"><label for="est1"><span class="pk-sr">1 star</span></label>
      <!-- 2 to 5 the same way: input, then its label -->
    </div>
    <output></output>
    <button type="button" class="pk-rating-clear" hidden>Clear rating</button>
  </div>
</fieldset>
```
```js
import { initRating } from '.../parts.js'
initRating(el, { labels: ['Not useful', 'A little', 'Useful', 'Very useful', 'Exactly what I needed'], onChange: v => {} })
```

Five real radio buttons, so arrow keys change the value and a form submits it. The stars are drawn on the labels; the script adds the words ("4 of 5, Very useful") and the Clear rating button. Meant for scoring something on the page the person has just used. It is an inline control and has no pop-up form.

### Search bar

```html
<div class="pk-search" role="search">
  <label class="pk-sr" for="q">Find a trek by name or region</label>
  <div class="pk-search-box"><input class="pk-input" type="search" id="q" placeholder="Find a trek by name or region"></div>
</div>
```
```js
import { initSearch } from '.../parts.js'
initSearch(el, {
  search: q => items.filter(/* ... */),           // sync or async; return [{ label, hint?, href?, ...your own fields }]
  onSelect: item => {},                           // omit it and give items an href to navigate instead
  empty: q => `No trek matches "${q}". Try a region such as Sikkim.`,
  label: 'Treks', minChars: 1, debounce: 120,
})
```

The site owns the search function; the kit owns the behaviour around it. The field becomes a combobox with a listbox of results that refreshes as the person types, with the matching text marked. Up and down move through results, Enter picks, Escape closes the list, and the clear button empties the field and keeps focus in it. The number of results, or the empty message, is announced through a polite status region. A slow answer that arrives after a newer keystroke is discarded. Write the empty message so it suggests what to try next. For a no-script fallback, wrap the field in a `<form action>` that leads to a results page.

---

## Menus

One menu component, opened two ways. Build one list of actions per item and hand it to both, so nothing is reachable only by a gesture that some people will never discover:

```js
import { attachOverflowMenu, attachContextMenu } from '.../parts.js'
const actions = row => [
  { label: 'Move to top', onSelect: () => {}, disabled: false },
  null,                                                        // separator
  { label: 'Remove from shortlist', danger: true, onSelect: () => {} },
]
attachOverflowMenu(row.querySelector('.pk-more'), () => actions(row), { label: 'Actions for Kuari Pass' })
attachContextMenu(row, () => actions(row), { label: 'Actions for Kuari Pass' })
```

Inside the menu: items are 44 px tall, arrows, Home, End and first-letter type-ahead move focus, Escape or Tab closes it and focus returns to where it came from. It also closes on an outside press, on scroll and on resize. It is placed to stay on screen and grows from its trigger.

### Overflow menu

```html
<button type="button" class="pk-more" aria-label="More actions for Kuari Pass"></button>
```

The three-dot button. It gets `aria-haspopup` and `aria-expanded`, toggles on click, and opens with the first item focused from Enter, Space or the down arrow. Name the thing in the `aria-label`. Keep the action most people came for out of it.

### Context menu

Opens the same menu on press and hold (450 ms; more than 10 px of movement cancels it, so a swipe over the item still scrolls the page), on right-click at the pointer, and from the keyboard Menu key or Shift+F10 under the item. Lifting the finger after a long press does not also activate the item. The item must be focusable (`tabindex="0"`, a link or a button) for the keyboard route to exist.

`openMenu(elementOrPoint, items, { title, label, align: 'start' | 'end', keyboard })` is exported if you need the menu on its own.

---

## Disclosure and help

### Accordion

```html
<div data-pk-accordion>
  <details class="pk-acc" name="faq" open><summary>What the price covers</summary><div class="pk-acc-body"><p>...</p></div></details>
  <details class="pk-acc" name="faq"><summary>What to carry</summary><div class="pk-acc-body"><p>...</p></div></details>
</div>
```

Native `<details>`, so it opens without script and the browser's find-in-page can reveal a closed panel. `initAccordion(wrapper, { single })` adds the animated height. Giving the panels a shared `name` makes them one-at-a-time, in script and (through the native exclusive `<details>` behaviour) without it; leave `name` off for independent panels.

### Tooltip

```html
<button type="button" class="pk-info" aria-label="About grades" data-pk-tip="Moderate means 5 to 7 hours of walking a day."></button>
```

`data-pk-tip` on any focusable element, or `initTooltip(el, text)`. The tip is linked with `aria-describedby`, shows on mouse hover and keyboard focus, toggles on tap for touch, and goes on Escape, blur or a press elsewhere. It sits above the control, moves below when there is no room, and is clamped inside the viewport. The pointer can travel onto the tip without it closing.

It holds text only. If the help needs a link, a button or more than a sentence, open a bottom sheet from the same `pk-info` button instead. Because touch has no hover, a tip on a button that also does something would cost that button its first tap; that is why the kit ships the dedicated `pk-info` button.

### Breadcrumbs

```html
<nav class="pk-crumbs" aria-label="Breadcrumb"><ol>
  <li><a href="/treks">Treks</a></li>
  <li><a href="/treks/uttarakhand">Uttarakhand</a></li>
  <li><a href="/treks/uttarakhand/govind">Govind National Park</a></li>
  <li><a href="" aria-current="page">Kedarkantha summit</a></li>
</ol></nav>
```

Plain links in an ordered list; complete without script. With script, trails of four or more levels fold their middle levels behind a "Show full path" button below 600 px, keeping the first level, the parent and the current page, and long names end in an ellipsis. Worth adding once a page sits three or more levels down.

---

## Layers over the page

All three are `<dialog>` elements opened with `showModal()`, so the browser makes the rest of the page inert, keeps focus inside, closes on Escape and puts focus back on the control that opened them. They differ in how much they ask of the person:

- The **modal** will not go away until one of its buttons is pressed (or Escape). Use it when the page has a question it cannot proceed without.
- The **bottom sheet** can be flicked away or dismissed by pressing outside it, and on a phone the page stays visible above it. Use it for extra reading or controls.
- The **action sheet** is a short list of outcomes for a button that was just pressed. It needs no markup.

### The back button

On a phone the back button is how people leave a layer, so each open modal, bottom sheet or action sheet holds one history entry of its own. Back closes the top layer (the same as Cancel: the promise resolves with `null`) and the page stays where it is. Closing a layer any other way takes its entry out again, so history ends up as it started. Two layers get two entries. The address never changes and the page is not scrolled.

You do not have to do anything. Three things are worth knowing:

- **If your page already does this itself**, the kit stays out: when your code calls `history.pushState` in the same turn as the open call (just before or just after it), no second entry is added. You can also say so outright with `openSheet(el, { history: false })`, `openModal(el, { history: false })`, `openActionSheet({ history: false, ... })`, or `data-pk-history="off"` on the `<dialog>`.
- **Links to `#sections` inside a layer keep working.** Give the link `data-pk-close` so the layer closes as the page jumps. Back then undoes the jump in one press.
- **Where history is refused** (some embedded viewers), the layer simply opens and closes as before.

### Bottom sheet

```html
<dialog class="pk-sheet pk-anim" id="plan" aria-labelledby="plan-title">
  <div class="pk-sheet-head">
    <button type="button" class="pk-grab" aria-label="Resize panel"></button>
    <h2 class="pk-sheet-title" id="plan-title">Day by day</h2>
    <button type="button" class="pk-x" data-pk-close aria-label="Close plan"></button>
  </div>
  <div class="pk-sheet-body">...</div>
</dialog>
```
```js
import { openSheet } from '.../parts.js'
const closed = openSheet(document.querySelector('#plan'), { detents: [0.5, 0.92] })   // fractions of the viewport height
closed.then(() => {})        // resolves when it closes; closed.close() closes it from code
```

Below 720 px it rises to the first height. Dragging the grabber or header moves it: up to the taller height, down to the shorter one, further down to dismiss. A quick flick counts, but from the tall height a flick only steps down one height. At the short height a drag on the content moves the sheet too; at the tall height the content scrolls and the sheet stays put, so the two never compete. Sideways drags are ignored. The grabber is a real button: activating it, or pressing up and down on it, changes height. Anything with `data-pk-close`, Escape and a press outside close it.

From 720 px the same element is a panel on the right edge with no grabber. Keep the close button in the markup: it is the only visible exit for people who do not drag.

### Modal

```html
<dialog class="pk-modal pk-anim" id="confirm" aria-labelledby="confirm-title">
  <h2 class="pk-modal-title" id="confirm-title">Send this request to the trek leader?</h2>
  <div class="pk-modal-body"><p>...</p></div>
  <div class="pk-modal-foot">
    <button type="button" class="pk-btn" data-pk-close value="no">Not yet</button>
    <button type="button" class="pk-btn pk-btn-primary" data-pk-close value="send">Send request</button>
  </div>
</dialog>
```
```js
import { openModal } from '.../parts.js'
if (await openModal(document.querySelector('#confirm')) === 'send') { /* ... */ }   // null after Escape
```

Resolves with the `value` of the button pressed. Pressing the backdrop does nothing unless you pass `{ dismissOnBackdrop: true }`. On phones the buttons stack with the main one on top. Label buttons with what they do.

### Action sheet

```js
import { openActionSheet } from '.../parts.js'
button.addEventListener('click', async e => {
  const choice = await openActionSheet({
    title: 'Withdraw your request?',
    message: 'Your places go back to the batch.',   // optional
    cancelLabel: 'Keep my request',                 // default "Cancel"
    anchor: e.currentTarget,                        // optional
    actions: [{ label: 'Withdraw request', value: 'withdraw', danger: true }, { label: 'Move to a later batch', value: 'move' }],
  })
})
```

Resolves with the chosen action's `value` (or its label), or `null`. Below 600 px it slides up from the bottom edge with the cancel button as a separate block at the end; that button takes focus, so Enter can never land on a destructive choice by accident. From 600 px it is a small centred dialog, or, when `anchor` is given, the kit's menu attached to that button (there Escape or a press elsewhere is the cancel). Arrow keys move between choices.

Action sheet or menu: an action sheet answers "what should happen now?" after a button press and is worth interrupting for. A menu is a set of shortcuts on an item that people open when they choose to.

---

## Status and feedback

### Banner

```html
<div id="notices" aria-label="Notices">
  <div class="pk-banner" role="status" data-kind="info">
    <p>3D is not available on this device. Showing the drawing instead.</p>
    <button type="button" class="pk-x" aria-label="Dismiss message"></button>
  </div>
</div>
```
```js
import { banner } from '.../parts.js'
const remove = banner(document.querySelector('#notices'), {
  kind: 'problem', message: 'Prices could not be refreshed.', action: 'Try again', onAction: close => {}, dismissible: true,
})
```

A full-width message at the top of the region it is about. Kinds are `info`, `caution` and `problem`; each has its own glyph as well as its own colour. A banner in the HTML is simply there. One added by `banner()` is announced politely, goes first in the region, and stays until its close button is pressed or you call the function it returned, which you should do as soon as the condition clears. When the close button had focus, focus moves to the region rather than being lost.

### Toast with undo

```js
import { toast } from '.../parts.js'
toast('Removed Kuari Pass', { action: 'Undo', onAction: () => restore(), duration: 6000 })
```

A short confirmation at the bottom of the screen with at most one action. A new toast replaces the current one. The timer stops while the pointer or focus is on it, the text is announced politely, and while it shows Ctrl+Z or Cmd+Z runs the action, so nobody has to tab to a button against a clock. In `onAction`, put focus on whatever you restored.

Banner or toast: the toast reports something the person just did and disappears; the banner reports a state of the page and stays. In this kit the pattern for removing things is to do it at once and offer Undo in a toast, keeping the action sheet for steps that cannot be undone.

Raise a toast after a dialog part has closed. One raised while a dialog is open is visible but cannot be pressed until the dialog closes.

### Avatar stack

```html
<span id="people"></span>
```
```js
import { avatarStack } from '.../parts.js'
avatarStack(el, { names: ['Asha Rao', 'Imran Khan' /* ... */], max: 4, label: '7 of 10 places taken', pattern: false })
```

Overlapping initials, each on a tint computed from the name, then a "+N" for the rest. `pattern: true` swaps the initials for a small generated hatch. To assistive technology the stack is a single image whose text is `label`, so pass a sentence that says what the picture means and print the same sentence next to it. The kit has no photo slot.

---

## Small pieces used above

`.pk-btn`, `.pk-btn-primary`, `.pk-btn-danger` (44 px buttons); `.pk-x` (close); `.pk-more` (three dots); `.pk-info` (help); `.pk-row` (label and control on one line); `.pk-sr` (visually hidden text); `.pk-anim` (put it on the dialog parts so they animate).

## Known limits

- The wheel is for touch and is hidden from assistive technology; the select under it is the real control.
- An action sheet shown as an anchored menu has no visible cancel row.
- Menus, tooltips and toasts use `popover="manual"` where available and `position: fixed` with a high z-index elsewhere. In that fallback a layer opened from inside a dialog is appended into the dialog so it stays on top.
- The back button closes dialog layers only. Menus and tooltips close on Escape or a press elsewhere and hold no history entry. After a layer is closed by Back, its spent entry is still reachable with Forward; going there does nothing.
- Overflow and context menus, the search results and the layers need script. Without it those buttons do nothing, so do not make them the only route to something essential.
- Verified in Chromium through Playwright only. The stylesheet carries the Firefox range rules and the WebKit mask prefix, but those engines were not run.

## Sources and credit

The selection of parts was prompted by checklists the owner supplied from a third-party creator; the code and wording are this project's.
