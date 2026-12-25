// Words and rows for the process ledger. Shared by the page and the prerender
// script so the numbers in the HTML and the numbers on scroll are the same.
import { fmt } from './flange.js';

const kg = (v) => `${v.toFixed(2)} kg`;
const O = '\u00D8';

export function stageText(p, st) {
  const [billet, blank, mach] = st.list.map((x) => x.solid);
  const r = st.removed;
  return {
    removed: [
      'Nothing yet',
      st.punched ? `Slug ${kg(r.slug)}, scale ${kg(r.scale)}` : `Scale ${kg(r.scale)}`,
      `Swarf ${kg(r.swarf)}`,
      `Drillings ${kg(r.drill)}`,
    ],
    size: [
      `${O}${fmt(billet.R * 2, 0)} bar, ${fmt(billet.T, 0)} long`,
      `${O}${fmt(blank.R * 2, 0)} forging${st.punched ? `, bore ${O}${fmt(blank.b * 2, 0)} punched` : ', solid'}`,
      `${O}${fmt(mach.R * 2)}${mach.b > 0 ? `, bore ${O}${fmt(mach.b * 2)}` : ''}, ${fmt(mach.T + mach.rfH)} over the face`,
      `${p.n} x ${O}${fmt(p.hole)} on ${O}${fmt(p.bc)}`,
    ],
  };
}

// [label, value, row class]
export function ledgerRows(st) {
  const r = st.removed, L = st.list;
  const rows = [['Billet, sawn', kg(L[0].kg), '']];
  if (st.punched) rows.push(['Punched slug', `\u2212${kg(r.slug)}`, '']);
  rows.push(['Scale and flash', `\u2212${kg(r.scale)}`, ''], ['Swarf from turning', `\u2212${kg(r.swarf)}`, ''], ['Drillings', `\u2212${kg(r.drill)}`, ''], ['Finished flange', kg(L[3].kg), 'sum__total']);
  return rows;
}
