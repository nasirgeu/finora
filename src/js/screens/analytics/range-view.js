/**
 * Analytics: custom range view
 *
 * A custom date range: the date picker card, totals and spending over time.
 */

/** Custom range mode: the date pickers, totals, spending over time and the category splits. */
function analyticsRangeBody() {
    const tx = transactionsBetween(analyticsState.from, analyticsState.to);
    const s = analyticsSummary(tx, 0, false);
    const days = daysBetween(analyticsState.from, analyticsState.to) + 1;
    const byD = {};
    tx.filter((t) => t.type === 'expense' && catFilt(t)).forEach((t) => {
        const k = days > 62 ? monthKeyOf(t.date) : t.date;
        byD[k] = (byD[k] || 0) + t.amt;
    });
    const keys = Object.keys(byD).sort();
    // The sections are joined with a newline and two spaces, exactly as the old single template did.
    return [
        analyticsRangeDateCard() + catChips(),
        analyticsRangeStats(s, days),
        analyticsRangeOverTime(byD, keys),
        analyticsCategorySections(s, 'By category'),
    ].join('\n  ');
}

/** The card with the From / To date fields and the quick range chips. */
function analyticsRangeDateCard() {
    const chips = ANALYTICS_RANGE_CHIPS.map(
        ([l, n]) => `<button class="chip" data-act="anRng" data-n="${n}">${l}</button>`,
    ).join('');
    return [
        [
            `<div class="card">`,
            `<div class="g2">`,
            `<label class="small sub">From<input type="date" class="inp box" style="text-align:left" value="${analyticsState.from}" data-ch="anFrom" max="${TODAY_KEY}">`,
            `</label>`,
        ].join(''),
        [
            `<label class="small sub">To<input type="date" class="inp box" style="text-align:left" value="${analyticsState.to}" data-ch="anTo" max="${TODAY_KEY}">`,
            `</label>`,
            `</div>`,
        ].join(''),
        `<div class="chips" style="margin-top:8px;margin-bottom:-6px">${chips}</div></div>`,
    ].join('');
}

/** Income, spending, average per day and savings rate for the range. */
function analyticsRangeStats(s, days) {
    const tiles = [
        analyticsOpenStat('income', 'Income', 'pos', formatMoney(s.inc)),
        analyticsOpenStat('expense', 'Spending', '', formatMoney(s.exp)),
        analyticsStat('Avg per day', '', formatMoney(s.exp / days)),
        analyticsStat('Savings rate', '', formatPercent(s.rate, 0)),
    ];
    return `<div class="g2">${tiles.join('')}</div>`;
}

/** Bars of spending per day (or per month for long ranges), or a note when there is none. */
function analyticsRangeOverTime(byD, keys) {
    const chart = keys.length
        ? barChart({
              labels: keys.map((k) => (k.length === 7 ? monthLabel(k) : dateLabelShort(k))),
              series: [{ name: 'Spent', col: 'var(--acc)', vals: keys.map((k) => byD[k]) }],
              h: 140,
              maxLabels: 6,
          })
        : '<div class="sub small">No spending in this range.</div>';
    return `<div class="sh">Spending over time</div><div class="card">${chart}</div>`;
}
