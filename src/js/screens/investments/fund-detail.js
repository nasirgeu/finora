/**
 * Fund detail
 *
 * One fund: value, statistics, editable lots, SIP and purchase history.
 */

/** Fund name and the AMC / plan / category line at the top of the fund page. */
function fundTitleBlock(f) {
    return [
        [
            `<div style="padding:6px 2px 12px">`,
            `<div style="font-weight:700;font-size:20px;letter-spacing:-.01em">${escapeHtml(f.name)}</div>`,
        ].join(''),
        `<div class="sub small">${escapeHtml(f.amc)} · ${f.plan} · ${f.cat}</div></div>`,
    ].join('');
}

/** Line chart of the fund's value against the amount invested, month by month. */
function fundValueChart(f, id) {
    const ks = monthlyAggregates().keys.filter(
        (k) => k >= monthKeyOf(f.lots[0]?.date || CURRENT_MONTH_KEY),
    );
    const valS = ks.map((k) => {
        const h = fundHoldings(id, k == CURRENT_MONTH_KEY ? undefined : dateInMonth(k, 28));
        return Math.round(h.val);
    });
    const invS = ks.map((k) =>
        sumBy(
            f.lots.filter((l) => monthKeyOf(l.date) <= k),
            (l) => l.amt,
        ),
    );
    return lineChart({
        labels: ks.map(monthLabel),
        series: [
            { name: 'Value', col: f.col, vals: valS, area: true },
            { name: 'Invested', col: 'var(--sub)', vals: invS, dash: true, w: 1.5 },
        ],
        h: 140,
    });
}

/** Card with the fund's value, gain, XIRR and the chart. */
function fundValueCard(f, id) {
    return [
        `<div class="card"><div class="tiny sub">Current value</div><div class="big num">${formatMoney(f.val)}</div>`,
        [
            `<div class="small ${f.gain >= 0 ? 'pos' : 'neg'}">`,
            `${formatMoneyShort(f.gain, { plus: true })} (${formatPercentSigned(f.ret)}) · XIRR ${formatPercent(f.xirr)}`,
            `</div>`,
        ].join(''),
        `<div style="margin-top:10px">${fundValueChart(f, id)}</div></div>`,
    ].join('');
}

/** Four stat tiles: units, invested, average NAV and current NAV. */
function fundStatTiles(f) {
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Units</div>`,
            `<div class="v">${f.units.toFixed(3)}</div>`,
            `</div>`,
        ].join(''),
        `<div class="stat"><div class="l">Invested</div><div class="v">${formatMoney(f.inv)}</div></div>`,
        `<div class="stat"><div class="l">Average NAV</div><div class="v">₹${f.avg.toFixed(2)}</div></div>`,
        [
            `<div class="stat">`,
            `<div class="l">Current NAV</div>`,
            `<div class="v">₹${f.nav.toFixed(2)}`,
            `</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** "Edit fund or update NAV" row, shown for funds the owner added by hand. */
function fundEditRow(f) {
    if (!f.custom) return '';
    const row = listItem({
        icon: actionChip('pencil'),
        t1: 'Edit fund or update NAV',
        t2: 'NAV is entered by hand',
        act: 'editFund',
        ds: `data-id="${f.id}"`,
        chev: 1,
    });
    return `<div class="list">${row}</div>`;
}

/** The fund's SIP (amount, date, next debit, account), if it has one. */
function fundSipBlock(sip) {
    if (!sip) return '';
    const row = listItem({
        icon: actionChip('calendar-clock'),
        t1: formatMoney(sip.amt) + ' ' + sip.freq.toLowerCase(),
        t2:
            'On the ' +
            sip.day +
            ordinalSuffix(sip.day) +
            ' · next ' +
            dateLabel(nextDate(sip.day)) +
            ' · from ' +
            accountName(sip.acct),
        act: 'editSip',
        ds: `data-id="${sip.id}"`,
        chev: 1,
    });
    return `<div class="sh">SIP</div><div class="list">${row}</div>`;
}

/** One purchase row of the table: date, amount, NAV and units. */
function fundLotRow(l) {
    return [
        `<tr>`,
        `<td>`,
        `${dateLabelShort(l.date)} ${l.date.slice(2, 4)}`,
        `</td>`,
        `<td>${formatMoney(l.amt)}</td>`,
        `<td>${l.nav.toFixed(2)}</td>`,
        `<td>${l.units.toFixed(3)}</td>`,
        `</tr>`,
    ].join('');
}

/** The "Purchases" table: the latest 24 purchases, newest first. */
function fundPurchasesCard(f) {
    const rows = f.lots.slice().reverse().slice(0, 24).map(fundLotRow).join('');
    const more =
        f.lots.length > 24
            ? `<div class="tiny sub" style="padding:6px 0">Showing latest 24 of ${f.lots.length}</div>`
            : '';
    return [
        [
            `<div class="sh">`,
            `<span>Purchases</span>`,
            `<span>${f.lots.length}</span>`,
            `</div>`,
            `<div class="card" style="padding:8px 12px">`,
        ].join(''),
        `<table class="tb"><thead><tr><th>Date</th><th>Amount</th><th>NAV</th><th>Units</th></tr></thead>`,
        `<tbody>${rows}</tbody></table>${more}</div>`,
    ].join('');
}

screens.fund = (params) => {
    const f = { ...findById(FUND_DEFINITIONS, params.id), ...fundHoldings(params.id) };
    if (!f.lots.length)
        return {
            title: f.name,
            body: emptyView(
                'chart-line',
                'No units held',
                'Add a SIP or record a purchase to start tracking this fund.',
            ),
        };
    const sip = appState.sips.find((sip) => sip.fund == params.id);
    return {
        title: f.name,
        large: false,
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            fundTitleBlock(f),
            fundValueCard(f, params.id),
            fundStatTiles(f),
            fundEditRow(f),
            fundSipBlock(sip),
            fundPurchasesCard(f),
        ].join('\n '),
    };
};
