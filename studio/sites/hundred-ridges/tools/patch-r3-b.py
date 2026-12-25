s = open('src/treks.js').read()
a = "and it comes on a ${d.km} km day${size}"
assert a in s
s = s.replace(a, "and it comes on ${/^(8|11|18)/.test(String(d.km)) ? 'an' : 'a'} ${d.km} km day${size}")
open('src/treks.js', 'w').write(s)
css = open('styles/main.css').read()
css += """
/* round 3 */
.newhigh { margin: var(--s-5) 0 var(--s-6); padding: var(--s-4) var(--s-5); border-left: 3px solid var(--rhodo); background: var(--snow-shade); }
.newhigh h4 { margin: 0 0 var(--s-2); font-size: var(--t-sm); font-weight: 650; }
.newhigh ul { margin: 0; padding-left: 1.1em; font-size: var(--t-sm); line-height: 1.5; }
.newhigh li + li { margin-top: var(--s-1); }
.newhigh__note { margin: var(--s-3) 0 0; font: 400 var(--t-xs)/1.4 var(--mono); color: var(--ink-soft); }
.newhigh[hidden] { display: none; }
.scrub__approx { font-size: var(--t-xs); color: var(--glacier-soft); }
.sn-action .hr-act { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: square; }
@media (max-width: 767px) {
  /* the phone bar ends in this site's own action, named, not a bare plus */
  .sn-action { flex-direction: column; gap: 3px; }
  .sn-action > span { position: static; width: auto; max-width: 3.3rem; height: auto; overflow: visible; clip-path: none; white-space: normal; text-align: center; font-size: 0.625rem; font-weight: 650; line-height: 1; }
  .sn-action svg { width: 20px; height: 20px; }
}
#results-h, #confirm-h, .confirm h3 { scroll-margin-top: calc(var(--nav-h, 60px) + var(--s-5)); }
"""
open('styles/main.css', 'w').write(css)
