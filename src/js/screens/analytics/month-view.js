/**
 * Analytics: month view
 *
 * One month: navigation, totals, growth against the previous month and the cumulative spending
 * chart.
 */

/** Month mode: month switch, totals, highest expense, cumulative trend and the category splits. */
function analyticsMonthBody() {
    const k = analyticsState.k;
    const tx = appState.txns.filter((transaction) => monthKeyOf(transaction.date) == k);
    const s = analyticsSummary(tx);
    const nd = k == CURRENT_MONTH_KEY ? TODAY.getDate() : daysInMonth(k);
    const mx = tx
        .filter((t) => t.type === 'expense' && catFilt(t))
        .sort((a, b) => b.amt - a.amt)[0];
    const pk = addMonths(k, -1);
    const highest = mx
        ? `<div class="sh">Highest expense</div><div class="list">${transactionRow(mx)}</div>`
        : '';
    // The sections are joined with a newline and two spaces, exactly as the old single template did.
    return [
        analyticsMonthNav(k) + catChips(),
        analyticsMonthStats(s, k, pk, nd),
        highest,
        analyticsCumulativeSection(k, pk, nd),
        analyticsCategorySections(s, 'By category'),
    ].join('\n  ');
}

/** The card with the previous / next month buttons around the month name. */
function analyticsMonthNav(k) {
    return [
        `<div class="card flex" style="justify-content:space-between;padding:8px 10px">`,
        [
            `<button class="nbtn" data-act="anK" data-d="-1" aria-label="Previous month">${iconSvg('chevron-left')}</button>`,
        ].join(''),
        `<b style="font-size:16px">${monthLabelLong(k)}</b>`,
        [
            `<button class="nbtn" data-act="anK" data-d="1" aria-label="Next month" ${k >= CURRENT_MONTH_KEY ? 'disabled style="opacity:.3"' : ''}>`,
            iconSvg('chevron-right'),
            `</button>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** The month's summary tiles, followed by the growth tiles against last month. */
function analyticsMonthStats(s, k, pk, nd) {
    const tiles = [
        analyticsOpenStat('income', 'Income', 'pos', formatMoney(s.inc)),
        analyticsOpenStat('expense', 'Spending', '', formatMoney(s.exp)),
        analyticsOpenStat(
            'all',
            'Savings',
            '',
            formatMoney(s.sav),
            analyticsSavingsSplit(s, formatMoney),
        ),
        analyticsStat('Savings rate', '', s.inc ? formatPercent(s.rate, 0) : '—'),
        analyticsStat('Avg daily spending', '', formatMoney(s.exp / nd)),
        analyticsOpenStat('all', 'Transactions', '', s.n),
        analyticsMonthGrowthStats(s, k, pk, nd),
    ];
    return `<div class="g2">${tiles.join('')}</div>`;
}

/** Expense and income growth against last month (this month is compared over the same days). */
function analyticsMonthGrowthStats(s, k, pk, nd) {
    const p = analyticsSummary(
        appState.txns.filter((transaction) => monthKeyOf(transaction.date) == pk),
    );
    const pp =
        k == CURRENT_MONTH_KEY
            ? analyticsSummary(transactionsBetween(pk + '-01', dateInMonth(pk, nd)))
            : p;
    const expense = pp.exp
        ? analyticsStat(
              'Expense growth vs ' +
                  MONTH_SHORT_NAMES[+pk.slice(5) - 1] +
                  (k == CURRENT_MONTH_KEY ? ' (same days)' : ''),
              s.exp > pp.exp ? 'neg' : 'pos',
              formatPercentSigned(((s.exp - pp.exp) / pp.exp) * 100),
          )
        : '';
    const income = p.inc
        ? analyticsStat('Income growth', '', formatPercentSigned(((s.inc - p.inc) / p.inc) * 100))
        : '';
    return expense + income;
}

/** Running total of spending (within the category filter) for each of the first n days of a month. */
function analyticsCumulative(kk, n) {
    let a = 0;
    const r = [];
    for (let d = 1; d <= n; d++) {
        a += sumBy(
            appState.txns.filter(
                (transaction) =>
                    transaction.date == dateInMonth(kk, d) &&
                    transaction.type === 'expense' &&
                    catFilt(transaction),
            ),
            (t) => t.amt,
        );
        r.push(a);
    }
    return r;
}

/** This month's cumulative spending against last month's, as two lines. */
function analyticsCumulativeSection(k, pk, nd) {
    const cur = analyticsCumulative(k, nd);
    const prev = analyticsCumulative(pk, daysInMonth(pk));
    const L = Math.max(cur.length, prev.length);
    const chart = lineChart({
        labels: Array.from({ length: L }, (_, i) => String(i + 1)),
        series: [
            {
                name: monthLabel(k),
                col: 'var(--acc)',
                vals: Array.from({ length: L }, (_, i) => (i < cur.length ? cur[i] : null)),
                area: true,
            },
            { name: monthLabel(pk), col: 'var(--sub)', vals: prev, dash: true, w: 1.5 },
        ],
        h: 150,
        maxLabels: 7,
    });
    return `<div class="sh">Spending trend · cumulative</div><div class="card">${chart}</div>`;
}
