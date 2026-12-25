// Indian number formatting: lakh and crore, with 2,2,3 digit grouping.

export function groupIN(n) {
  const neg = n < 0;
  const s = String(Math.round(Math.abs(n)));
  if (s.length <= 3) return (neg ? '\u2212' : '') + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return (neg ? '\u2212' : '') + rest + ',' + last3;
}

export const rupees = (n) => '\u20B9' + groupIN(n);

const trim = (x, dp) => {
  const s = x.toFixed(dp);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
};

/** ₹5.65 crore, ₹42.3 lakh, ₹85,000 */
export function rupeesShort(n, unit = true) {
  const a = Math.abs(n);
  const sign = n < 0 ? '\u2212' : '';
  if (a >= 9999500) {
    const c = a / 1e7;
    // From a thousand crore up the figure is grouped: 13,393 crore.
    const text = c >= 999.5 ? groupIN(c) : trim(c, c >= 100 ? 0 : c >= 10 ? 1 : 2);
    return `${sign}\u20B9${text}${unit ? ' crore' : ' cr'}`;
  }
  if (a >= 99950) {
    const l = a / 1e5;
    return `${sign}\u20B9${trim(l, l >= 10 ? 1 : 2)}${unit ? ' lakh' : ' L'}`;
  }
  return sign + rupees(a);
}

/** 10, 7.5, and a real minus sign for anything below zero. */
export function pctText(n) {
  const r = Math.round(n * 10) / 10;
  return (r < 0 ? '\u2212' : '') + String(Math.abs(r));
}

/** "a 10%" or "an 8%": the article follows how the number is said aloud. */
export function aPct(n) {
  const t = pctText(n);
  return `${/^(8|11(\.|$)|18(\.|$))/.test(t) ? 'an' : 'a'} ${t}%`;
}

export const yearsText = (n) => `${n} ${n === 1 ? 'year' : 'years'}`;
