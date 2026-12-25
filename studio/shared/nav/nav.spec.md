# Nav kit: test results

Run on 25 December 2026 against `http://127.0.0.1:5180/shared/nav/demo.html` with Playwright (Chromium, headless). **201 of 201 scripted checks pass** (one full run of `nav.check.cjs`, which sits beside this file: `node shared/nav/nav.check.cjs` from `studio/`, or with `phone`, `desktop`, `other`, `fixes`, `wide` or `edge` to run one group).

## How it was tested

- **Phone context:** 390 by 844, `hasTouch: true`, `isMobile: true`. Drags, flicks and long presses are real touch sequences sent through the DevTools protocol (`Input.dispatchTouchEvent`), so the browser's own scrolling, `touch-action` and pointer capture are in play. Taps use `page.touchscreen.tap`.
- **Desktop context:** 1440 by 900, mouse, wheel and keyboard.
- **JavaScript off:** a phone context with `javaScriptEnabled: false`.
- **Reduced motion:** a phone context with `reducedMotion: 'reduce'`.
- `navigator.vibrate` is replaced by a recorder so calls can be counted, except in the haptic checks marked "real", which use the browser's own function. Those pages are driven only by raw touch input and gesture-free DevTools evaluation until the tap, because Playwright's `page.evaluate` counts as a user gesture and would hide the problem.
- **Narrow phones:** 320, 360, 375 and 390 px wide, with three sets of five labels (4 to 5, 4 to 8 and 7 to 11 letters) written into the demo bar, which also carries Search and the action button.
- The dev server's hot-reload client is stubbed in the test browser only, because other people were saving files on the shared server during the run and each save reloaded the page mid-test.
- Each group of checks runs in a fresh browser context, so `sessionStorage` from one group cannot help another.

Screenshots of every state in all three demo themes: `deliverables/screens/nav-kit/` (81 files).

## Results by feature

### Floating bar

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Detached from edges, blurred, rounded | pass | x=8 bottom gap=8 backdrop=blur(16px) radius=999px |
| Phone, touch | Bar and action button do not overlap the fixed "Demo site" tag | pass | tag at x 346-390, y 377-467; bar y 776-836 |
| Phone, touch | Last line of the page is above the bar at the end of the page | pass | text bottom 696 <= bar top 781 |
| Desktop | Wide screens get a top bar | pass | y=-1 h=62 |

### Current section

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Active section tracked: exactly one aria-current | pass | aria-current="location" on #form |

### Compact on scroll

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Touch-scrolling down slims the bar | pass | data-slim=true transform=matrix(0.92, 0, 0, 0.92, 0, 0) |
| Phone, touch | Labels fade out | pass | label opacity 0 |
| Phone, touch | First upward scroll restores at once | pass | data-slim=false |
| Desktop | Wheel down slims the top bar | pass | {"slim":true,"bottom":49} |
| Desktop | First upward scroll restores | pass |  |
| Reduced motion (phone) | Slim still happens, with no transform (labels removed at once) | pass | {"slim":true,"transform":"none","tp":"transform, translate, opacity, visibility","h":48,"label":"none"} |

### Re-tap to return

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Tap the current item: top of that section; tap again: top of the page | pass | section top after 1st tap=0px, scrollY after 2nd=0 |
| Desktop | Click current item: section top (under the bar); again: page top | pass | section top=72px |

### Icon reaction

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Icons react once: bounce and draw animations start when items become current | pass | animationstart: sn-bounce, sn-draw, sn-draw |
| Phone, touch | Fill, current icon fills | pass | fill-opacity=0.24 |
| Reduced motion (phone) | No icon animation with reduced motion | pass | none |

### Compact title

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Progress follows scroll and reverses | pass | p: 0 -> 0.495 -> 1 -> 0; copy="Navigation test track" aria-hidden=true |
| Desktop | Compact title is in the bar after the big title leaves | pass | {"p":"1.000","op":"1"} |
| Reduced motion (phone) | Collapsing title snaps (0 or 1) instead of scrubbing | pass | p=0.000 |

### Badges

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | SetBadge dot and count render; polite announcement | pass | live="State: new" then "Form: 3 new"; link name="Form3, 3 new" |
| Phone, touch | Badge clears itself on reaching the section (other badge stays) | pass | {"state":true,"form":true} |
| Phone, touch | ClearBadge removes it | pass |  |

### Haptic tick

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Navigator.vibrate(8) on section change | pass | calls=[8] |
| Reduced motion (phone) | No haptics with reduced motion | pass | vibrate calls=0 |
| Phone, real `vibrate` | Touch-scrolling through all five sections before any tap logs nothing | pass | hasBeenActive=false, console lines=0 |
| Phone, real `vibrate` | After a real tap the tick is sent and nothing is logged | pass | hasBeenActive=true, calls=[8,8] |
| Phone, real `vibrate` (control) | A bare `navigator.vibrate` before any tap is logged by this browser | pass | "Blocked call to navigator.vibrate because user hasn't tapped on the frame..." |

### Labels on narrow phones

Six slots in every row (five items plus Search) beside the action button. "All" means every label is shown; "current" means icons with the current item's label only. In every row nothing shown is cut, the label size is 10 px or more, all five full labels are in the links' accessible names, items stay inside the bar and the page does not scroll sideways.

| Width | Start, Swipe, Menus, State, Form | Demos, Included, Plan, Planner, Contact | Collections, Workshops, Journal, Stockists, Enquiries |
| --- | --- | --- | --- |
| 320 | pass, all at 10 px | pass, current | pass, current |
| 360 | pass, all at 11 px (unchanged) | pass, all at 10 px | pass, current |
| 375 | pass, all at 11 px (unchanged) | pass, all at 10 px | pass, current |
| 390 | pass, all at 11 px (unchanged) | pass, all at 10 px | pass, current |

Also pass: 390 px with the demo's own labels is left exactly as before, and 320 px in the technical theme (capitals) shows the current label uncut.

### Action menu

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Action button grows into a menu anchored on the button corner | pass | items=4 shares corner=true origin=189.047px 250px size=189x250 |
| Phone, touch | Focus moves into the menu | pass |  |
| Phone, touch | Focus is trapped while open (7 Tabs) | pass |  |
| Phone, touch | Escape closes and returns focus to the button | pass | {"hidden":true,"focus":true} |
| Phone, touch | Outside tap closes | pass |  |
| Phone, touch | Second tap on the button closes | pass |  |
| Phone, touch | Opening is interruptible (second tap 60 ms later closes) | pass |  |
| Phone, touch | A menu action runs (sends a dot to State) | pass |  |
| Desktop | Keyboard: Enter opens the action menu from the button corner; focus on first action | pass | {"open":true,"corner":true,"focus":"Open the detail panel","origin":"189.047px 0px"} |
| Desktop | Keyboard: focus trapped in the menu | pass |  |
| Desktop | Keyboard: activating a link action goes there and closes the menu | pass |  |
| Reduced motion (phone) | Action menu opens with a quick fade only (no scale) | pass | {"open":true,"transform":"none","tp":"transform, translate, opacity, visibility","dur":"0.12s, 0.12s, 0.12s, 0s"} |

### Item shortcuts

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Long press (650 ms touch) opens the item shortcuts; the tap is not also followed | pass | menu "More for Swipe" items=2 |
| Phone, touch | Moving the finger cancels the press | pass |  |
| Phone, touch | Callout and selection suppressed on nav items only | pass |  / none / auto |
| Phone, touch | A "More for <item>" button exists for screen readers | pass | More for Swipe, More for State |
| Desktop | Keyboard: "More for Swipe" button (visible on focus) opens the shortcuts | pass | opacity on focus=1 |
| Desktop | Arrow keys move in the menu; Escape returns focus to the opener | pass | Open the detail panel |
| Desktop | Keyboard: Shift+F10 on the item opens the shortcuts | pass |  |
| Desktop | Keyboard: Menu key opens the shortcuts | pass |  |
| Desktop | Right-click opens the same menu (browser menu suppressed) | pass | More for State |
| Desktop | Mouse press-and-hold also opens it, without following the link | pass | {"open":true,"y":1033,"hash":"","label":"More for Swipe"} |

### Search

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Search opens docked at the bottom with focus in the field | pass | gap to bottom=8px |
| Phone, touch | Helpful empty state before typing | pass | "Type a word to find it on this page." |
| Phone, touch | Results come from the site search(query) function | pass | options=2 announced="2 results" |
| Phone, touch | No-results state says what happened and what to try | pass | "No matches for "zebra". Try a shorter word." |
| Phone, touch | Enter on a result goes to its href and closes the dock | pass | {"top":0,"open":false,"hash":"#form"} |
| Phone, touch | Escape closes search and returns focus to the Search button | pass | {"open":false,"focus":"Search"} |
| Desktop | Search sits in the top bar | pass | y=10 h=40 |
| Desktop | Keyboard: type, arrow to a result, Enter goes to it | pass | Compact titleStart |
| Desktop | Keyboard: Escape clears and leaves the field | pass |  |

### Section drawer

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Drawer pushes the page sideways and back (translate + scale), page inert | pass | {"pushed":true,"tx":300,"scale":0.94,"inert":true,"focusIn":true,"role":"dialog","links":5,"barVis":"hidden"} |
| Phone, touch | Escape closes, focus returns to the Menu button | pass |  |
| Phone, touch | Tap on the pushed page closes | pass |  |
| Phone, touch | Swipe left follows the finger then closes | pass | page x during swipe=188 |
| Phone, touch | A drawer link closes the drawer and goes to the section | pass |  |
| Desktop | Keyboard: Enter opens the drawer, Tab stays out of the inert page, Escape closes | pass |  |
| Desktop | Click on the pushed page closes | pass |  |
| Reduced motion (phone) | Drawer opens without moving the page | pass | {"pushed":true,"transform":"none","drawer":"none"} |

### Swipeable tabs

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Horizontal drag moves panels; indicator follows the finger in real time | pass | mid-drag track x=-114 indicator x=34 (between 8 and 87) |
| Phone, touch | Release settles on the next tab | pass | {"i":1,"sel":"how-t2","inert":[true,false,true]} |
| Phone, touch | Short drag springs back | pass |  |
| Phone, touch | Vertical drag on the panels scrolls the page and leaves the tab alone | pass | scrollY 1627 -> 1882 |
| Phone, touch | Range slider inside a panel keeps its drag (tab does not change) | pass | tab=0 slider value=18 |
| Phone, touch | Tablist semantics and roving tabindex | pass | true/0/how-p1 false/-1/how-p2 false/-1/how-p3 |
| Phone, touch | Arrow keys, Home move between tabs and move focus | pass | 2,how-t3 then 0,how-t1 |
| Reduced motion (phone) | Swipe tabs: nothing slides, the tab changes on release | pass | mid=none {"i":1,"transform":"none","hidden":"none"} |

### Drag to dismiss

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Drag from mid-panel moves the panel with the finger | pass | panel x mid-drag=75 |
| Phone, touch | Released before the threshold: springs back | pass |  |
| Phone, touch | Past the threshold: dismissed, onBack called | pass |  |
| Phone, touch | Ignores drags that begin on a range input | pass | x=0 |
| Phone, touch | Ignores drags that begin on a canvas (canvas still receives the drag) | pass | x=0 canvas moves=10 |
| Phone, touch | Ignores drags that begin on a text field | pass | x=0 |
| Phone, touch | Ignores drags inside [data-no-swipe] | pass | x=0 |
| Phone, touch | Ignores horizontally scrollable rows (row scrolls instead) | pass | row scrollLeft=228 panel x=0 |
| Phone, touch | Only claims when horizontal clearly beats vertical (diagonal drag scrolls the panel) | pass | panel x=0 scrollTop=49 |
| Reduced motion (phone) | Swipe back: no dragging, dismissed on release | pass | mid=none |

### State memory

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Reload restores scroll position, active tab and registered inputs | pass | scrollY 3981 -> 3981; {"y":3981,"n":"31","out":"31","m":"Flat roof","tab":2,"keys":5} |
| Phone, touch | Leave and return: an open panel registered by the site is restored | pass |  |
| Phone, touch | Storage failures are swallowed (try/catch) | pass |  |

### Focus mode

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Focus mode: nav leaves while in the form; "Show menu" stays | pass | {"away":true,"bar":"hidden","act":"hidden","pip":"visible","pipText":"Show menu"} |
| Phone, touch | The "Show menu" target is at least 44 px tall | pass | 128x44 |
| Phone, touch | "Show menu" brings the nav back | pass |  |
| Phone, touch | Nav returns when the visitor scrolls away from the region | pass |  |
| Phone, touch | Any text field focused on a phone also hides the nav | pass |  |
| Desktop | Keyboard: focusing the form hides the nav; "Show menu" restores it and moves focus to the nav | pass |  |

### General

| Context | Check | Result | Evidence |
| --- | --- | --- | --- |
| Phone, touch | Gestures: carousel keeps native horizontal scroll | pass | scrollLeft=229 |
| Phone, touch | Theme "technical" restyles the bar through CSS variables only | pass | radius=0px font=ui-monospace, SFMono-Reg bg=color(srgb 0.0823529 0.160784 0.207843) |
| Phone, touch | Theme "soft" restyles the bar through CSS variables only | pass | radius=999px font="Iowan Old Style", "Pala bg=color(srgb 0.984314 0.964706 0.964706 / 0.72) |
| All runs | No console errors or page errors in any run | pass |  |
| Desktop | Keyboard: Tab reaches every nav control in a sensible order | pass | .sn-burger:Menu > Start > Swipe > .sn-more:More for Swipe > Menus > State > .sn-more:More for State > Form > .sn-action:Quick actions > Search >  > Touch |
| Desktop | Visible focus ring on nav items | pass | solid 2px |
| Desktop | A11y: one labelled nav landmark, one status region, search landmark, compact title hidden from AT | pass | {"nav":1,"status":1,"search":1,"titleHidden":"true","btns":true} |
| Desktop | A11y: 44 px targets on desktop | pass | 44,44,44,44,44,44,44 |
| Desktop | Destroy() removes everything the kit added | pass | {"kids":1,"extra":0,"cur":0,"data":"studioNav"} |
| All runs | No console errors or page errors in any run | pass |  |
| JavaScript off | JavaScript off: the nav is a plain list of five anchor links and they work | pass | url hash=state section top=0 |
| JavaScript off | JavaScript off: no dead buttons (action, search, drawer are not rendered) | pass |  |
| JavaScript off | JavaScript off: tab panels are all readable, tab row hidden | pass |  |
| All runs | No console errors or page errors in any run | pass |  |
### Wide bar between 768 px and the width where everything fits

The demo bar (menu button, compact title, five items, search field, action button) at 768, 820, 900, 1024, 1100 and 1179 px, plus 1440 px as a control, in all three themes, with the same three label sets as above written in without a resize event (the bar has to notice by itself). 57 rows, all pass. Each row asserts: `document.documentElement.scrollWidth <= clientWidth`; every item's left and right edge inside the viewport; no item under the menu button, the title, the search field or the action button, and none over its neighbour; the action button wholly on screen; no visible label cut; all five full labels in the accessible names; and, where labels are hidden, that pointing at an icon shows its whole label on screen.

"Before" is how far the first item sat under the menu button with the fitting switched off (the reported bug). "Step" is where the bar stopped: 0 untouched, 1 tighter gaps and narrower search, 2 button captions dropped, 3 icons with the current label.

| Theme | Labels | 768 | 820 | 900 | 1024 | 1100 | 1179 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Neutral | Demos, Included, Plan, Planner, Contact | before 189 px, step 2 | 137 px, step 2 | 60 px, step 1 | fits, step 0 | step 0 | step 0 |
| Neutral | Collections, Workshops, Journal, Stockists, Enquiries | 274 px, step 3 | 222 px, step 3 | 145 px, step 2 | 43 px, step 1 | step 0 | step 0 |
| Technical | Demos, Included, Plan, Planner, Contact | 241 px, step 3 | 189 px, step 2 | 112 px, step 2 | 9 px, step 1 | step 0 | step 0 |
| Technical | Collections, Workshops, Journal, Stockists, Enquiries | 362 px, step 3 | 310 px, step 3 | 233 px, step 2 | 130 px, step 2 | 67 px, step 1 | 2 px, step 1 |
| Soft | Demos, Included, Plan, Planner, Contact | 156 px, step 2 | 104 px, step 2 | 27 px, step 1 | step 0 | step 0 | step 0 |
| Soft | Collections, Workshops, Journal, Stockists, Enquiries | 234 px, step 3 | 182 px, step 2 | 105 px, step 2 | 2 px, step 1 | step 0 | step 0 |

The demo's own short labels pass at every width too (step 0 from 1,024 px in all themes; 1,440 px is untouched). Step 4 (icons only) was never needed in these runs, so it is covered by the stylesheet but not by a check.

Also pass: `--nav-action-bg` and `--nav-action-ink` recolour the action button only, and leaving them unset changes nothing.

### Attached bar stays inside the viewport

1024, 1280, 1440 and 1920 px, three themes, with and without reduced motion: 24 rows, all pass. Each asserts `document.documentElement.scrollWidth === clientWidth`, that a sideways scroll nudge leaves `scrollX` at 0, that the bar's box runs from x 0 to the viewport width and from y 0 to 61, and that its bottom hairline is still 1 px.

## What these results do not cover

- **Chromium only.** Nothing here ran in Safari or Firefox, and nothing ran on a physical phone. The backdrop blur, the safe-area insets and the on-screen keyboard offset (`visualViewport`) are written to the standard but were not seen on a real iPhone or Android device.
- **Haptics** were verified as calls to `navigator.vibrate(8)`, not as something felt.
- **Screen readers** were not run. Roles, names, `aria-current`, `aria-expanded`, the status region and focus movement were asserted in the DOM.
- **Smooth scrolling** is the browser's own and its duration is not controlled by the kit.

## Things found while testing

- **A tap straight after a flick is dropped by Chrome.** In the touch runs, a tap landing within about 200 ms of a fast swipe produced `pointerdown` and `pointerup` but no `click`. Holding the finger still before lifting (no fling) or waiting about 300 ms made the click arrive. The kit never calls `preventDefault` on these events; this is the browser treating the tap as "stop the fling". The checks wait before tapping after a flick.
- **Focus could not move into a layer in the same tick it became visible** when `visibility` was transitioned on the way in (the first frame of the transition still computes as hidden). Layers now become visible at once on entry and wait for the fade only on exit. This matters on iOS, where focusing the search field has to happen inside the tap for the keyboard to open.
- **Scrolling to a section while the page was still pushed aside by the drawer** landed short, because the target was measured on the scaled page. Drawer links now wait for the page to slide back.

- **The kit asked for a haptic tick before the visitor had touched the page** (found by the first site to use it). Chrome refuses that and writes an error to the console. The first round of checks missed it twice over: `vibrate` was replaced by a recorder, and Playwright's `page.evaluate` grants user activation. The tick now waits for `navigator.userActivation.hasBeenActive` (or, where that is missing, a trusted `pointerup` or `keydown`).
- **The wide bar's items slid under the menu button between 768 and about 1,180 px** (found by two sites; up to 362 px of overlap in the demo). The wide bar now measures itself and steps down as described in the README. It also re-fits when its items change size, so a late font or a theme switch cannot bring the overlap back.
- **The attached wide bar sat 1 px outside the viewport on the left, right and top** (`inset: -1px`, to push three of its four borders off screen). A verifier measured a 1 px sideways page scroll from it on one site under reduced motion. In headless Chromium here the page did not scroll, on the demo or on that site, with or without reduced motion (`scrollWidth` equalled `clientWidth` and `scrollX` stayed 0), so the scroll itself is **not reproduced**; the overhang was real (bar from x -1 to width + 1). The bar now sits at inset 0 with only a bottom border when attached, and keeps all four borders when floated with `--nav-inset`. Before and after screenshots at 1280 px in three themes, attached and floating, are pixel-identical apart from a few corner pixels differing by 1 in 255.
- **Five labels were cut at 320 to 375 px** (same source). The bar now measures its labels and steps down as described in the README.

## Honest status

- All sixteen features pass their checks in Chromium on both screen sizes.
- **Partial against the brief:** the action menu grows from the button's corner with a scale from 0.95 and a fade (the button stays as the menu's close corner). It is not a frame-by-frame morph of the button's outline into the menu's, because the studio motion rules permit transform and opacity only.
- **Over budget:** 6.7 KB gzipped JS after minification (target 6) and 4.2 KB gzipped CSS (target 3). Unminified source gzips to 9.9 KB and 5.8 KB.
- **Narrow phones:** at 320 px with Search and the action button an item is 34 to 38 px wide, under the 44 px guideline. The label fitting was checked with three label sets in two themes, not with every font a site might load.
- **Target size in the compact state:** on a phone the compact bar is scaled to 92 %, so with six slots a target is about 43 by 46 px until the visitor scrolls up.
