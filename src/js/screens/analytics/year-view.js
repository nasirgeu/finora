/**
 * Analytics: year view
 *
 * One financial year: totals, growth, income against expenses, savings and year-on-year
 * comparison.
 */

/** The figures a year view works from: its months, this year's and last year's summaries, per-month totals. */
function analyticsYearData(c) {
    const y = analyticsState.y;
    const ks = c.keys.filter((k) => +k.slice(0, 4) == y);
    const s = analyticsSummary(
        appState.txns.filter((transaction) => +transaction.date.slice(0, 4) == y),
    );
    const mon = ks.map((k) => ({
        k,
        exp: sumBy(
            appState.txns.filter(
                (transaction) =>
                    monthKeyOf(transaction.date) == k &&
                    transaction.type === 'expense' &&
                    catFilt(transaction),
            ),
            (t) => t.amt,
        ),
        inc: c.by[k].inc,
    }));
    const hi = mon.slice().sort((a, b) => b.exp - a.exp)[0];
    const lo =
        mon
            .filter((m) => m.k < CURRENT_MONTH_KEY || ks.length === 1)
            .sort((a, b) => a.exp - b.exp)[0] || hi;
    const py = y - 1;
    const ps = analyticsSummary(
        appState.txns.filter((transaction) => +transaction.date.slice(0, 4) == py),
    );
    return { c, y, py, ks, s, ps, mon, hi, lo };
}

/** Year mode: year chips, totals, the month-by-month charts, year on year and the category splits. */
function analyticsYearBody(c) {
    const d = analyticsYearData(c);
    const years = [...new Set(c.keys.map((k) => +k.slice(0, 4)))];
    // The sections are joined with a newline and two spaces, exactly as the old single template did.
    return [
        analyticsYearChips(years, d.y) + catChips(),
        analyticsYearStats(d),
        analyticsYearHint(d),
        analyticsYearIncomeVsExpenses(d),
        analyticsYearSavings(d),
        analyticsYearOnYear(d),
        analyticsCategorySections(d.s, 'By category'),
    ].join('\n  ');
}

/** One chip per year with data; the chosen year is highlighted. */
function analyticsYearChips(years, y) {
    const chips = years
        .map(
            (x) =>
                `<button class="chip ${x == y ? 'on' : ''}" data-act="anY" data-v="${x}">${x}</button>`,
        )
        .join('');
    return `<div class="chips">${chips}</div>`;
}

/** The year's summary tiles, followed by the highest income month and the growth versus last year. */
function analyticsYearStats(d) {
    const { s, ks, hi, lo } = d;
    const tiles = [
        analyticsOpenStat('income', 'Income', 'pos', formatMoneyShort(s.inc)),
        analyticsOpenStat('expense', 'Expenses', '', formatMoneyShort(s.exp)),
        analyticsOpenStat(
            'all',
            'Savings',
            '',
            formatMoneyShort(s.sav),
            analyticsSavingsSplit(s, formatMoneyShort),
        ),
        analyticsStat('Avg monthly spending', '', formatMoney(s.exp / (ks.length || 1))),
        analyticsStat(
            'Highest · ' + (hi ? MONTH_SHORT_NAMES[+hi.k.slice(5) - 1] : ''),
            '',
            hi ? formatMoney(hi.exp) : '—',
        ),
        analyticsStat(
            'Lowest · ' + (lo ? MONTH_SHORT_NAMES[+lo.k.slice(5) - 1] : ''),
            '',
            lo ? formatMoney(lo.exp) : '—',
        ),
        analyticsYearGrowthStats(d),
    ];
    return `<div class="g2">${tiles.join('')}</div>`;
}

/** Highest income month, average monthly savings and income / expense growth versus the year before. */
function analyticsYearGrowthStats(d) {
    const { c, s, ks, mon, py } = d;
    const hi2 = mon.slice().sort((a, b) => b.inc - a.inc)[0];
    const pk2 = ks.map((k) => +k.slice(0, 4) - 1 + k.slice(4));
    const pi = sumBy(pk2, (k) => (c.by[k] ? c.by[k].inc : 0));
    const pe = sumBy(pk2, (k) => (c.by[k] ? c.by[k].exp : 0));
    return [
        analyticsStat(
            'Highest income · ' + (hi2 ? MONTH_SHORT_NAMES[+hi2.k.slice(5) - 1] : ''),
            'pos',
            hi2 ? formatMoney(hi2.inc) : '—',
        ),
        analyticsStat('Avg monthly savings', '', formatMoney(s.sav / (ks.length || 1))),
        analyticsStat(
            'Income growth vs ' + py,
            '',
            pi ? formatPercentSigned(((s.inc - pi) / pi) * 100) : '—',
        ),
        analyticsStat(
            'Expense growth vs ' + py,
            s.exp > pe ? 'neg' : 'pos',
            pe ? formatPercentSigned(((s.exp - pe) / pe) * 100) : '—',
        ),
    ].join('');
}

/** A hint when the year has fewer than 12 months of data (year to date, or when tracking started). */
function analyticsYearHint(d) {
    const { y, ks } = d;
    if (ks.length >= 12) return '';
    const text =
        y == +CURRENT_MONTH_KEY.slice(0, 4)
            ? 'Year to date — ' + ks.length + ' months.'
            : 'Tracking started in ' + monthLabelLong(ks[0]) + '.';
    return `<p class="hint" style="margin-top:8px">${text}</p>`;
}

/** Income and expenses bars for each month of the year. */
function analyticsYearIncomeVsExpenses(d) {
    const { ks, mon } = d;
    const chart = barChart({
        labels: ks.map((k) => MONTH_SHORT_NAMES[+k.slice(5) - 1].slice(0, 3)),
        series: [
            { name: 'Income', col: 'var(--pos)', vals: mon.map((m) => m.inc) },
            { name: 'Expenses', col: 'var(--acc)', vals: mon.map((m) => m.exp) },
        ],
        h: 150,
        maxLabels: 12,
    });
    return `<div class="sh">Income vs expenses</div><div class="card">${chart}</div>`;
}

/** Line chart of the savings of each month of the year. */
function analyticsYearSavings(d) {
    const { c, ks } = d;
    const chart = lineChart({
        labels: ks.map((k) => MONTH_SHORT_NAMES[+k.slice(5) - 1]),
        series: [
            { name: 'Savings', col: 'var(--pos)', vals: ks.map((k) => c.by[k].sav), area: true },
        ],
        h: 130,
        zero: true,
        maxLabels: 12,
    });
    return `<div class="sh">Monthly savings</div><div class="card">${chart}</div>`;
}

/** Year on year: spending by category this year against last year, with the overall change. */
function analyticsYearOnYear(d) {
    const { s, ps, y, py } = d;
    const allC = [...new Set([...Object.keys(s.cats), ...Object.keys(ps.cats)])]
        .sort((a, b) => (s.cats[b] || 0) - (s.cats[a] || 0))
        .slice(0, 8);
    const chart = ps.exp
        ? barChart({
              labels: allC.map((x) => (x.length > 8 ? x.slice(0, 7) + '…' : x)),
              series: [
                  { name: String(py), col: 'var(--sub)', vals: allC.map((x) => ps.cats[x] || 0) },
                  { name: String(y), col: 'var(--acc)', vals: allC.map((x) => s.cats[x] || 0) },
              ],
              h: 150,
              maxLabels: 8,
          })
        : '<div class="sub small">No data for ' + py + '.</div>';
    const change = ps.exp ? formatPercentSigned(((s.exp - ps.exp) / ps.exp) * 100) : '';
    return [
        [
            `<div class="sh">`,
            `<span>Year on year · ${py} vs ${y}`,
            `</span>`,
            `<span class="${s.exp > ps.exp ? 'neg' : 'pos'}">`,
            `${change}`,
            `</span>`,
            `</div>`,
        ].join(''),
        `<div class="card">${chart}</div>`,
    ].join('');
}
