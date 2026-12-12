/**
 * Validation
 *
 * Shared by forms, import and restore: amounts, dates, transaction shape.
 */

// Validation (shared by forms, import and restore)
const MAXAMT = 1e10;

function defAcct() {
  const A = S.accounts || [];
  const pick = A.find(a => a.id === S.set.defAcct);
  if (pick) return pick.id;
  return (
    A.find(
      a => a.kind != 'Cash' && /\bsbi\b|state bank/i.test((a.name || '') + ' ' + (a.provider || ''))
    ) ||
    A.find(a => /salary/i.test(a.type || '') && a.kind != 'Cash') ||
    A.find(a => a.kind != 'Cash') ||
    A[0] || { id: 'cash' }
  ).id;
}

function validDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return false;
  const x = new Date(d + 'T00:00:00Z');
  return (
    !isNaN(x) &&
    x.toISOString().slice(0, 10) == d &&
    +d.slice(0, 4) >= 1990 &&
    +d.slice(0, 4) <= 2100
  );
}

function decOK(v, n = 2) {
  const m = String(v)
    .trim()
    .match(/^\d+(\.(\d+))?$/);
  return !!m && (!m[2] || m[2].length <= n);
}

function amtErr(v, label = 'Amount', o = {}) {
  const s = String(v).trim();
  if (s === '') return 'Enter ' + label.toLowerCase() + '.';
  if (/^-/.test(s)) return label + ' can’t be negative.';
  if (!/^\d+(\.\d*)?$/.test(s)) return label + ' has invalid characters.';
  if (!decOK(s, o.dec ?? 2))
    return label + ' can have at most ' + (o.dec ?? 2) + ' decimal places.';
  const n = +s;
  if (!isFinite(n)) return label + ' is not a valid number.';
  if (!o.zero && n <= 0) return label + ' must be greater than zero.';
  if (n > (o.max || MAXAMT)) return label + ' looks too large.';
  return '';
}

const TXTYPES = ['expense', 'income', 'transfer'];

function txErr(t) {
  if (!t || typeof t != 'object') return 'not a record';
  if (!TXTYPES.includes(t.type)) return 'invalid type';
  if (!(typeof t.amt == 'number' && isFinite(t.amt) && t.amt > 0 && t.amt <= MAXAMT))
    return 'amount must be above zero';
  if (!validDate(t.date)) return 'invalid date';
  if (!String(t.mer || '').trim()) return 'missing title';
  return '';
}
