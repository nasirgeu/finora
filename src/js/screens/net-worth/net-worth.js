/**
 * Net worth
 *
 * Assets, liabilities and history chart.
 */

let netWorthRange = '24';

/** Chip colours for the asset groups. */
const NET_WORTH_GROUP_COLORS = {
    'Bank accounts': '#3A7BD5',
    Cash: '#8E8E93',
    Investments: '#635BFF',
    Retirement: '#5F6BD8',
    'Other assets': '#8A7F6E',
};

/** The order the asset groups are listed in. */
const NET_WORTH_GROUP_ORDER = [
    'Bank accounts',
    'Cash',
    'Investments',
    'Retirement',
    'Other assets',
];

/** Colours for the segments of the liability breakdown bar, used in turn. */
const NET_WORTH_LIABILITY_COLORS = ['#c8352c', '#E0673A', '#D9A100', '#8C6A3B', '#A25BD0'];

screens.networth = () => {
    const N = netWorth();
    const h = netWorthHistory();
    const range = netWorthRange;
    const hs = range === 'all' ? h : h.slice(-+range);
    const gsum = {};
    N.parts.forEach((p) => (gsum[p.grp] = (gsum[p.grp] || 0) + p.val));
    // The cards are joined with a newline and a space, exactly as the old single template did.
    return {
        title: 'Net worth',
        right: `<button class="nbtn" data-act="addNW" aria-label="Add asset or debt">${iconSvg('plus')}</button>`,
        body: [
            netWorthSummaryCard(N, h, hs, range),
            netWorthAllocationCard(gsum),
            NET_WORTH_GROUP_ORDER.map((g) => netWorthAssetGroupSection(N, g)).join(''),
            netWorthLiabilitiesSection(N),
            netWorthLiabilityBreakdownCard(N),
            netWorthDoubleCountNote(),
        ].join('\n '),
    };
};

/** Where tapping a net-worth line goes: its detail screen, or the edit sheet for manual items. */
function netWorthPartLink(p) {
    switch (p.k) {
        case 'acct':
            return { go: 'account', p: { id: p.id } };
        case 'mf':
            return { go: 'mf' };
        case 'gold':
            return { go: 'gold' };
        case 'fd':
            return { go: 'fd' };
        case 'ppf':
            return { go: 'ppf' };
        case 'epf':
            return { go: 'epf' };
        case 'card':
            return { go: 'cards' };
        case 'loan':
            return { go: 'loan', p: { id: p.id } };
        case 'stock':
            return { go: 'stocks' };
        default:
            return { act: p.k === 'oa' ? 'editOA' : 'editOL', ds: `data-id="${p.id}"` };
    }
}

/** The top card: net worth, assets and liabilities, the history chart with its range switch, and a note. */
function netWorthSummaryCard(N, h, hs, range) {
    const chart = lineChart({
        labels: hs.map((x) => monthLabel(x.k)),
        series: [{ name: 'Net worth', col: 'var(--acc)', vals: hs.map((x) => x.v), area: true }],
        h: 150,
    });
    const ranges = [
        ['12', '1Y'],
        ['24', '2Y'],
        ['36', '3Y'],
        ['all', 'All'],
    ];
    return [
        netWorthHeadlineStats(N, h),
        `<div style="margin-top:12px">${segmentedControl('nwr', ranges, range)}${chart}</div>` +
            [
                `<div`,
                ` class="tiny sub">Month-end values reconstructed from your transactions, NAV history and loan schedules. Past gold values are estimated.</div>`,
                `</div>`,
            ].join(''),
    ].join('\n ');
}

/** Opens the top card: the net worth figure and the assets / liabilities / change figures under it. */
function netWorthHeadlineStats(N, h) {
    return [
        [
            `<div class="card">`,
            `<div class="tiny sub">Assets − liabilities</div>`,
            `<div class="big num">${formatMoney(N.net)}</div>`,
        ].join(''),
        `<div class="g2 small" style="margin-top:6px"><span>Assets <b class="num">${formatMoneyShort(N.A)}</b></span>`,
        `<span>Liabilities <b class="num ${N.L > 0 ? 'neg' : ''}">${formatMoneyShort(N.L)}</b></span>`,
        `${netWorthMonthChange(N, h)}${netWorthYearChange(N, h)}</div>`,
    ].join('');
}

/** "This month" change versus the previous month end (needs two months of history). */
function netWorthMonthChange(N, h) {
    if (h.length <= 1) return '';
    const d = N.net - h[h.length - 2].v;
    return `<span>This month <b class="${d >= 0 ? 'pos' : 'neg'}">${formatMoneyShort(d, { plus: true })}</b></span>`;
}

/** "12 months" change in rupees and percent versus a year ago (needs 13 months of history). */
function netWorthYearChange(N, h) {
    if (h.length <= 12) return '';
    const old = h[h.length - 13].v;
    const d = N.net - old;
    const pct = formatPercentSigned((d / Math.abs(old)) * 100);
    return `<span>12 months <b class="${d >= 0 ? 'pos' : 'neg'}">${formatMoneyShort(d, { plus: true })}</b> (${pct})</span>`;
}

/** Stacked bar of the asset groups. */
function netWorthAllocationCard(gsum) {
    const items = Object.entries(gsum).map(([g, v]) => ({
        label: g,
        val: v,
        col: NET_WORTH_GROUP_COLORS[g] || '#888',
    }));
    return [
        `<div class="card">`,
        `<div class="small" style="font-weight:600;margin-bottom:8px">Asset allocation</div>`,
        stackBar(items),
        `</div>`,
    ].join('');
}

/** One asset group: its heading with the total, and a row per holding. Empty when the group has none. */
function netWorthAssetGroupSection(N, g) {
    const parts = N.parts.filter((p) => p.grp == g);
    if (!parts.length) return '';
    const rows = parts
        .map((p) =>
            listItem({
                icon: dataChip(p.ic, NET_WORTH_GROUP_COLORS[g]),
                t1: escapeHtml(p.name),
                rt: `<span class="num">${formatMoney(p.val)}</span>`,
                ...netWorthPartLink(p),
            }),
        )
        .join('');
    return [
        `<div class="sh">`,
        `<span>${g}</span>`,
        `<span class="num">${formatMoneyShort(sumBy(parts, (p) => p.val))}</span>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

/** The Liabilities section: heading with the total and a row per card, loan or other debt. */
function netWorthLiabilitiesSection(N) {
    const rows = N.lp
        .map((p) =>
            listItem({
                icon: actionChip(p.ic, '#c8352c'),
                t1: escapeHtml(p.name),
                t2: p.grp,
                rt: `<span class="num neg">${formatMoney(p.val)}</span>`,
                ...netWorthPartLink(p),
            }),
        )
        .join('');
    const tone = N.L > 0 ? 'neg' : '';
    return [
        `<div class="sh">`,
        `<span>Liabilities</span>`,
        `<span class="num ${tone}">`,
        formatMoneyShort(N.L),
        `</span>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

/** Stacked bar of the liabilities, each in its own colour. */
function netWorthLiabilityBreakdownCard(N) {
    const items = N.lp.map((p, i) => ({
        label: p.name,
        val: p.val,
        col: NET_WORTH_LIABILITY_COLORS[i % 5],
    }));
    return [
        `<div class="card">`,
        `<div class="small" style="font-weight:600;margin-bottom:6px">Liability breakdown</div>`,
        stackBar(items),
        `</div>`,
    ].join('');
}

/** Explains why investments and the car are not counted twice. */
function netWorthDoubleCountNote() {
    return noteBox(
        'No double counting: money moved into a SIP, FD, PPF or gold leaves your bank balance and appears once under the investment. Your car is not counted as an asset; its loan is counted as a liability.',
        'badge-check',
    );
}

actions.nwr = (dataset) => {
    netWorthRange = dataset.v;
    rerender();
};

actions.addNW = () =>
    sheet({
        title: 'Add to net worth',
        body: netWorthAddMenu(),
    });

/** The "Add to net worth" menu: bank account, other asset, other debt or a loan. */
function netWorthAddMenu() {
    return [
        [
            `<div class="list">`,
            listItem({
                icon: actionChip('landmark', '#3A7BD5'),
                t1: 'Bank account or wallet',
                act: 'addAcct',
                chev: 1,
            }),
        ].join(''),
        `${listItem({ icon: actionChip('box', '#8A7F6E'), t1: 'Other asset (NPS, bonds, property…)', act: 'addOther', chev: 1 })}`,
        `${listItem({ icon: actionChip('file-minus', '#c8352c'), t1: 'Other debt', act: 'addOL', chev: 1 })}`,
        [
            listItem({
                icon: actionChip('landmark', '#8C6A3B'),
                t1: 'Loan with EMI schedule',
                act: 'addLoan',
                chev: 1,
            }),
            `</div>`,
        ].join(''),
    ].join('');
}

actions.addOL = () => {
    closeSheet();
    otherForm('liab');
};

actions.editOA = (dataset) => otherForm('asset', findById(appState.otherAssets, dataset.id));

actions.editOL = (dataset) => otherForm('liab', findById(appState.otherLiabs, dataset.id));
