/**
 * Investments overview
 *
 * Asset classes, allocation summary and the add-investment menu.
 */

const invFilter = (a) =>
    a.filter((x) => !(x.k === 'ppf' || x.k === 'epf') || x.val > 0 || x.inv > 0);

/** Asset-class entry for mutual funds. */
function invMfClass(m) {
    return {
        k: 'mf',
        name: 'Mutual funds',
        sub: m.fs.length + ' funds · Groww',
        ic: 'chart-line',
        col: '#635BFF',
        inv: m.inv,
        val: m.val,
        kind: isDemo() ? 'Market value (simulated NAV)' : 'Market value (NAV you entered)',
        go: 'mf',
    };
}

/** Asset-class entry for gold. */
function invGoldClass(g) {
    return {
        k: 'gold',
        name: 'Gold',
        sub: g.g.toFixed(1) + ' g',
        ic: 'gem',
        col: '#C2872B',
        inv: g.inv,
        val: g.val,
        kind: 'Estimated value',
        go: 'gold',
    };
}

/** Asset-class entry for fixed deposits. */
function invFdClass(f) {
    return {
        k: 'fd',
        name: 'Fixed deposits',
        sub: appState.fds.length + ' deposits',
        ic: 'piggy-bank',
        col: '#3E9B5B',
        inv: f.inv,
        val: f.val,
        kind: 'Calculated value',
        go: 'fd',
    };
}

/** Asset-class entry for PPF: opening balance plus deposits is what was put in. */
function invPpfClass(balance) {
    const invested =
        appState.ppf.bal0 +
        sumBy(
            appState.txns.filter((transaction) => transaction.to === 'ppf'),
            (t) => t.amt,
        );
    return {
        k: 'ppf',
        name: 'PPF',
        sub: 'Matures ' + monthLabel(monthKeyOf(appState.ppf.maturity)),
        ic: 'shield-check',
        col: '#0FA3B1',
        inv: invested,
        val: balance,
        kind: appState.ppf.manual ? 'Manually entered' : 'Calculated value',
        go: 'ppf',
    };
}

/** Asset-class entry for EPF: opening balance plus the contributions from the payslips. */
function invEpfClass(balance) {
    const invested = appState.epf.bal0 + sumBy(calculateEpf().hist, (h) => h.emp + h.er);
    return {
        k: 'epf',
        name: 'EPF',
        sub: 'From payslips',
        ic: 'building-2',
        col: '#D14D86',
        inv: invested,
        val: balance,
        kind: appState.epf.manual ? 'Manually entered' : 'Calculated value',
        go: 'epf',
    };
}

/** Asset-class entry for stocks and ETFs, valued at the prices the owner entered. */
function invStocksClass() {
    const st = appState.stocks.map((holding) => ({
        inv: holding.qty * holding.avg,
        val: holding.qty * holding.price,
    }));
    return {
        k: 'stocks',
        name: 'Stocks and ETFs',
        sub: appState.stocks.length ? appState.stocks.length + ' holdings' : 'None yet',
        ic: 'trending-up',
        col: '#3A7BD5',
        inv: sumBy(st, (x) => x.inv),
        val: sumBy(st, (x) => x.val),
        kind: isDemo() ? 'Simulated prices' : 'Prices you entered',
        go: 'stocks',
    };
}

/** Asset-class entry for one manual asset (NPS, property ...); tapping it edits the asset. */
function invOtherClass(o) {
    const isNps = o.type === 'NPS';
    const growth = o.cost && o.date ? ' · CAGR ' + formatPercent(cagr(o.cost, o.val, o.date)) : '';
    return {
        k: 'oa' + o.id,
        name: o.name,
        sub: (o.type || 'Other') + growth,
        ic: isNps ? 'landmark' : 'box',
        col: isNps ? '#8C6A3B' : '#8E8E93',
        inv: o.cost || o.val,
        val: o.val,
        kind: 'Manually entered',
        act: 'editOA',
        ds: `data-id="${o.id}"`,
    };
}

/** Every asset class the owner holds, with what was invested and what it is worth now. */
function invClasses() {
    const m = mutualFundSummary();
    const g = goldSummary();
    const f = fdSummary();
    const pb = ppfBalance();
    const eb = epfBalance();
    return invFilter([
        invMfClass(m),
        invGoldClass(g),
        invFdClass(f),
        invPpfClass(pb),
        invEpfClass(eb),
        invStocksClass(),
        ...appState.otherAssets.filter((otherAsset) => otherAsset.inv).map(invOtherClass),
    ]);
}

const cagr = (cost, val, date) => {
    const y = daysBetween(date, TODAY_KEY) / 365;
    return y > 0.2 && cost > 0 ? ((val / cost) ** (1 / y) - 1) * 100 : ((val - cost) / cost) * 100;
};

/** The "+" button in the header of the Investments screens. */
function invAddButton() {
    return `<button class="nbtn" data-act="addInv" aria-label="Add investment">${iconSvg('plus')}</button>`;
}

// What the first-run Investments screen offers: icon, title, subtitle and the row's action.
const INV_START_ROWS = [
    ['chart-line', 'Mutual fund', 'Add a fund and its monthly SIP', { act: 'addSip' }],
    [
        'trending-up',
        'Stock or ETF',
        'Quantity, average price and current price',
        { act: 'addStock' },
    ],
    ['gem', 'Gold', 'Coins, bars or jewellery', { act: 'addGold' }],
    ['piggy-bank', 'Fixed deposit', 'Principal, rate and maturity', { act: 'addFd' }],
    ['shield-check', 'PPF', 'Balance and yearly deposits', { go: 'ppf' }],
    ['building-2', 'EPF', 'From your payslips or the passbook', { go: 'epf' }],
    ['box', 'Other (NPS, bonds, property)', 'Anything else you own', { act: 'addOther' }],
];

/** One tappable row of the first-run list. */
function invStartRow([icon, title, sub, opts]) {
    return listItem({ icon: actionChip(icon), t1: title, t2: sub, chev: 1, ...opts });
}

/** Body of the first-run screen: empty state, the list of things to add and a note about prices. */
function invFirstBody() {
    return [
        emptyView(
            'chart-pie',
            'No investments yet',
            'Add what you own. Finora tracks its value and returns using the numbers you enter.',
        ),
        `<div class="list">${INV_START_ROWS.map(invStartRow).join('')}</div>`,
        [
            `<p`,
            ` class="hint">Finora has no live prices. You enter NAVs, share prices and the gold rate, and each value shows the date it was last updated.</p>`,
        ].join(''),
    ].join('');
}

/** The Investments screen before anything has been added. */
function invFirst() {
    return {
        title: 'Investments',
        right: invAddButton(),
        body: invFirstBody(),
    };
}

/** Top of the summary card: current value, amount invested and the gain. */
function invSummaryHead(val, inv, gain) {
    return [
        `<div class="card"><div class="tiny sub">Current value</div><div class="big num">${formatMoney(val)}</div>`,
        [
            `<div class="flex small" style="gap:14px;margin-top:4px">`,
            `<span class="sub">Invested ${formatMoneyShort(inv)}`,
            `</span>`,
        ].join(''),
        [
            `<span class="${gain >= 0 ? 'pos' : 'neg'}">`,
            `${formatMoneyShort(gain, { plus: true })} (${formatPercentSigned(inv ? (gain / inv) * 100 : 0)})</span>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** One legend row beside the donut: colour dot, asset class and its share of the total. */
function invLegendRow(i, val) {
    return [
        [
            `<div class="flex small" style="justify-content:space-between;padding:3px 0">`,
            `<span class="flex" style="gap:6px">`,
        ].join(''),
        `<b style="width:9px;height:9px;border-radius:3px;background:${i.col}"></b>${escapeHtml(i.label)}</span>`,
        `<span class="num sub">${Math.round((i.val / val) * 100)}%</span></div>`,
    ].join('');
}

/** Donut of the asset classes with its legend; closes the summary card. */
function invDonutRow(items, val) {
    const donut = donutChart({
        items,
        size: 140,
        c1: formatMoneyShort(val),
        c2: 'total',
        act: 'invSel',
    });
    return [
        `<div class="flex" style="gap:16px;margin-top:14px">${donut}`,
        `<div class="grow">${items.map((i) => invLegendRow(i, val)).join('')}</div></div></div>`,
    ].join('');
}

/** One asset-class row: name, how its value is known, value and return. */
function invClassRow(c) {
    const ret = c.inv
        ? `<span class="${c.val >= c.inv ? 'pos' : 'neg'}">${formatPercentSigned(((c.val - c.inv) / c.inv) * 100)}</span>`
        : '';
    return listItem({
        icon: dataChip(c.ic, c.col),
        t1: c.name,
        t2: c.sub + ' · ' + c.kind,
        rt: `<span class="num">${formatMoneyShort(c.val)}</span>`,
        rt2: ret,
        go: c.go,
        act: c.act,
        ds: c.ds,
    });
}

/** The "Asset classes" heading and list. */
function invClassList(cl) {
    return [
        `<div class="sh">`,
        `<span>Asset classes</span>`,
        `<span>Value · return</span>`,
        `</div>`,
        `<div class="list">${cl.map(invClassRow).join('')}</div>`,
    ].join('');
}

/** Three stat tiles: mutual fund XIRR, absolute return and the monthly SIP total. */
function invPerformance(m) {
    const sips = sumBy(
        appState.sips.filter((sip) => sip.on),
        (s) => s.amt,
    );
    return [
        `<div class="sh">Mutual fund performance</div><div class="g3">`,
        `<div class="stat"><div class="l">XIRR</div><div class="v pos">${formatPercent(m.xirr)}</div></div>`,
        `<div class="stat"><div class="l">Absolute</div><div class="v">${formatPercentSigned(m.ret)}</div></div>`,
        `<div class="stat"><div class="l">Monthly SIP</div><div class="v">${formatMoneyShort(sips)}</div></div></div>`,
    ].join('');
}

/** Bar chart of the money moved into investments in each of the last 24 months. */
function invHistoryCard() {
    const c = monthlyAggregates();
    const ks = c.keys.slice(-24);
    const vals = ks.map((k) =>
        sumBy(
            appState.txns.filter(
                (transaction) =>
                    transaction.cat === 'Investment' && monthKeyOf(transaction.date) == k,
            ),
            (t) => t.amt,
        ),
    );
    const chart = barChart({
        labels: ks.map((k) => MONTH_SHORT_NAMES[+k.slice(5) - 1][0]),
        series: [{ name: 'Invested', col: '#635BFF', vals }],
        h: 120,
        maxLabels: 12,
    });
    return [
        `<div class="sh">Investment history</div><div class="card">${chart}`,
        [
            `<div`,
            ` class="tiny sub">Money moved into investments each month (SIPs, lump sums, PPF, FDs, gold).</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Note explaining how each value is known (market, estimated, calculated). */
function invValuesNote() {
    return noteBox(
        isDemo()
            ? 'Values are labelled by how they are known: <b>market</b> (NAV-based, simulated here), <b>estimated</b> (gold at your own rate) or <b>calculated/manual</b> (FD, PPF, EPF). No live market data is used in this demo.'
            : 'Values are labelled by how they are known: <b>market</b> (the NAV or price you entered), <b>estimated</b> (gold at your own rate) or <b>calculated/manual</b> (FD, PPF, EPF). Finora never fetches live prices.',
        'badge-info',
    );
}

/** Buttons to the capital gains and diversification screens. */
function invLinkButtons() {
    return [
        [
            `<div class="g2">`,
            `<button class="btn sec" ${navAttrs('capgains')}>`,
            `${iconSvg('receipt-indian-rupee')}Capital gains</button>`,
        ].join(''),
        `<button class="btn sec" ${navAttrs('allocation')}>${iconSvg('chart-pie')}Diversification</button></div>`,
    ].join('');
}

/** Body of the Investments overview, once there is something to show. */
function invOverviewBody() {
    const cl = invClasses().filter((c) => c.val > 0 || c.k === 'stocks');
    const inv = sumBy(cl, (c) => c.inv);
    const val = sumBy(cl, (c) => c.val);
    const g = val - inv;
    const m = mutualFundSummary();
    const items = cl
        .filter((c) => c.val > 0)
        .map((c) => ({ label: c.name, val: c.val, col: c.col }));
    // The sections are joined with a newline and a space, exactly as the old single template did.
    return [
        invSummaryHead(val, inv, g),
        invDonutRow(items, val),
        invClassList(cl),
        invPerformance(m),
        invHistoryCard(),
        invValuesNote(),
        invLinkButtons(),
    ].join('\n ');
}

screens.inv = () => {
    if (
        !invClasses().some((c) => c.val > 0 || c.inv > 0) &&
        !appState.sips.length &&
        !appState.stocks.length
    )
        return invFirst();
    return {
        title: 'Investments',
        right: invAddButton(),
        body: invOverviewBody(),
    };
};

actions.invSel = (dataset) => {
    const c = invClasses().find((x) => x.name == dataset.v);
    if (c) navigate(c.go);
};

// What the "Add investment" sheet offers: title, icon and action.
const INV_ADD_OPTIONS = [
    ['Mutual fund SIP', 'chart-line', 'addSip'],
    ['Gold', 'gem', 'addGold'],
    ['Fixed deposit', 'piggy-bank', 'addFd'],
    ['Stock or ETF', 'trending-up', 'addStock'],
    ['Other asset (NPS, bonds, property…)', 'box', 'addOther'],
];

/** Sheet body for "Add investment": one tappable row per kind of investment. */
function invAddBody() {
    const rows = INV_ADD_OPTIONS.map(([t, i, a]) =>
        listItem({ icon: actionChip(i), t1: t, act: a, chev: 1 }),
    );
    return `<div class="list">${rows.join('')}</div>`;
}

actions.addInv = () =>
    sheet({
        title: 'Add investment',
        body: invAddBody(),
    });
