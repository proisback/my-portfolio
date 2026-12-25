// Wiring for the two shared kits: navigation (shared/nav) and standard parts
// (shared/parts). Everything here is themed from styles/main.css.
import { initParts, toast, openSheet, openActionSheet, banner } from '../../../shared/parts/parts.js';
import { initNav } from '../../../shared/nav/nav.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function initUi({ getEstimate, setSun }) {
  initParts();

  /* ---------- Assumptions: accordion on wide screens, bottom sheet on phones ---------- */
  const details = $('#assumptions');
  const sheet = $('#assume-sheet');
  const sheetBody = $('#assume-sheet-body');
  const body = $('.drawer-body', details);
  const phone = matchMedia('(max-width: 719px)');
  let session = null;

  function openAssumptions(focusId) {
    const focus = () => { const el = focusId && document.getElementById(focusId); if (el) el.focus(); };
    if (phone.matches && typeof sheet.showModal === 'function') {
      if (!session) {
        sheetBody.append(body);
        try { history.pushState({ layer: 'assumptions' }, ''); } catch { /* history unavailable */ }
        session = openSheet(sheet, { detents: [0.62, 0.92] });
        session.then(() => {
          details.append(body);
          session = null;
          try { if (history.state && history.state.layer === 'assumptions') history.back(); } catch { /* history unavailable */ }
        });
      }
    } else {
      details.open = true;
      if (!focusId) details.scrollIntoView();
    }
    focus();
  }
  $('summary', details).addEventListener('click', (e) => {
    if (phone.matches && !details.open && typeof sheet.showModal === 'function') { e.preventDefault(); openAssumptions(); }
  });
  // Back closes the sheet first.
  addEventListener('popstate', () => { if (session) session.close(); });

  /* ---------- Toasts ---------- */
  const say = (message) => toast(message);
  const undoable = (message, undo) => toast(message, { action: 'Undo', onAction: undo, duration: 8000 });

  /* ---------- Estimate outputs: one button, three real outcomes ---------- */
  function summaryText() {
    const { out, result } = getEstimate();
    if (result.status !== 'ok') return '';
    return [
      'Tapas Solar rooftop estimate (demo, illustrative figures)',
      `Basis: ${out.billBasis}, ${out.area} sq ft of usable roof, ${out.building}`,
      `System: ${out.systemKw} kW, about ${out.gen1} kWh in year one`,
      `Net savings, year one: ${out.saving1} (bill reduction ${out.billCut1}, less upkeep ${out.upkeepYear})`,
      `Still payable on the bill: ${out.remaining1} of ${out.yearBill}`,
      `Cost after subsidy or incentive: ${out.cost}. Payback: ${out.payback} years`,
      'An estimate, not a quote and not a guarantee.',
    ].join('\n');
  }
  function downloadCsv() {
    const { result } = getEstimate();
    const head = 'Year,Generation kWh,Energy charge Rs,Bill reduction Rs,Upkeep and inverter Rs,Net position Rs';
    const lines = result.rows.map((r) => [r.year, Math.round(r.gen), r.tariff.toFixed(2), Math.round(r.saving), Math.round(r.costs), Math.round(r.cumulative)].join(','));
    const url = URL.createObjectURL(new Blob([[head, ...lines].join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'tapas-solar-estimate-25-years.csv';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    say('25-year table downloaded.');
  }
  async function copySummary() {
    const text = summaryText();
    try { await navigator.clipboard.writeText(text); say('Summary copied.'); }
    catch { say('Copying is blocked in this browser. Use print or download instead.'); }
  }
  $('#est-actions').addEventListener('click', async (e) => {
    const ok = getEstimate().result.status === 'ok';
    const choice = await openActionSheet({
      title: 'This estimate',
      message: ok ? 'Take the figures and the working with you.' : 'There is no estimate yet, so only printing the inputs is possible.',
      cancelLabel: 'Close',
      anchor: e.currentTarget,
      actions: ok
        ? [{ label: 'Print this estimate', value: 'print' }, { label: 'Download the 25-year table (CSV)', value: 'csv' }, { label: 'Copy a summary', value: 'copy' }]
        : [{ label: 'Print the inputs', value: 'print' }],
    });
    if (choice === 'print') window.print();
    if (choice === 'csv') downloadCsv();
    if (choice === 'copy') copySummary();
  });

  /* ---------- Navigation kit ---------- */
  const jump = (sel, open) => () => {
    const el = $(sel);
    if (!el) return;
    const d = open ? el.closest('details') || (el.matches('details') ? el : null) : null;
    if (d) d.open = true;
    el.scrollIntoView();
    if (el.matches('input, button, select')) el.focus();
  };
  const sun = (month, hour) => () => { $('#sunpath').scrollIntoView(); setSun(month, hour); };
  const index = [
    { label: 'Overview', hint: 'Start with two numbers', href: '#hero' },
    { label: 'Sun path', hint: 'Section 01', href: '#sunpath' },
    { label: 'Four months that decide the year', hint: 'Sun path', onSelect: jump('.sun-notes') },
    { label: 'Estimate', hint: 'Section 02', href: '#estimate' },
    { label: 'Your estimate, full results', hint: 'Estimate', onSelect: jump('#results') },
    { label: 'Cumulative position over 25 years', hint: 'Chart', onSelect: jump('#chart') },
    { label: 'Year-by-year table', hint: 'Estimate', onSelect: jump('.yeartable', true) },
    { label: 'What this estimate cannot see', hint: 'Estimate', onSelect: jump('.unknowns') },
    { label: 'Subsidy or incentive', hint: 'Estimate input', onSelect: jump('#subsidy') },
    ...$$('.assume label').map((l) => ({ label: l.textContent, hint: 'Assumption', onSelect: () => openAssumptions(l.htmlFor) })),
    ...$$('.tip[aria-label]').map((b) => ({ label: b.getAttribute('aria-label').replace(/^About /, 'What is ').replace(/$/, '?'), hint: 'Term', onSelect: () => { if (b.closest('details')) openAssumptions(); b.scrollIntoView({ block: 'center' }); b.focus(); } })),
    { label: 'Process', hint: 'Section 03', href: '#process' },
    ...$$('.stepper h3').map((h, i) => ({ label: h.textContent, hint: `Step ${i + 1}`, onSelect: () => h.scrollIntoView({ block: 'center' }) })),
    { label: 'Request a roof survey', hint: 'Section 04', href: '#survey' },
    { label: 'Office, phone and email', hint: 'Contact', onSelect: jump('.foot') },
  ];
  const nav = initNav($('[data-studio-nav]'), {
    title: 'Tapas Solar estimate',
    // This site's main action is the estimate, so the button carries a small
    // calculator, not the kit's plus.
    actionIcon: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="5" y="3" width="14" height="18"/><path d="M8 7h8M8 11.5h2M11 11.5h2M14 11.5h2M8 14.5h2M11 14.5h2M14 14.5h2M8 17.5h5M14 17.5h2"/></svg>',
    labels: { action: 'Your estimate' },
    actions: [
      { label: 'See your estimate', href: '#results' },
      { label: 'Request a roof survey', href: '#survey' },
      { label: 'Open the assumptions', onSelect: () => openAssumptions() },
      { label: 'Print this estimate', onSelect: () => window.print() },
    ],
    shortcuts: {
      sunpath: [
        { label: 'June, midday', onSelect: sun(5, 12.5) },
        { label: 'July in the monsoon', onSelect: sun(6, 12.75) },
        { label: 'December, 4 pm', onSelect: sun(11, 16) },
      ],
      estimate: [
        { label: 'Open the assumptions', onSelect: () => openAssumptions() },
        { label: 'Year-by-year table', onSelect: jump('.yeartable', true) },
      ],
    },
    search: (q) => {
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      return index.filter((x) => words.every((w) => `${x.label} ${x.hint}`.toLowerCase().includes(w))).slice(0, 8);
    },
    drawer: [
      { label: 'Overview', hint: 'Two numbers in, one figure out', href: '#hero' },
      { label: 'Sun path', hint: '01', href: '#sunpath' },
      { label: 'Four months that decide the year', hint: '01', onSelect: jump('.sun-notes') },
      { label: 'Estimate', hint: '02', href: '#estimate' },
      { label: 'Assumptions', hint: '02', onSelect: () => openAssumptions() },
      { label: 'Cumulative position over 25 years', hint: '02', onSelect: jump('#chart') },
      { label: 'What this estimate cannot see', hint: '02', onSelect: jump('.unknowns') },
      { label: 'Process and durations', hint: '03', href: '#process' },
      { label: 'Request a roof survey', hint: '04', href: '#survey' },
      { label: 'Office, phone and email', hint: 'Contact', onSelect: jump('.foot') },
    ],
  });

  // A dot on Estimate when the hero inputs changed it while it was off screen.
  function estimateChangedElsewhere() {
    const r = $('#estimate').getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) nav.setBadge('estimate', { dot: true });
  }

  // A link to something inside a closed panel opens the panel.
  function reveal() {
    const id = location.hash.slice(1);
    if (!/^[\w-]+$/.test(id)) return;
    const el = document.getElementById(id);
    const d = el && el.closest('details');
    if (d && !d.open) { d.open = true; el.scrollIntoView(); }
  }
  addEventListener('hashchange', reveal);
  reveal();

  return {
    say,
    undoable,
    notices: (sel, o) => banner($(sel), o),
    estimateChangedElsewhere,
    openAssumptions,
  };
}
