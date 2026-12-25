# Parts kit: test results

Run on 2026-12-25 06:50 UTC with Playwright (Chromium) against `shared/parts/demo.html` on the shared dev server.

- Phone context: 390 x 844, touch, mobile emulation. Long presses, drags and swipes are real touch sequences sent through the browser's input pipeline, not synthetic events. One exception: tapping a row of the wheel is a scripted click.
- Desktop context: 1440 x 900, mouse and keyboard. The desktop rows carry the keyboard path for each interactive part (the keys are named in the row). A few secondary steps in those rows were pressed with the mouse: the search clear button, Clear rating, the banner's Try again, and the first star.
- Each row is one scripted interaction with assertions on the outcome. A row passes only if every assertion in it held.

## Summary

52 of 52 checks passed.

Sizes: Sizes: source files gzip to 11918 bytes (parts.js) and 6452 bytes (parts.css). Minified the way the Vite build ships them (rolldown and lightningcss, measured in memory): 7681 bytes JS and 5199 bytes CSS gzipped. The size aim was under 9 KB JS and 5 KB CSS: the shipped JS is inside it, the CSS is about 0.2 KB over, and the unminified source is over on both.

## Inputs

| Part | Size | What was done and asserted | Result |
| --- | --- | --- | --- |
| Picker fields | phone | Date error slot, native select, wheel swipe and tap change the select underneath | Pass |
| Picker fields | desktop | Date error slot appears and clears, native select works, wheel is not shown on a fine pointer | Pass |
| Rating stars | phone | Tap set the value, the text label follows, Clear rating resets | Pass |
| Rating stars | desktop | Click, then arrow keys, set the value, the text label follows, Clear rating resets | Pass |
| Search bar | phone | Results update while typing with the match marked, arrow keys and Enter pick one, empty state explains, clear button resets, counts are announced | Pass |
| Search bar | desktop | Results update while typing with the match marked, arrow keys and Enter pick one, empty state explains, clear button resets, counts are announced | Pass |
| Slider | phone | Touch drag on the thumb changes range, number, output and price | Pass |
| Slider | desktop | Arrow keys step the range, typing in the number moves the range, output is formatted | Pass |
| Switch | phone | Tap applies immediately | Pass |
| Switch | desktop | Click applies immediately, Space toggles from the keyboard, role is switch | Pass |

## Menus

| Part | Size | What was done and asserted | Result |
| --- | --- | --- | --- |
| Context menu | phone | Press and hold opens it, movement cancels it, a swipe over the row still scrolls the page, lift does not click through | Pass |
| Context menu | desktop | Right-click opens at the pointer, Shift+F10 opens from the keyboard, Escape returns focus to the row | Pass |
| Overflow menu | phone | Tap opens the shared menu anchored to the button, an item runs, outside tap closes | Pass |
| Overflow menu | desktop | Click toggles it, Enter opens with the first item focused, arrows and type-ahead move, Escape returns focus | Pass |

## Disclosure and help

| Part | Size | What was done and asserted | Result |
| --- | --- | --- | --- |
| Accordion | phone | Tap open one and close the others, interrupting mid-animation works | Pass |
| Accordion | desktop | Click and Enter open one and close the others, interrupting mid-animation works | Pass |
| Breadcrumbs | phone | Middle items collapse behind a labelled button, tapping it shows the full path, nothing overflows | Pass |
| Breadcrumbs | desktop | All five levels show, last has aria-current, nav is labelled | Pass |
| Tooltip | phone | Tap shows it, second tap hides it, it stays on screen | Pass |
| Tooltip | desktop | Hover shows it, Escape hides it, keyboard focus shows it, it flips below when there is no room above | Pass |

## Layers over the page

| Part | Size | What was done and asserted | Result |
| --- | --- | --- | --- |
| Action sheet | phone | Tap opens a bottom sheet, Cancel is focused, Cancel returns focus, destructive choice works with undo | Pass |
| Action sheet | desktop | Opens as an anchored menu, Escape cancels and returns focus, keyboard picks a choice | Pass |
| Back button | phone | Sheet: Back closes it, the address and place on the page stay, focus returns to the button | Pass |
| Back button | phone | Sheet: closing by the button, Escape or a tap outside takes the entry out again (same history position, page does not move) | Pass |
| Back button | phone | Modal: Back closes it and resolves as cancelled; Escape leaves history where it was | Pass |
| Back button | phone | Two layers: each has its own entry, Back closes the top one first; closing both at once leaves no entry behind | Pass |
| Back button | phone | A #link followed inside the sheet works: the sheet closes, the page jumps there, Back undoes the jump in one press | Pass |
| Back button | phone | Stays out of the way: a page that pushes its own entry (before or after the open call), history: false, data-pk-history="off", and a browser that refuses pushState | Pass |
| Back button | phone | Action sheet: Back is Cancel (nothing is cleared), and picking an action leaves history where it was | Pass |
| Back button | phone | One layer straight after another: the second opens while the first entry is still being taken out, and still gets its own entry | Pass |
| Back button | desktop | Sheet: Back closes it, the address and place on the page stay, focus returns to the button | Pass |
| Back button | desktop | Sheet: closing by the button, Escape or a tap outside takes the entry out again (same history position, page does not move) | Pass |
| Back button | desktop | Modal: Back closes it and resolves as cancelled; Escape leaves history where it was | Pass |
| Back button | desktop | Two layers: each has its own entry, Back closes the top one first; closing both at once leaves no entry behind | Pass |
| Back button | desktop | A #link followed inside the sheet works: the sheet closes, the page jumps there, Back undoes the jump in one press | Pass |
| Back button | desktop | Stays out of the way: a page that pushes its own entry (before or after the open call), history: false, data-pk-history="off", and a browser that refuses pushState | Pass |
| Back button | desktop | One layer straight after another: the second opens while the first entry is still being taken out, and still gets its own entry | Pass |
| Bottom sheet | phone | Rises to half height, drag up on the grabber expands, content scrolls without moving the sheet, drag down dismisses, outside tap and Escape close, focus returns | Pass |
| Bottom sheet | desktop | Opens as a right side panel, Escape and the close button close it, focus returns | Pass |
| Modal | phone | Opens as a true modal with a labelled title and inert page, Escape closes and returns focus, the answer comes back | Pass |
| Modal | desktop | Opens as a true modal with a labelled title and inert page, Escape closes and returns focus, the answer comes back | Pass |

## Status and feedback

| Part | Size | What was done and asserted | Result |
| --- | --- | --- | --- |
| Avatar stack | phone | Four initials plus "+3", one text summary for assistive tech | Pass |
| Avatar stack | desktop | Four initials plus "+3", one text summary for assistive tech | Pass |
| Banner | phone | Three kinds render as polite status regions, the action runs, dismiss removes one and moves focus to the region, a new one can be raised | Pass |
| Banner | desktop | Three kinds render as polite status regions, the action runs, dismiss removes one and moves focus to the region, a new one can be raised | Pass |
| Toast with undo | phone | Removing a row shows a toast, tapping Undo restores it | Pass |
| Toast with undo | desktop | Removing a row shows a polite toast, Ctrl+Z restores it, hover pauses the timer, it leaves by itself | Pass |

## Across the kit

| Check | Size | What was done and asserted | Result |
| --- | --- | --- | --- |
| Reduced motion | phone | Durations drop to 120/80 ms, slides and scales become fades, sheet and switch do not travel, accordion fades without height movement | Pass |
| Reduced motion | desktop | Durations drop to 120/80 ms, slides and scales become fades, sheet and switch do not travel, accordion fades without height movement | Pass |
| JavaScript off | phone | Accordion opens and stays one-at-a-time (name attribute), breadcrumb links, date, time, select, range, switch, rating radios and search field all work natively | Pass |
| JavaScript off | desktop | Accordion opens and stays one-at-a-time (name attribute), breadcrumb links, date, time, select, range, switch, rating radios and search field all work natively | Pass |
| Console | all | Zero console errors and page errors across every run | Pass |

## What these results do not cover

- One engine only. Firefox and Safari were not run; the range-input and mask rules for them are written but unverified.
- No screen reader was used. Roles, names, `aria-` state and live-region text are asserted in the DOM; how they are spoken was not heard.
- Keyboard context menu: Shift+F10 fired natively: true. When the browser under test does not turn that key into a `contextmenu` event, the test dispatches the event itself, so the kit's handling is covered but the browser's key mapping is not.
- JavaScript off covers the parts that are plain HTML and CSS. Menus, search results and the dialog parts need script and do nothing without it.
- Find-in-page opening a closed accordion panel relies on native `<details>` behaviour and was not automated.
- Back button: run in Chromium with `page.goBack()`, which is the same history step as the phone's back button or gesture, but no real phone was used. History position is read from `navigation.currentEntry.index`; `history.length` is one higher after the first layer has been opened and closed, because the spent entry is still reachable with Forward. Two real integrating pages that keep their own entry (one pushes before the open call, one after) were probed read-only: one entry each, Back and Escape both return to the starting position.
- On the phone context, a tap sent within about half a second of a scripted flick that dismissed the sheet was sometimes dropped by the browser (two runs in ten with the back-button code switched off, four in ten with it on; none in twelve after a 1.2 second pause, which the script now uses). Not tried on a real phone.
- The Playwright pages replace the dev server's hot-reload client with a stub, because other work on the same server was reloading the page mid-test.

## Screenshots

Every part in both themes at both sizes: `deliverables/screens/parts-kit/<group>-<part>-<phone|desktop>-<dusk|sheet>.png`, plus `page-*` for the whole demo page.
