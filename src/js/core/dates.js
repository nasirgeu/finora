/**
 * Dates
 *
 * Today / current-month constants and pure helpers for days, months, financial years and
 * relative labels.
 */

const padTwoDigits = (n) => String(n).padStart(2, '0');

const NOW = new Date();

const TODAY = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate());

const toDateKey = (d) =>
    d.getFullYear() + '-' + padTwoDigits(d.getMonth() + 1) + '-' + padTwoDigits(d.getDate());

const parseDateKey = (s) => {
    const a = String(s).split('-').map(Number);
    return new Date(a[0], (a[1] || 1) - 1, a[2] || 1);
};

const toMonthKey = (d) => d.getFullYear() + '-' + padTwoDigits(d.getMonth() + 1);

const monthKeyOf = (s) => s.slice(0, 7);

const TODAY_KEY = toDateKey(TODAY);
const CURRENT_MONTH_KEY = toMonthKey(TODAY);

const addMonths = (k, n) => {
    const [y, m] = k.split('-').map(Number);
    return toMonthKey(new Date(y, m - 1 + n, 1));
};

const MONTH_SHORT_NAMES = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
];

const MONTH_NAMES = [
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

const monthLabel = (k) => {
    const [y, m] = k.split('-').map(Number);
    return MONTH_SHORT_NAMES[m - 1] + ' ' + y;
};

const monthLabelLong = (k) => {
    const [y, m] = k.split('-').map(Number);
    return MONTH_NAMES[m - 1] + ' ' + y;
};

const dateLabel = (s) => {
    const d = parseDateKey(s);
    return d.getDate() + ' ' + MONTH_SHORT_NAMES[d.getMonth()] + ' ' + d.getFullYear();
};

const dateLabelShort = (s) => {
    const d = parseDateKey(s);
    return d.getDate() + ' ' + MONTH_SHORT_NAMES[d.getMonth()];
};

const daysInMonth = (k) => {
    const [y, m] = k.split('-').map(Number);
    return new Date(y, m, 0).getDate();
};

const dateInMonth = (k, d) => k + '-' + padTwoDigits(Math.min(Math.max(1, d), daysInMonth(k)));

const monthsBetween = (a, b) => {
    const [y1, m1] = a.split('-').map(Number);
    const [y2, m2] = b.split('-').map(Number);
    return (y2 - y1) * 12 + m2 - m1;
};

const financialYearOf = (k) => {
    const [y, m] = k.split('-').map(Number);
    return m >= (appState && appState.set ? appState.set.fyStart : 4) ? y : y - 1;
};

const financialYearLabel = (y) =>
    appState && appState.set && appState.set.fyStart == 1
        ? 'CY ' + y
        : 'FY ' + y + '-' + String(y + 1).slice(2);

const daysBetween = (a, b) => Math.round((parseDateKey(b) - parseDateKey(a)) / 864e5);

const addDays = (s, n) => {
    const d = parseDateKey(s);
    d.setDate(d.getDate() + n);
    return toDateKey(d);
};

const relativeDayLabel = (s) => {
    const n = daysBetween(TODAY_KEY, s);
    return n == 0 ? 'Today' : n == -1 ? 'Yesterday' : n == 1 ? 'Tomorrow' : dateLabelShort(s);
};

function nextDate(day, from = TODAY_KEY) {
    let k = monthKeyOf(from);
    let d = dateInMonth(k, day);
    if (d < from) d = dateInMonth(addMonths(k, 1), day);
    return d;
}
