css = open('styles/main.css').read()
css += """
/* large text: nothing clips, things wrap */
fieldset.q, .q, .matcher, .how dl > div, .how dd, .how dt { min-width: 0; }
.how dl > div { grid-template-columns: minmax(0, 12rem) minmax(0, 1fr); }
.how dd, .hero h1, .walk__intro h2, #match-h, .mast__mark { overflow-wrap: anywhere; }
.scrub__readout { flex-wrap: wrap; row-gap: var(--s-1); max-width: 100%; }
.mast { max-width: 100%; box-sizing: border-box; }
.mast__mark { flex-wrap: wrap; row-gap: 0; }
/* the wordmark drops below the bar whenever the bar has no room for it (set by a measurement in main.js) */
@media (min-width: 768px) {
  :root[data-mast-below] .mast { top: 0; height: auto; padding: var(--s-4) var(--gutter); z-index: 5; }
}
"""
open('styles/main.css', 'w').write(css)
s = open('src/main.js').read()
a = "initParts();"
assert s.count(a) == 1
s = s.replace(a, a + """

// The wordmark shares the wide bar with the kit's menu button and items. When they need its
// space (large text, narrow window) it moves below the bar instead of printing over them.
function placeMark() {
  const root = document.documentElement, mark = $('.mast__mark'), navEl = $('[data-studio-nav]');
  if (!mark || !navEl) return;
  if (innerWidth < 768) { delete root.dataset.mastBelow; return; }
  const burger = $('.sn-burger', navEl), first = $('[data-studio-nav] > ul a');
  const b = burger ? burger.getBoundingClientRect() : { right: 0 }, f = first ? first.getBoundingClientRect() : { left: innerWidth };
  const slot = parseFloat(getComputedStyle($('.mast')).paddingLeft) || 116;
  const start = root.dataset.mastBelow === undefined ? mark.getBoundingClientRect().left : 116;
  const crowded = b.right + 8 > start || start + mark.offsetWidth + 12 > f.left;
  if (crowded) root.dataset.mastBelow = ''; else delete root.dataset.mastBelow;
}
addEventListener('resize', placeMark);
addEventListener('load', placeMark);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeMark);
requestAnimationFrame(placeMark);
""")
open('src/main.js', 'w').write(s)
