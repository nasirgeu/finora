/**
 * Home detail sheet: income
 *
 * Opens from the income tile: what came in, what was spent and saved.
 */

actions.incDet = () => {
    const c = monthlyAggregates();
    const k = homeMonthKey();
    const b = c.by[k];
    const pk = addMonths(k, -1);
    const pb = c.by[pk];
    const cur = k == CURRENT_MONTH_KEY;
    const inc = appState.txns
        .filter((transaction) => transaction.type === 'income' && monthKeyOf(transaction.date) == k)
        .sort((a, b) => b.amt - a.amt);
    sheet({
        title: 'Income · ' + monthLabelLong(k),
        ok: 'Done',
        nocancel: true,
        full: true,
        body: incomeSheetBody({ b, pb, pk, cur, inc }),
    });
};

/** Sheet body for Income: the total, the change from last month, what was spent and saved, and the income entries. */
function incomeSheetBody(x) {
    // The parts are joined with a newline and a space, exactly as the old single template did.
    return [
        incomeHeadCard(x.b, x.cur),
        incomeChangeNote(x.b, x.pb, x.pk),
        incomeSpentSavedRows(x.b),
        incomeReceivedList(x.inc),
        [
            `<button class="btn sec" style="margin-top:12px" data-act="addSal">`,
            `${iconSvg('briefcase')} Add salary</button>`,
            `<div style="height:6px">`,
            `</div>`,
        ].join(''),
    ].join('\n ');
}

/** Opens the Income card with the amount received. */
function incomeHeadCard(b, cur) {
    return [
        `<div class="card" style="margin:0 0 12px">`,
        `<div class="tiny sub">Received ${cur ? 'so far' : 'in the month'}`,
        `</div>`,
        `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${formatMoney(b.inc)}</div>`,
    ].join('');
}

/** "₹x more / less than <last month>", when last month had income. */
function incomeChangeNote(b, pb, pk) {
    if (!(pb && pb.inc)) return '';
    const change =
        b.inc >= pb.inc
            ? '<b class="pos">' + formatMoney(b.inc - pb.inc) + ' more</b>'
            : '<b class="neg">' + formatMoney(pb.inc - b.inc) + ' less</b>';
    return `<div class="small sub">${change} than ${monthLabelLong(pk)} (${formatMoney(pb.inc)})</div>`;
}

/** How much of the income was spent and saved; closes the Income card. */
function incomeSpentSavedRows(b) {
    const rows = b.inc
        ? [
              [
                  `<div class="row small" style="margin-top:8px">`,
                  `<span class="sub">Spent from it</span>`,
                  `<b class="num">`,
                  `${formatMoney(b.exp)} · ${Math.round((b.exp / b.inc) * 100)}%</b>`,
                  `</div>`,
              ].join(''),
              [
                  `<div class="row small">`,
                  `<span class="sub">Saved</span>`,
                  `<b class="num">`,
                  `${formatMoney(b.sav)} · ${Math.round((b.sav / b.inc) * 100)}%</b>`,
                  `</div>`,
              ].join(''),
          ].join('')
        : '';
    return rows + '</div>';
}

/** The income entries of the month, or an empty state. */
function incomeReceivedList(inc) {
    if (!inc.length) {
        return emptyView(
            'briefcase',
            'No income recorded',
            'Add your salary or other income from Update.',
        );
    }
    return `<div class="sh">Money received</div><div class="list">${inc.map((t) => transactionRow(t)).join('')}</div>`;
}

/** True for a transfer that counts as money put aside (false if the check itself fails). */
function isSavingTransfer(t) {
    try {
        return isSavingTransaction(t);
    } catch (error) {
        return false;
    }
}
