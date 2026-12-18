/**
 * Analytics: lifetime view
 *
 * Everything since tracking began: totals, yearly table, net worth, money put in, investments
 * and the spending trend.
 */

/** The figures a lifetime view works from: every month, the full months, totals and per-year totals. */
function analyticsLifeData(c) {
    const ks = c.keys;
    const B = ks.map((k) => c.by[k]);
    const full = B.filter((b) => b.k < CURRENT_MONTH_KEY);
    const inc = sumBy(B, (b) => b.inc);
    const exp = sumBy(B, (b) => b.exp);
    const hi = full.slice().sort((a, b) => b.exp - a.exp)[0];
    const lo = full.slice().sort((a, b) => a.exp - b.exp)[0];
    const years = [...new Set(ks.map((k) => +k.slice(0, 4)))];
    const yr = years.map((y) => {
        const b = B.filter((x) => +x.k.slice(0, 4) == y);
        return { y, inc: sumBy(b, (x) => x.inc), exp: sumBy(b, (x) => x.exp), n: b.length };
    });
    const h = netWorthHistory();
    const s = analyticsSummary(appState.txns);
    return { c, ks, B, full, inc, exp, hi, lo, yr, h, s };
}

/** Lifetime mode: totals, net worth and investment growth, yearly table, spending trend and category splits. */
function analyticsLifeBody(c) {
    const d = analyticsLifeData(c);
    // The sections are joined with a newline and two spaces, exactly as the old single template did.
    return [
        catChips() + analyticsLifeSummaryCard(d),
        analyticsLifeStats(d),
        analyticsLifeYearly(d.yr),
        analyticsLifeNetWorth(d.h),
        analyticsLifeInvestments(d.h),
        analyticsLifeSpendingTrend(d),
        analyticsCategorySections(d.s, 'By category · lifetime'),
    ].join('\n  ');
}

/** One big figure of the lifetime card: label and value. */
function analyticsLifeFigure(label, cls, value) {
    return `<div><div class="tiny sub">${label}</div><div class="${cls}">${value}</div></div>`;
}

/** The lifetime card: income, expenses, savings and the savings rate, with what the rate means. */
function analyticsLifeSummaryCard(d) {
    const { ks, B, inc, exp, s } = d;
    const figures = [
        analyticsLifeFigure('Lifetime income', 'mid2 num pos', formatMoneyShort(inc)),
        analyticsLifeFigure(
            'Lifetime expenses',
            'mid2 num',
            formatMoneyShort(analyticsState.cats.length ? s.exp : exp),
        ),
        analyticsLifeFigure(
            'Lifetime savings',
            'mid2 num',
            formatMoneyShort(sumBy(B, (b) => b.sav)),
        ),
        analyticsLifeFigure(
            'Savings rate',
            'mid2',
            inc ? formatPercent(((inc - exp) / inc) * 100) : '—',
        ),
    ].join('');
    return [
        `<div class="card"><div class="tiny sub">Since ${monthLabelLong(appState.start)} · ${ks.length} months</div>`,
        `<div class="g2" style="margin-top:8px">${figures}</div>`,
        [
            `<div class="tiny sub"`,
            ` style="margin-top:8px">Savings rate = (income − expenses) ÷ income. This is cash saved, not net worth — net worth also includes market gains, EPF and loans.</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Averages, highest and lowest month, transaction count and net worth, then the growth tiles. */
function analyticsLifeStats(d) {
    const { ks, inc, exp, hi, lo } = d;
    const tiles = [
        analyticsStat('Avg monthly income', '', formatMoney(inc / ks.length)),
        analyticsStat('Avg monthly expenses', '', formatMoney(exp / ks.length)),
        analyticsStat(
            'Highest · ' + (hi ? monthLabel(hi.k) : ''),
            '',
            hi ? formatMoney(hi.exp) : '',
        ),
        analyticsStat(
            'Lowest · ' + (lo ? monthLabel(lo.k) : ''),
            '',
            lo ? formatMoney(lo.exp) : '',
        ),
        analyticsOpenStat('all', 'Transactions', '', appState.txns.length.toLocaleString('en-IN')),
        analyticsStat('Net worth now', '', formatMoneyShort(netWorth().net)),
        analyticsLifeGrowthStats(d),
    ];
    return `<div class="g2">${tiles.join('')}</div>`;
}

/** Highest income month, average monthly savings and yearly income / expense growth over full years. */
function analyticsLifeGrowthStats(d) {
    const { ks, inc, exp, full, yr } = d;
    const hi2 = full.slice().sort((a, b) => b.inc - a.inc)[0];
    const fy = yr.filter((x) => x.n == 12);
    const g = (a, b, n) => (a && n > 0 ? ((b / a) ** (1 / n) - 1) * 100 : 0);
    const incGrowth =
        fy.length > 1
            ? formatPercentSigned(g(fy[0].inc, fy[fy.length - 1].inc, fy.length - 1))
            : '—';
    const expGrowth =
        fy.length > 1
            ? formatPercentSigned(g(fy[0].exp, fy[fy.length - 1].exp, fy.length - 1))
            : '—';
    return [
        analyticsStat(
            'Highest income · ' + (hi2 ? monthLabel(hi2.k) : ''),
            'pos',
            hi2 ? formatMoney(hi2.inc) : '',
        ),
        analyticsStat('Avg monthly savings', '', formatMoney((inc - exp) / ks.length)),
        analyticsStat('Income growth / yr', '', incGrowth),
        analyticsStat('Expense growth / yr', '', expGrowth),
    ].join('');
}

/** Yearly comparison: income and expenses bars per year and a table of the yearly totals. */
function analyticsLifeYearly(yr) {
    const chart = barChart({
        labels: yr.map((x) => String(x.y)),
        series: [
            { name: 'Income', col: 'var(--pos)', vals: yr.map((x) => x.inc) },
            { name: 'Expenses', col: 'var(--acc)', vals: yr.map((x) => x.exp) },
        ],
        h: 150,
    });
    return [
        `<div class="sh">Yearly comparison</div><div class="card">${chart}`,
        [
            `<table class="tb" style="margin-top:8px">`,
            `<thead>`,
            `<tr>`,
            `<th>Year</th>`,
            `<th>Income</th>`,
            `<th>Spent</th>`,
            `<th>Avg/mo</th>`,
            `<th>Saved</th>`,
            `</tr>`,
            `</thead>`,
        ].join(''),
        [
            `<tbody>${yr.map(analyticsLifeYearRow).join('')}</tbody>`,
            `</table>`,
            `<div class="tiny sub">* partial year</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** One row of the yearly table (a * marks a partial year). */
function analyticsLifeYearRow(x) {
    return [
        `<tr><td>${x.y}${x.n < 12 ? '*' : ''}</td><td>${formatMoneyShort(x.inc)}</td><td>${formatMoneyShort(x.exp)}</td>`,
        `<td>${formatMoneyShort(x.exp / x.n)}</td><td>${formatPercent(((x.inc - x.exp) / x.inc) * 100, 0)}</td></tr>`,
    ].join('');
}

/** Line chart of net worth at every month end. */
function analyticsLifeNetWorth(h) {
    const chart = lineChart({
        labels: h.map((x) => monthLabel(x.k)),
        series: [{ name: 'Net worth', col: 'var(--acc)', vals: h.map((x) => x.v), area: true }],
        h: 150,
    });
    return `<div class="sh">Net worth growth</div><div class="card">${chart}</div>`;
}

/** Cumulative money put into investments, month by month: investment transfers plus PF contributions. */
function analyticsLifeMoneyPutIn(h) {
    const base = appState.ppf.bal0 + appState.epf.bal0;
    return h.map(
        (x) =>
            base +
            sumBy(
                appState.txns.filter(
                    (transaction) =>
                        transaction.cat === 'Investment' && monthKeyOf(transaction.date) <= x.k,
                ),
                (t) => t.amt,
            ) +
            sumBy(
                appState.sal.filter((payslip) => payslip.m <= x.k),
                (payslip) => payslip.pf + Math.round(payslip.basic * 0.0367),
            ),
    );
}

/** Investment value against the money put in, month by month. */
function analyticsLifeInvestments(h) {
    const chart = lineChart({
        labels: h.map((x) => monthLabel(x.k)),
        series: [
            { name: 'Investments', col: '#5F6BD8', vals: h.map((x) => x.inv), area: true },
            {
                name: 'Money put in',
                col: 'var(--sub)',
                dash: true,
                w: 1.5,
                vals: analyticsLifeMoneyPutIn(h),
            },
        ],
        h: 150,
    });
    return [
        `<div class="sh">Investment growth</div><div class="card">${chart}`,
        [
            `<div`,
            ` class="tiny sub">Mutual funds, gold, FDs, PPF, EPF, stocks and NPS at month end. NAVs and gold history are simulated.</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Line chart of monthly spending (within the category filter). */
function analyticsLifeSpendingTrend(d) {
    const { c, ks } = d;
    const chart = lineChart({
        labels: ks.map(monthLabel),
        series: [
            {
                name: 'Spending',
                col: '#E0673A',
                vals: ks.map((k) =>
                    analyticsState.cats.length
                        ? sumBy(
                              Object.entries(c.by[k].cats).filter(([x]) =>
                                  analyticsState.cats.includes(x),
                              ),
                              (e) => e[1],
                          )
                        : c.by[k].exp,
                ),
            },
        ],
        h: 140,
    });
    return `<div class="sh">Monthly spending trend</div><div class="card">${chart}</div>`;
}
