/**
 * Home detail sheet: spending
 *
 * Opens from the spending card: daily bars, categories and the biggest spends.
 */

actions.spDet = () => {
    const c = monthlyAggregates();
    const k = homeMonthKey();
    const b = c.by[k];
    const cur = k == CURRENT_MONTH_KEY;
    const nd = cur ? TODAY.getDate() : daysInMonth(k);
    const usual = usualOf(c);
    const diff = usual ? b.exp - usual : 0;
    const cats = Object.entries(b.cats).sort((a, b) => b[1] - a[1]);
    const tot = b.exp || 1;
    const top = appState.txns
        .filter(
            (transaction) => transaction.type === 'expense' && monthKeyOf(transaction.date) == k,
        )
        .sort((a, b) => b.amt - a.amt)
        .slice(0, 5);
    sheet({
        title: 'Spending · ' + monthLabelLong(k),
        ok: 'Done',
        nocancel: true,
        full: true,
        body: spendSheetBody({ b, k, cur, nd, usual, diff, cats, tot, top }),
    });
};

/** Sheet body for Spent: the total against a usual month, daily bars, categories and biggest expenses. */
function spendSheetBody(x) {
    // The daily bars follow a newline with no space and the other parts a newline and a space, exactly as the old single template did.
    return [
        spendHeadCard(x.b, x.cur, x.usual, x.diff) + '\n' + dayBars(x.b, x.k, x.cur),
        spendDailyRows(x.b, x.k, x.nd),
        spendCategoryCard(x.cats, x.tot),
        spendBiggestList(x.top),
        [
            `<button class="btn sec" style="margin-top:12px" data-act="goTab" data-t="txns" data-s="txns"`,
            ` data-p="{}">See all transactions</button>`,
            `<div style="height:6px">`,
            `</div>`,
        ].join(''),
    ].join('\n ');
}

/** Opens the Spent card: the amount and how it compares with a usual month (before the daily bars). */
function spendHeadCard(b, cur, usual, diff) {
    const compare = usual
        ? (diff > 0
              ? '<b class="neg">' + formatMoney(diff) + ' above</b>'
              : '<b class="pos">' + formatMoney(-diff) + ' below</b>') +
          ' your usual month (' +
          formatMoney(usual) +
          ')'
        : 'No earlier months to compare with yet.';
    // The two lines are joined with a newline and a space, exactly as the old single template did.
    return [
        [
            `<div class="card" style="margin:0 0 12px">`,
            `<div class="tiny sub">Spent ${cur ? 'so far' : 'in the month'}`,
            `</div>`,
            `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${formatMoney(b.exp)}</div>`,
        ].join(''),
        `<div class="small sub">${compare}</div>`,
    ].join('\n ');
}

/** Average per day and number of transactions; closes the Spent card. */
function spendDailyRows(b, k, nd) {
    const count = appState.txns.filter(
        (transaction) => transaction.type === 'expense' && monthKeyOf(transaction.date) == k,
    ).length;
    return [
        [
            `<div class="row small" style="margin-top:8px">`,
            `<span class="sub">Average per day</span>`,
            `<b class="num">${formatMoney(Math.round(b.exp / Math.max(1, nd)))}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row small"><span class="sub">Transactions</span><b>${count}</b></div></div>`,
    ].join('');
}

/** The "By category" card, empty when nothing was spent. */
function spendCategoryCard(cats, tot) {
    if (!cats.length) return '';
    const rows = cats.map(([n, v]) => spendCategoryRow(n, v, tot, cats[0][1])).join('');
    return `<div class="sh">By category</div><div class="card" style="margin:0 0 12px">${rows}</div>`;
}

/** One category: colour dot, name, amount, share of the month and a bar scaled to the biggest category. */
function spendCategoryRow(n, v, tot, biggest) {
    return [
        [
            `<div style="padding:7px 0;cursor:pointer" data-act="catGo" data-c="${escapeHtml(n)}">`,
            `<div class="flex" style="justify-content:space-between;font-size:14px">`,
        ].join(''),
        [
            `<span class="flex" style="gap:8px">`,
            `<b style="width:9px;height:9px;border-radius:5px;background:${categoryColour(n)}">`,
            `</b>`,
            escapeHtml(n),
            `</span>`,
        ].join(''),
        [
            `<span>`,
            `<b class="num">${formatMoney(v)}</b> <span class="tiny sub">`,
            `${Math.round((v / tot) * 100)}%</span>`,
            `</span>`,
            `</div>`,
        ].join(''),
        [
            `<div style="height:5px;border-radius:3px;background:var(--line);margin-top:5px;overflow:hidden">`,
            `<i style="display:block;height:100%;width:${Math.round((v / biggest) * 100)}%;background:${categoryColour(n)}">`,
            `</i>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** The five biggest expenses of the month, empty when there are none. */
function spendBiggestList(top) {
    if (!top.length) return '';
    return `<div class="sh">Biggest expenses</div><div class="list">${top.map((t) => transactionRow(t)).join('')}</div>`;
}
