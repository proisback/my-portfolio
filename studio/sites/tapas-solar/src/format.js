// Indian number formatting, written by hand so it never depends on locale data.
export function inr(n) {
  if (!Number.isFinite(n)) return '0';
  const neg = n < 0;
  const s = String(Math.round(Math.abs(n)));
  let out = s;
  if (s.length > 3) {
    const last = s.slice(-3);
    const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    out = `${rest},${last}`;
  }
  return (neg ? '-' : '') + out;
}

export const rupees = (n) => `\u20B9${inr(n)}`;

// Short form for chart axes and tight spots: thousand, lakh, crore.
export function rupeesShort(n) {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e7) return `${sign}\u20B9${trim(a / 1e7, a >= 1e8 ? 1 : 2)} crore`;
  if (a >= 1e5) return `${sign}\u20B9${trim(a / 1e5, a >= 1e6 ? 1 : 2)} lakh`;
  if (a >= 1e3) return `${sign}\u20B9${inr(Math.round(a / 1e3) * 1e3)}`;
  return `${sign}\u20B9${Math.round(a)}`;
}

export function trim(n, dp) {
  return Number(n.toFixed(dp)).toString();
}

export function fixed(n, dp = 1) {
  return n.toFixed(dp);
}

// Tightest form, for chart axes only: 50L, 1.5Cr.
export function rupeesAxis(n) {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e7) return `${sign}\u20B9${trim(a / 1e7, 2)}Cr`;
  if (a >= 1e5) return `${sign}\u20B9${trim(a / 1e5, 1)}L`;
  if (a >= 1e3) return `${sign}\u20B9${trim(a / 1e3, 1)}K`;
  return `${sign}\u20B9${Math.round(a)}`;
}
