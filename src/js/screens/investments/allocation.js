/**
 * Diversification
 *
 * Allocation across asset classes.
 */

/** One legend row beside the donut: colour dot, asset type and its share of the total. */
function allocationLegendRow(i, t) {
    return [
        [
            `<div class="flex" style="justify-content:space-between;padding:3px 0">`,
            `<span class="flex" style="gap:6px">`,
        ].join(''),
        `<b style="width:9px;height:9px;border-radius:3px;background:${i.col}"></b>${escapeHtml(i.label)}</span>`,
        `<b>${Math.round((i.val / t) * 100)}%</b></div>`,
    ].join('');
}

/** Donut of the asset types with its legend. */
function allocationDonutCard(items, t) {
    const donut = donutChart({ items, size: 150, c1: items.length + '', c2: 'asset types' });
    return [
        `<div class="card flex" style="gap:14px">${donut}`,
        `<div class="grow small">${items.map((i) => allocationLegendRow(i, t)).join('')}</div></div>`,
    ].join('');
}

/** Bars splitting the assets by risk: equity, fixed income, gold and cash. */
function allocationRiskCard(eq, debt, gold, cash, t) {
    const bars = horizontalBars(
        [
            { label: 'Equity (mutual funds)', val: eq, col: '#635BFF' },
            { label: 'Fixed income (FD, PPF, EPF)', val: debt, col: '#0FA3B1' },
            { label: 'Gold', val: gold, col: '#C2872B' },
            { label: 'Cash and bank', val: cash, col: '#8E8E93' },
        ],
        { fmt: (i) => Math.round((i.val / t) * 100) + '%' },
    );
    return `<div class="sh">By risk</div><div class="card">${bars}</div>`;
}

/** Describes the largest holding and warns when it is more than 40% of the assets. */
function allocationNote(top, t) {
    const share = Math.round((top.val / t) * 100);
    const verdict =
        top.val / t > 0.4
            ? 'That is a high concentration — consider whether it matches your goals.'
            : 'No single asset dominates.';
    return noteBox(
        `Your largest holding is ${escapeHtml(top.label)} at ${share}% of assets. ${verdict} This is a description of your mix, not a recommendation.`,
        'chart-pie',
    );
}

screens.allocation = () => {
    const N = netWorth();
    const inv = N.parts.filter((p) => p.val > 0);
    const t = sumBy(inv, (p) => p.val);
    const grp = {};
    inv.forEach(
        (p) =>
            (grp[p.k === 'acct' ? 'Cash and bank' : p.name] =
                (grp[p.k === 'acct' ? 'Cash and bank' : p.name] || 0) + p.val),
    );
    const items = Object.entries(grp)
        .sort((a, b) => b[1] - a[1])
        .map(([l, v], i) => ({ label: l, val: v, col: CHART_PALETTE[i] }));
    const top = items[0];
    if (!top)
        return {
            title: 'Diversification',
            body: emptyView(
                'chart-pie',
                'Nothing to analyse yet',
                'Add accounts or investments first.',
            ),
        };
    const m = mutualFundSummary();
    const eq = m.val;
    const debt = fdSummary().val + ppfBalance() + epfBalance();
    const gold = goldSummary().val;
    const cash = grp['Cash and bank'] || 0;
    return {
        title: 'Diversification',
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            allocationDonutCard(items, t),
            allocationRiskCard(eq, debt, gold, cash, t),
            allocationNote(top, t),
        ].join('\n '),
    };
};
