/**
 * Home detail sheet: saved
 *
 * Opens from the saved tile: where the money went.
 */

actions.savDet = () => {
    const c = monthlyAggregates();
    const k = homeMonthKey();
    const b = c.by[k];
    const sv = appState.txns
        .filter(
            (transaction) =>
                transaction.type === 'transfer' &&
                monthKeyOf(transaction.date) == k &&
                isSavingTransfer(transaction),
        )
        .sort((a, b) => b.amt - a.amt);
    sheet({
        title: 'Saved · ' + monthLabelLong(k),
        ok: 'Done',
        nocancel: true,
        full: true,
        body: savedSheetBody(b, sv),
    });
};

/** Sheet body for Saved: income minus spending, where the saving went, and the transfers put aside. */
function savedSheetBody(b, sv) {
    // The parts are joined with a newline and a space, exactly as the old single template did.
    return [
        savedHeadCard(b),
        savedSumRows(b),
        savedNote(b),
        savedWhereList(b),
        sv.length
            ? `<div class="sh">Money put aside</div><div class="list">${sv.map((t) => transactionRow(t)).join('')}</div>`
            : '',
        [
            `<p class="hint"`,
            ` style="margin-top:10px">Saved = income − spending. Moving older savings between your own accounts or into a deposit is not new saving.</p>`,
        ].join(''),
    ].join('\n ');
}

/** Opens the Saved card with the saved amount. */
function savedHeadCard(b) {
    return [
        `<div class="card" style="margin:0 0 12px">`,
        `<div class="tiny sub">Saved</div>`,
        `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${formatMoney(b.sav)}</div>`,
    ].join('');
}

/** Income, minus spending, equals saved. */
function savedSumRows(b) {
    return [
        [
            `<div class="row small" style="margin-top:6px">`,
            `<span class="sub">Income</span>`,
            `<b class="num">${formatMoney(b.inc)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row small"><span class="sub">− Spending</span><b class="num">${formatMoney(b.exp)}</b></div>`,
        `<div class="row small"><b>= Saved</b><b class="num">${formatMoney(b.sav)}</b></div>`,
    ].join('');
}

/** A note when spending beat income; closes the Saved card. */
function savedNote(b) {
    const warning =
        b.exp > b.inc
            ? '<div class="tiny sub" style="margin-top:6px">Spending was higher than income, so nothing counts as saved this month.</div>'
            : '';
    return warning + '</div>';
}

/** Where the saving went: put aside, debt repaid and kept in the bank. */
function savedWhereList(b) {
    const rows = [
        savedWhereRow('#635BFF', 'Put aside', 'SIPs, gold, FDs and other investments', b.inv),
        savedWhereRow(
            '#0FA3B1',
            'Debt repaid',
            'Loan principal paid (interest is a cost, not saving)',
            b.debt,
        ),
        savedWhereRow('#9AA3B2', 'Kept in the bank', 'Everything else you did not spend', b.kept),
    ].join('');
    return `<div class="sh">Where it went</div><div class="list">${rows}</div>`;
}

/** One "where it went" line: colour dot, title, explanation and amount. */
function savedWhereRow(col, t, sub, v) {
    return [
        `<div class="li noic">`,
        `<span style="width:10px;height:10px;border-radius:5px;background:${col};flex:none;margin-right:2px">`,
        `</span>`,
        `<div class="mid">`,
        `<div class="t1">${t}</div>`,
        `<div class="t2">${sub}</div>`,
        `</div>`,
        `<b class="num">${formatMoney(v)}</b>`,
        `</div>`,
    ].join('');
}
