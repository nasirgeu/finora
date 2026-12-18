/**
 * Home sections: spending, income and top rows
 *
 * The month's spending card with its month switch, the income and saved tiles, and the
 * biggest-spend rows.
 */

/** Spent this month: month switch, the big number with its usual-month bar, and the Income / Saved tiles. */
function homeSpentSection() {
    const c = monthlyAggregates();
    const k = homeMonthKey();
    const b = c.by[k];
    const cur = k == CURRENT_MONTH_KEY;
    const nd = cur ? TODAY.getDate() : daysInMonth(k);
    const usual = usualOf(c);
    const pct = usual ? Math.min(100, (b.exp / usual) * 100) : 0;
    const cnt = appState.txns.filter(
        (transaction) => transaction.type === 'expense' && monthKeyOf(transaction.date) == k,
    ).length;
    // The parts are joined with a newline and two spaces, exactly as the old single template did.
    return [
        homeMonthSwitch(k, cur),
        homeSpentHead(b, cur),
        homeSpentBar(pct),
        homeSpentCaption(cur, nd, usual, cnt),
        homeIncomeSavedTiles(c, b, k),
    ].join('\n  ');
}

/** Opens the section with the previous / next month buttons around the month name. */
function homeMonthSwitch(k, cur) {
    return [
        [
            `<div class="span">`,
            `<div class="flex" style="justify-content:space-between;align-items:center;padding:0 4px 8px">`,
            `<div class="flex" style="gap:4px;align-items:center">`,
        ].join(''),
        [
            `<button class="nbtn" data-act="hmk" data-d="-1" aria-label="Previous month">${iconSvg('chevron-left')}</button>`,
        ].join(''),
        `<b style="font-size:16px">${monthLabelLong(k)}</b>`,
        [
            `<button class="nbtn" data-act="hmk" data-d="1" aria-label="Next month" ${cur ? 'disabled style="opacity:.3"' : ''}>`,
            iconSvg('chevron-right'),
            `</button>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Opens the Spent card with its label and the amount spent. */
function homeSpentHead(b, cur) {
    return [
        [
            `<div class="card tap" data-act="spDet" style="margin:0 0 10px;position:relative">`,
            `<span class="exp">${iconSvg('chevron-right')}</span>`,
        ].join(''),
        `<div class="tiny sub">Spent ${cur ? 'this month' : 'in the month'}</div>`,
        `<div class="num" style="font-size:30px;font-weight:700;margin:2px 0">${formatMoney(b.exp)}</div>`,
    ].join('');
}

/** The thin bar showing the month's spending against a usual month. */
function homeSpentBar(pct) {
    return [
        `<div`,
        ` style="height:6px;margin:8px 0 6px;background:var(--line);border-radius:3px;overflow:hidden">`,
        `<i style="display:block;height:100%;width:${pct}%;background:var(--acc)">`,
        `</i>`,
        `</div>`,
    ].join('');
}

/** Closes the Spent card: days in, the usual month and the transaction count. */
function homeSpentCaption(cur, nd, usual, cnt) {
    const days = cur ? nd + ' days in · ' : '';
    const compare = usual ? 'usual month ' + formatMoneyShort(usual) : 'no earlier months yet';
    const plural = cnt == 1 ? '' : 's';
    return [
        `<div class="flex tiny sub" style="justify-content:space-between">`,
        `<span>`,
        `${days}${compare}`,
        `</span>`,
        `<span>`,
        `${cnt} transaction${plural}`,
        `</span>`,
        `</div>`,
        `</div>`,
    ].join('');
}

/** The Income and Saved tiles side by side; closes the section. */
function homeIncomeSavedTiles(c, b, k) {
    return [
        `<div class="g2" style="gap:10px;margin-bottom:10px">`,
        `${homeIncomeTile(c, b, k)}${savedTile(b)}`,
        `</div>`,
        `</div>`,
    ].join('');
}

/** The Income tile: amount received, saving rate and the change from last month. */
function homeIncomeTile(c, b, k) {
    const rate = b.inc
        ? 'Saving rate ' + formatPercent((b.sav / b.inc) * 100, 0)
        : 'none received yet';
    return [
        [
            `<div class="card tap" data-act="incDet" style="margin:0;padding:12px 14px;position:relative">`,
            `<span class="exp">${iconSvg('chevron-right')}</span>`,
        ].join(''),
        `<div class="tiny sub">Income</div>`,
        `<div class="num" style="font-size:18px;font-weight:600;margin-top:2px">${formatMoney(b.inc)}</div>`,
        `<div class="tiny sub">${rate}</div>${homeIncomeChange(c, b, k)}</div>`,
    ].join('');
}

/** "▲ ₹x vs <last month>" under the Income tile, when both months have income. */
function homeIncomeChange(c, b, k) {
    const pb = c.by[addMonths(k, -1)];
    if (!pb || !pb.inc || !b.inc) return '';
    const d = b.inc - pb.inc;
    const lastMonth = escapeHtml(monthLabelLong(addMonths(k, -1)).split(' ')[0]);
    return [
        `<div class="tiny" style="margin-top:6px;color:var(--${d >= 0 ? 'pos' : 'neg'})">`,
        `${d >= 0 ? '▲' : '▼'} ${formatMoneyShort(Math.abs(d))} vs ${lastMonth}`,
        `</div>`,
    ].join('');
}

/** "Where it went": the month's three biggest categories with bars. */
function homeTopSection() {
    const c = monthlyAggregates();
    const k = homeMonthKey();
    const it = Object.entries(c.by[k].cats)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    const mx = it.length ? it[0][1] : 1;
    const rows = it.length
        ? it.map(([n, v]) => homeTopRow(n, v, mx)).join('')
        : '<div class="tiny sub">No spending recorded yet.</div>';
    return [
        `<div>`,
        `<div class="sh">`,
        `<span>Where it went</span>`,
        `<a data-act="spDet">All categories</a>`,
        `</div>`,
        `<div class="card">${rows}</div>`,
        `</div>`,
    ].join('');
}

/** One category line with its amount and a bar scaled to the biggest category. */
function homeTopRow(n, v, mx) {
    return [
        [
            `<div style="padding:5px 0;cursor:pointer" data-act="catGo" data-c="${escapeHtml(n)}">`,
            `<div class="flex" style="justify-content:space-between;font-size:14px">`,
            `<span>${escapeHtml(n)}</span>`,
            `<b class="num">${formatMoney(v)}</b>`,
            `</div>`,
        ].join(''),
        [
            `<div style="height:5px;border-radius:3px;background:var(--line);margin-top:4px;overflow:hidden">`,
            `<i style="display:block;height:100%;width:${Math.round((v / mx) * 100)}%;background:var(--acc)">`,
            `</i>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}
