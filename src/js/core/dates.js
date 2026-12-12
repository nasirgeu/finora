/**
 * Dates
 *
 * Today / current-month constants and pure helpers for days, months, financial years and
 * relative labels.
 */

// Dates & helpers
const pad = n => String(n).padStart(2, '0');

const NOW = new Date();

const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate());

const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

const pd = s => {
  const a = String(s).split('-').map(Number);
  return new Date(a[0], (a[1] || 1) - 1, a[2] || 1);
};

const mk = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);

const mkOf = s => s.slice(0, 7);

const TD = ymd(TODAY);
const CURM = mk(TODAY);

const addM = (k, n) => {
  const [y, m] = k.split('-').map(Number);
  return mk(new Date(y, m - 1 + n, 1));
};

const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MFULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const mlab = k => {
  const [y, m] = k.split('-').map(Number);
  return MN[m - 1] + ' ' + y;
};

const mlong = k => {
  const [y, m] = k.split('-').map(Number);
  return MFULL[m - 1] + ' ' + y;
};

const dlab = s => {
  const d = pd(s);
  return d.getDate() + ' ' + MN[d.getMonth()] + ' ' + d.getFullYear();
};

const dshort = s => {
  const d = pd(s);
  return d.getDate() + ' ' + MN[d.getMonth()];
};

const dimk = k => {
  const [y, m] = k.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

const dayK = (k, d) => k + '-' + pad(Math.min(Math.max(1, d), dimk(k)));

const mdiff = (a, b) => {
  const [y1, m1] = a.split('-').map(Number);
  const [y2, m2] = b.split('-').map(Number);
  return (y2 - y1) * 12 + m2 - m1;
};

const fyOf = k => {
  const [y, m] = k.split('-').map(Number);
  return m >= (S && S.set ? S.set.fyStart : 4) ? y : y - 1;
};

const fyLab = y =>
  S && S.set && S.set.fyStart == 1 ? 'CY ' + y : 'FY ' + y + '-' + String(y + 1).slice(2);

const ddiff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);

const addD = (s, n) => {
  const d = pd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

const relDay = s => {
  const n = ddiff(TD, s);
  return n == 0 ? 'Today' : n == -1 ? 'Yesterday' : n == 1 ? 'Tomorrow' : dshort(s);
};

function nextDate(day, from = TD) {
  let k = mkOf(from);
  let d = dayK(k, day);
  if (d < from) d = dayK(addM(k, 1), day);
  return d;
}
