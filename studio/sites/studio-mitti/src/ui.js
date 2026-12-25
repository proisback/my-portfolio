// The shared navigation kit and parts kit, wired to this page. Loaded after
// first paint. Without it the page still has plain links, native disclosure
// rows, a working estimator and a form that prints.
import { initNav } from '../../../shared/nav/nav.js';
import { initParts, initAccordion, toast, banner, openSheet, openActionSheet } from '../../../shared/parts/parts.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initUI({ estimator, form }) {
  const phone = window.matchMedia('(max-width: 719px)');
  const go = (el) => { if (el) el.scrollIntoView({ block: 'start' }); };
  const sheets = $$('[data-sheet]').map((el) => ({ id: el.id, no: el.dataset.sheet, name: el.dataset.label }));

  /* ---- parts: tooltips on terms ---- */
  initParts();

  /* ---- parts: accordion for the workings and (on wide screens) the project rows ---- */
  initAccordion($('#workings'));
  const rows = $$('.row');
  const sheet = $('#plan-sheet');
  const sheetBody = $('#plan-sheet-body');
  let sheetOpen = false;
  let pushed = false;

  // On a phone a project opens in a bottom sheet, so the visitor keeps their place in the index.
  function openProject(row) {
    if (!phone.matches) {
      if (!row.open) $('summary', row).click();
      go(row);
      return;
    }
    if (sheetOpen) return;
    sheetOpen = true;
    const body = $('.row__body', row);
    $('#plan-sheet-title').textContent = row.dataset.name;
    sheetBody.append(body);
    history.pushState({ sheet: 1 }, '');
    pushed = true;
    openSheet(sheet).then(() => {
      row.append(body);
      sheetOpen = false;
      if (pushed) { pushed = false; history.back(); }   // closed by hand: drop the history entry we added
    });
  }
  // Back closes the sheet first and leaves the visitor where they were.
  window.addEventListener('popstate', () => {
    if (sheetOpen && pushed) { pushed = false; sheet.close(); }
  });

  rows.forEach((row) => {
    if (phone.matches) row.open = false;
    initAccordion(row);
    const sum = $('summary', row);
    row.addEventListener('click', (ev) => {
      if (!phone.matches || !sum.contains(ev.target)) return;
      ev.preventDefault();
      ev.stopPropagation();
      openProject(row);
    }, true);
    // one row open at a time on wide screens
    sum.addEventListener('click', () => {
      if (phone.matches || !row.open || row.classList.contains('pk-closing')) return;
      rows.forEach((o) => { if (o !== row && o.open && !o.classList.contains('pk-closing')) $('summary', o).click(); });
    });
  });

  /* ---- parts: toast with undo for the two things that wipe work ---- */
  document.addEventListener('mitti:reset', (ev) => {
    toast('Our figures are back in every box.', { action: 'Undo', onAction: ev.detail.undo });
  });
  const clear = $('#clear');
  if (clear && form) {
    clear.hidden = false;
    clear.addEventListener('click', () => {
      if (form.isEmpty()) { toast('The form is already empty.'); return; }
      const undo = form.clear();
      toast('Your answers and the saved draft are cleared.', { action: 'Undo', onAction: undo });
    });
  }

  /* ---- parts: banner while offline (a condition that lasts until fixed) ---- */
  const region = $('#net-banner');
  let closeBanner = null;
  const net = () => {
    if (navigator.onLine === false && !closeBanner) {
      closeBanner = banner(region, { kind: 'caution', message: 'You are offline. The estimator still works. The brief cannot be sent until you are connected again.', dismissible: false });
    } else if (navigator.onLine !== false && closeBanner) { closeBanner(); closeBanner = null; }
  };
  window.addEventListener('offline', net);
  window.addEventListener('online', net);
  net();

  /* ---- parts: action sheet for the three ways to keep the brief ---- */
  const keep = $('#print');
  if (keep && form) {
    keep.textContent = keep.dataset.menu;
    keep.setAttribute('aria-haspopup', 'dialog');
    keep.addEventListener('click', async () => {
      const choice = await openActionSheet({
        title: 'Keep a copy of the brief',
        actions: [{ label: 'Print the sheet', value: 'print' }, { label: 'Download as a text file', value: 'file' }, { label: 'Copy the text', value: 'copy' }],
        anchor: keep,
      });
      if (choice === 'print') window.print();
      if (choice === 'file') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([form.text()], { type: 'text/plain' }));
        a.download = 'studio-mitti-brief.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
      if (choice === 'copy') {
        try { await navigator.clipboard.writeText(form.text()); toast('The brief is on your clipboard.'); }
        catch { toast('This browser blocked copying. Print or download it instead.'); }
      }
    });
  }

  /* ---- navigation kit ---- */
  // The kit buzzes on a section change. Browsers refuse that before the first tap and log a
  // warning, so let it through only once the visitor has touched the page.
  try {
    const buzz = navigator.vibrate && navigator.vibrate.bind(navigator);
    if (buzz) Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => (navigator.userActivation && navigator.userActivation.hasBeenActive ? buzz(p) : false) });
  } catch { /* leave it as it is */ }
  const navEl = $('[data-studio-nav]');
  if (!navEl) return;
  const steps = $$('.step');
  const terms = $$('.term[data-pk-tip]');
  const index = [
    ...sheets.map((s) => ({ label: s.name, hint: `Sheet ${s.no}`, href: '#' + s.id })),
    ...rows.map((row) => ({ label: row.dataset.name, hint: row.dataset.place, onSelect: () => { go($('#work')); openProject(row); } })),
    ...steps.map((st, i) => ({ label: $('.step__head', st).textContent, hint: `Section, layer ${i + 1} of 6`, onSelect: () => go(st) })),
    ...terms.map((t) => ({ label: t.textContent, hint: t.dataset.pkTip, onSelect: () => { t.scrollIntoView({ block: 'center' }); t.focus(); } })),
    { label: 'Rates and assumptions', hint: 'How the estimate is worked out', onSelect: () => estimator.openWorkings() },
  ];
  const nav = initNav(navEl, {
    title: `${sheets[0].no}  ${sheets[0].name}`,
    actions: [
      { label: 'Get a budget range', href: '#estimate' },
      { label: 'Send the brief', href: '#enquire' },
      { label: 'Email the studio', href: 'mailto:hello@studiomitti.example' },
    ],
    shortcuts: {
      section: steps.map((st, i) => ({ label: `${i + 1}. ${$('.step__tag', st).lastChild.textContent.trim()}`, onSelect: () => go(st) })),
      work: rows.map((row) => ({ label: row.dataset.name, onSelect: () => { go($('#work')); openProject(row); } })),
      estimate: [
        { label: 'How we worked this out', onSelect: () => estimator.openWorkings() },
        { label: 'Put our figures back', onSelect: () => $('#reset').click() },
      ],
    },
    search: (q) => {
      const needle = q.trim().toLowerCase();
      return needle ? index.filter((x) => (x.label + ' ' + (x.hint || '')).toLowerCase().includes(needle)).slice(0, 8) : [];
    },
    drawer: sheets.map((s) => ({ label: s.name, hint: s.no, href: '#' + s.id })),
    actionIcon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-5L16 4.2l3.8 3.8L9 18.8z"/><path d="M13.6 6.6l3.8 3.8"/></svg>',
    labels: { action: 'Start a project', search: 'Find a sheet, project or term', menu: 'Sheets' },
    onChange: (id) => {
      const s = sheets.find((x) => x.id === id);
      const t = $('.sn-title span');
      if (s && t) t.textContent = `${s.no}  ${s.name}`;
    },
  });

  // The action button keeps its full name for assistive tech; on phones it shows icon and "Start".
  const act = document.querySelector('.sn-action');
  if (act) {
    act.setAttribute('aria-label', 'Start a project');
    const lab = act.querySelector('span');
    if (lab) { lab.textContent = 'Start'; const more = document.createElement('i'); more.textContent = ' a project'; lab.append(more); }
  }

  // A dot on Brief when the visitor has changed the estimate it carries. It clears when they get there.
  estimator.onChange((state, byUser) => { if (byUser && state && state.e.ok) nav.setBadge('enquire', { dot: true }); });
}
