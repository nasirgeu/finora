/**
 * Number formatting
 *
 * Indian digit grouping: ₹1,25,000 / ₹1.25 L / ₹1.2 Cr, percentages, and the hide-balances
 * switch.
 */

// Formatting
function fmtN(n) {
  n = Math.round(n);
  return Math.abs(n).toLocaleString(S && S.set.fmt == 'intl' ? 'en-US' : 'en-IN');
}

function M(n, o = {}) {
  if (S && S.set.hide && !o.show) return '₹ ••••';
  const s = (n < 0 ? '−' : o.plus && n > 0 ? '+' : '') + '₹' + fmtN(n);
  return s;
}

function MS(n, o = {}) {
  if (S && S.set.hide && !o.show) return '₹ ••••';
  const a = Math.abs(n);
  const g = n < 0 ? '−' : o.plus && n > 0 ? '+' : '';
  if (S.set.fmt == 'intl') {
    return a >= 1e6
      ? g + '₹' + (a / 1e6).toFixed(2) + 'M'
      : a >= 1e4
        ? g + '₹' + (a / 1e3).toFixed(1) + 'K'
        : g + '₹' + fmtN(a);
  }
  return a >= 1e7
    ? g + '₹' + (a / 1e7).toFixed(2) + ' Cr'
    : a >= 1e5
      ? g + '₹' + (a / 1e5).toFixed(2) + ' L'
      : g + '₹' + fmtN(a);
}

const P = (n, d = 1) => (isFinite(n) ? (n >= 0 ? '' : '−') + Math.abs(n).toFixed(d) : '0') + '%';

const PS = (n, d = 1) => (n > 0 ? '+' : '') + P(n, d);
