/**
 * Home sections: at a glance and trends
 *
 * Emergency fund and key tiles, income against expenses, and the savings trend charts.
 */

/** "At a glance": emergency fund cover, investments and the health score. */
function homeGlanceSection(ctx) {
    const hs2 = healthReport();
    const liq = sumBy(appState.accounts, (a) => accountBalance(a.id)) + fdSummary().val;
    const ef = appState.goals.find((goal) => /emergency/i.test(goal.name));
    const efT = ef ? ef.target : hs2.avgExp * 6;
    const efP = efT ? (liq / efT) * 100 : 0;
    const m = mutualFundSummary();
    // The parts are joined with a newline and two spaces, exactly as the old single template did.
    return [homeEmergencyFundCard(liq, efT, efP, hs2), homeGlanceTiles(ctx.h, m, hs2)].join('\n  ');
}

/** The emergency fund card: liquid money against the target, and the months of expenses it covers. */
function homeEmergencyFundCard(liq, efT, efP, hs2) {
    const months = hs2.avgExp
        ? (liq / hs2.avgExp).toFixed(1) + ' months of expenses covered'
        : 'Add expenses to measure coverage';
    return [
        `<div><div class="sh"><span>At a glance</span></div><div class="card tap" ${navAttrs('goals')}>`,
        [
            `<div class="flex small" style="justify-content:space-between">`,
            `<b>Emergency fund</b>`,
            `<span class="sub">`,
            `${formatMoneyShort(liq)} of ${formatMoneyShort(efT)}`,
            `</span>`,
            `</div>`,
        ].join(''),
        `<div style="margin:7px 0 3px">${progressBar(efP, efP >= 100 ? 'var(--pos)' : '#3A7BD5')}</div>`,
        `<div class="tiny sub">${months}</div></div>`,
    ].join('');
}

/** The Investments and Health score tiles; closes the section. */
function homeGlanceTiles(h, m, hs2) {
    const invested = h.length ? h[h.length - 1].inv : 0;
    const tone = hs2.score >= 70 ? 'pos' : hs2.score >= 50 ? 'warn' : 'neg';
    return [
        [
            `<div class="g2">`,
            `<div class="stat tap" ${navAttrs('inv')} style="cursor:pointer">`,
            `<div class="l">Investments</div>`,
            `<div class="v">${formatMoneyShort(invested)}</div>`,
        ].join(''),
        `<div class="tiny ${m.gain >= 0 ? 'pos' : 'neg'}">MF ${formatPercentSigned(m.ret)} · XIRR ${formatPercent(m.xirr)}</div></div>`,
        [
            `<div class="stat" ${navAttrs('health')} style="cursor:pointer">`,
            `<div class="l">Health score</div>`,
            `<div class="v ${tone}">`,
            `${hs2.score}/100</div>`,
        ].join(''),
        [
            `<div class="tiny sub">`,
            hs2.score >= 70 ? 'Good shape' : 'Room to improve',
            `</div>`,
            `</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Income vs expenses bars for the last 6, 12, 24 months or all months. */
function homeIncomeVsExpensesSection() {
    const c = monthlyAggregates();
    const n = homeTrendMonths === 'all' ? c.keys.length : +homeTrendMonths;
    const ks = c.keys.slice(-n);
    const chart = barChart({
        labels: ks.map((k) =>
            n > 14
                ? MONTH_SHORT_NAMES[+k.slice(5) - 1][0] +
                  (k.slice(5) == '01' ? "'" + k.slice(2, 4) : '')
                : MONTH_SHORT_NAMES[+k.slice(5) - 1],
        ),
        series: [
            { name: 'Income', col: 'var(--pos)', vals: ks.map((k) => c.by[k].inc) },
            { name: 'Expenses', col: 'var(--acc)', vals: ks.map((k) => c.by[k].exp) },
        ],
        h: 150,
        maxLabels: n > 24 ? 8 : 12,
    });
    return [
        `<div>`,
        `<div class="sh">`,
        `<span>Income vs expenses</span>`,
        `<a ${navAttrs('an')}>Analytics</a>`,
        `</div>`,
        `<div class="card">`,
        `${segmentedControl('ive', HOME_IVE_RANGES, homeTrendMonths)}${chart}`,
        `</div>`,
        `</div>`,
    ].join('');
}

/** Line chart of the last 12 months of savings with the monthly average. */
function homeSavingsTrendSection() {
    const c = monthlyAggregates();
    const ks = c.keys.slice(-12);
    const chart = lineChart({
        labels: ks.map(monthLabel),
        series: [
            {
                name: 'Saved',
                col: 'var(--pos)',
                vals: ks.map((k) => Math.max(0, c.by[k].sav)),
                area: true,
            },
        ],
        h: 130,
        zero: true,
    });
    const average = formatMoney(sumBy(ks, (k) => c.by[k].sav) / (ks.length || 1));
    return [
        `<div>`,
        `<div class="sh">`,
        `<span>Monthly savings · 12 months</span>`,
        `</div>`,
        `<div class="card">`,
        `${chart}`,
        `<div class="tiny sub">Average ${average} a month</div>`,
        `</div>`,
        `</div>`,
    ].join('');
}
