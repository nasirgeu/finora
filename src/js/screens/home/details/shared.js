/**
 * Home detail sheets: shared helpers
 *
 * The month Home is showing, usual spending and the day-by-day bars used by the detail sheets.
 */

// Home details: tap Spent / Income / Saved to expand

/** The month Home is showing: the one picked with the month switch, or the current month. */
function homeMonthKey() {
    const c = monthlyAggregates();
    return homeMonthPick && c.by[homeMonthPick] ? homeMonthPick : CURRENT_MONTH_KEY;
}

/** The usual monthly spending: the average of up to 12 earlier months that had any. */
function usualOf(c) {
    const past = c.keys.filter((x) => x < CURRENT_MONTH_KEY && c.by[x].exp > 0).slice(-12);
    return past.length ? Math.round(sumBy(past, (x) => c.by[x].exp) / past.length) : 0;
}

/** Colour of a category, grey when it is unknown. */
function categoryColour(n) {
    return (CATS[n] || [0, '#8E8E93'])[1];
}

/** Bars of spending per day of the month, with the days still to come greyed out. */
function dayBars(b, k, cur) {
    const dm = daysInMonth(k);
    const nd = cur ? TODAY.getDate() : dm;
    const vals = [...Array(dm)].map((_, i) => b.days[i + 1] || 0);
    const mx = Math.max(...vals, 1);
    const monthName = escapeHtml(monthLabelLong(k).split(' ')[0]);
    const bars = vals.map((v, i) => dayBar(v, i, nd, cur, mx, monthName)).join('');
    return [
        [
            `<div style="display:flex;align-items:flex-end;gap:2px;height:86px;margin:10px 0 4px">${bars}</div>`,
        ].join(''),
        [
            `<div class="flex tiny sub" style="justify-content:space-between">`,
            `<span>1</span>`,
            `<span>${Math.round(dm / 2)}</span>`,
            `<span>${dm}</span>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** One day's bar: height by spend, grey for future days, with a tooltip. */
function dayBar(v, i, nd, cur, mx, monthName) {
    const color = i + 1 > nd ? 'var(--line)' : v ? 'var(--acc)' : 'var(--fill)';
    const opacity = i + 1 == nd && cur ? 1 : 0.85;
    return [
        `<i style="flex:1;border-radius:2px 2px 0 0;min-height:2px;height:${Math.max(2, (v / mx) * 100)}%;background:${color};opacity:${opacity}" data-tip="${i + 1} ${monthName} · ${escapeHtml(formatMoney(v))}">`,
        `</i>`,
    ].join('');
}
