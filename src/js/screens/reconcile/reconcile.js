/**
 * Reconciliation
 *
 * Match statement rows to existing transactions (demo only).
 */

let reconcileState = {};

/** True when a statement row and a saved entry are the same: same fingerprint, or same amount, date and merchant. */
function reconcileSame(s, transaction) {
    return (
        transaction.fp == s.fp ||
        (transaction.amt == s.amt &&
            transaction.date == s.date &&
            normaliseMerchant(transaction.mer) == normaliseMerchant(s.mer))
    );
}

/**
 * Builds the sample statement for a month (the app's own entries with one left out and one
 * extra charge added) and compares it with the app: matched rows, rows missing on either
 * side, duplicates, and both closing balances.
 */
function reconcileCompare(acct, k) {
    const app = appState.txns.filter(
        (transaction) =>
            (transaction.acct == acct || transaction.to == acct) &&
            monthKeyOf(transaction.date) == k,
    );
    const eff = (t) => (t.to == acct ? t.amt : t.type === 'income' ? t.amt : -t.amt);
    const sorted = app.slice().sort((a, b) => a.amt - b.amt);
    const drop = sorted[Math.floor(sorted.length / 2)];
    const extra = { date: dateInMonth(k, 25), mer: 'SMS alert charges', amt: 18, eff: -18 };
    const stmt = app
        .filter((t) => t != drop)
        .map((transaction) => ({
            date: transaction.date,
            mer: transaction.mer,
            amt: transaction.amt,
            eff: eff(transaction),
            ref: transaction.ref,
            fp: transaction.fp,
        }));
    if (
        !appState.txns.some(
            (transaction) =>
                transaction.acct == acct &&
                transaction.mer === 'SMS alert charges' &&
                monthKeyOf(transaction.date) == k,
        )
    )
        stmt.push(extra);
    const fpC = {};
    app.forEach((t) => (fpC[t.fp] = (fpC[t.fp] || 0) + 1));
    const dups = app.filter((t) => fpC[t.fp] > 1);
    const matched = stmt.filter((s) => app.some((t) => reconcileSame(s, t)));
    const missApp = stmt.filter((s) => !matched.includes(s));
    const missStmt = app.filter((t) => !stmt.some((s) => reconcileSame(s, t)));
    const appClose = accountBalance(acct, dateInMonth(k, 31));
    const stClose = appClose - sumBy(missStmt, eff) + sumBy(missApp, (s) => s.eff);
    return { matched, missApp, missStmt, dups, appClose, stClose };
}

/** Account and month pickers. */
function reconcilePickers(acct, k) {
    const accounts = accountOptions(
        acct,
        appState.accounts.filter((account) => account.kind === 'Bank'),
    );
    const months = monthlyAggregates()
        .keys.slice(-12, -1)
        .reverse()
        .map(
            (x) => `<option value="${x}" ${x == k ? 'selected' : ''}>${monthLabelLong(x)}</option>`,
        )
        .join('');
    return [
        [
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Account</span>`,
            `<select data-ch="rcA">${accounts}</select>`,
            `</label>`,
        ].join(''),
        `<label><span>Month</span><select data-ch="rcK">${months}</select></label></div></div>`,
    ].join('');
}

/** Four stat tiles: matched, unmatched and both closing balances. */
function reconcileStats(c) {
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Matched</div>`,
            `<div class="v pos">${c.matched.length}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Unmatched</div>`,
            `<div class="v warn">${c.missApp.length + c.missStmt.length}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Statement closing</div>`,
            `<div class="v">${formatMoney(c.stClose)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Finora closing</div>`,
            `<div class="v">${formatMoney(c.appClose)}</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Note saying whether the two closing balances agree. */
function reconcileBalanceNote(c) {
    if (Math.round(c.stClose - c.appClose))
        return noteBox(
            `Balance difference of ${formatMoney(c.stClose - c.appClose, { show: true })} — explained by the unmatched items below.`,
            'scale',
        );
    return noteBox('Balances match.', 'circle-check');
}

/** A statement row that is missing in Finora, with an Add button (or "Added"). */
function reconcileMissingInApp(transaction, k, rv) {
    const add = rv[k + transaction.mer]
        ? '<span class="pill g">Added</span>'
        : [
              `<button class="btn sm sec" data-act="rcAdd" data-m="${escapeHtml(transaction.mer)}" data-a="${transaction.amt}" data-d="${transaction.date}" data-t="${transaction.eff < 0 ? 'expense' : 'income'}">Add</button>`,
          ].join('');
    return listItem({
        icon: actionChip('file-plus', '#a46400'),
        t1: escapeHtml(transaction.mer),
        t2:
            dateLabelShort(transaction.date) +
            ' · ' +
            (transaction.eff < 0 ? '−' : '+') +
            formatMoney(transaction.amt, { show: true }),
        rt: add,
    });
}

/** An entry in Finora that is not on the statement, with a Keep button (or "Reviewed"). */
function reconcileMissingOnStatement(transaction, rv) {
    return listItem({
        icon: categoryChip(transaction.cat),
        t1: escapeHtml(transaction.mer),
        t2:
            dateLabelShort(transaction.date) +
            ' · ' +
            formatMoney(transaction.amt, { show: true }) +
            ' · check the date or whether it went through',
        rt: rv[transaction.id]
            ? '<span class="pill">Reviewed</span>'
            : `<button class="btn sm plain" data-act="rcOk" data-id="${transaction.id}">Keep</button>`,
        go: 'txn',
        p: { id: transaction.id },
    });
}

/** The three lists: on the statement only, in Finora only, and possible duplicates. */
function reconcileLists(c, k, rv) {
    const onStatement = c.missApp.length
        ? c.missApp.map((s) => reconcileMissingInApp(s, k, rv)).join('')
        : emptyView('check', 'None');
    const inFinora = c.missStmt.length
        ? c.missStmt.map((t) => reconcileMissingOnStatement(t, rv)).join('')
        : emptyView('check', 'None');
    const dups = c.dups.length
        ? c.dups.map((t) => transactionRow(t)).join('')
        : emptyView('copy-check', 'No duplicates found');
    return [
        `<div class="sh">On statement, missing in Finora</div><div class="list">${onStatement}</div>`,
        `<div class="sh">In Finora, not on statement</div><div class="list">${inFinora}</div>`,
        `<div class="sh">Possible duplicates in Finora</div><div class="list">${dups}</div>`,
    ];
}

screens.reconcile = (params) => {
    const acct = reconcileState.acct || params.acct || defaultAccountId();
    const k = reconcileState.k || addMonths(CURRENT_MONTH_KEY, -1);
    reconcileState.acct = acct;
    reconcileState.k = k;
    const c = reconcileCompare(acct, k);
    const rv = appState.recon || {};
    return {
        title: 'Reconcile',
        sub: '<span class="demo">Sample bank statement</span> Finora never changes records without your tap.',
        // The parts are joined with a newline and a space, exactly as the old single template did.
        body: [
            reconcilePickers(acct, k),
            reconcileStats(c),
            reconcileBalanceNote(c),
            ...reconcileLists(c, k, rv),
            `<button class="btn sec" data-act="rcReport">${iconSvg('file-text')} Reconciliation report</button>`,
        ].join('\n '),
    };
};

fieldHandlers.rcA = (element) => {
    reconcileState.acct = element.value;
    rerender();
};

fieldHandlers.rcK = (element) => {
    reconcileState.k = element.value;
    rerender();
};

actions.rcOk = (dataset, element, event) => {
    event.stopPropagation();
    appState.recon = appState.recon || {};
    appState.recon[dataset.id] = 1;
    saveState();
    rerender();
    toast('Marked as reviewed');
};

actions.rcAdd = async (dataset, element, event) => {
    event.stopPropagation();
    if (
        !(await confirmDialog(
            'Add to Finora?',
            `${escapeHtml(dataset.m)} · ${formatMoney(+dataset.a, { show: true })} on ${dateLabel(dataset.d)}`,
            'Add',
        ))
    )
        return;
    const t = {
        id: generateId('t'),
        type: dataset.t,
        amt: +dataset.a,
        mer: dataset.m,
        cat: dataset.t === 'income' ? 'Other income' : 'Miscellaneous',
        acct: reconcileState.acct,
        to: '',
        method: 'Bank transfer',
        date: dataset.d,
        time: '12:00',
        tags: [],
        note: 'Added during reconciliation',
        ref: '',
        src: 'import',
    };
    t.fp = fingerprintOf(t);
    appState.txns.push(t);
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    appState.recon = appState.recon || {};
    appState.recon[reconcileState.k + dataset.m] = 1;
    logAudit('Reconciliation: added', dataset.m);
    saveState();
    rerender();
    toast('Added');
};

actions.rcReport = () => {
    const b = stageElement.querySelector('.body');
    const rows = [
        ['Finora reconciliation report'],
        ['Account', accountName(reconcileState.acct)],
        ['Month', monthLabelLong(reconcileState.k)],
        ...[...b.querySelectorAll('.stat')].map((s) => [
            s.querySelector('.l').textContent,
            s.querySelector('.v').textContent,
        ]),
    ];
    saveFile('finora-reconciliation-' + reconcileState.k + '.csv', toCsv(rows), 'text/csv');
};
