/**
 * Account detail
 *
 * One account: balance, transactions, match-to-real-balance.
 */

/** Sheet body for adding an account: name, type, provider, last digits and opening balance. */
function accountAddBody() {
    const types = ACCOUNT_TYPES.map((t) => `<option>${t}</option>`).join('');
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Name</span>`,
            `<input id="an" placeholder="Kotak Savings">`,
            `</label>`,
        ].join(''),
        `<label><span>Type</span><select id="ak">${types}</select></label>`,
        `<label><span>Bank or provider</span><input id="apv" placeholder="Kotak Mahindra Bank"></label>`,
        [
            `<label>`,
            `<span>Last 4 digits</span>`,
            `<input id="al" maxlength="4" inputmode="numeric" placeholder="Optional">`,
            `</label>`,
        ].join(''),
        `<label><span>Opening balance ₹</span><input id="ab" type="number"></label></div></div>`,
        [
            `<p`,
            ` class="hint">The opening balance is what the account holds before the transactions you record in Finora.</p>`,
        ].join(''),
    ].join('');
}

actions.addAcct = () => {
    if (openSheets.length) closeSheet();
    sheet({
        title: 'Add account',
        ok: 'Save',
        body: accountAddBody(),
        onOk(sheetBody) {
            const n = fieldValue(sheetBody, '#an');
            const b = +fieldValue(sheetBody, '#ab');
            if (!n) return showFormError(sheetBody, 'Enter a name.');
            if (
                appState.accounts.some(
                    (account) => normaliseMerchant(account.name) == normaliseMerchant(n),
                )
            )
                return showFormError(sheetBody, 'An account with this name already exists.');
            if (fieldValue(sheetBody, '#ab') === '' || isNaN(b))
                return showFormError(sheetBody, 'Enter the opening balance.');
            const ty = fieldValue(sheetBody, '#ak');
            appState.accounts.push({
                id: generateId('a'),
                name: n,
                type: ty,
                provider: fieldValue(sheetBody, '#apv'),
                kind: ty === 'Cash wallet' ? 'Cash' : 'Bank',
                sub:
                    ty + (fieldValue(sheetBody, '#al') ? ' ••' + fieldValue(sheetBody, '#al') : ''),
                last: fieldValue(sheetBody, '#al'),
                open: b,
            });
            logAudit('Added account', n);
            saveState();
            rerender();
            toast('Account added');
        },
    });
};

screens.account = (params) => {
    const account = findById(appState.accounts, params.id);
    if (!account)
        return { title: 'Account', body: emptyView('landmark', 'This account no longer exists') };
    const tx = appState.txns.filter(
        (transaction) => transaction.acct == account.id || transaction.to == account.id,
    );
    return {
        title: account.name,
        right: [
            `<button class="lnk" style="font-size:17px;padding:8px" data-act="editAcct" data-id="${account.id}">Edit</button>`,
        ].join(''),
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            accountSummaryCard(account, tx),
            accountButtons(account),
            [
                `<button class="btn sec" style="margin-top:12px" data-act="matchBal" data-id="${account.id}">`,
                `${iconSvg('equal')}Match to my real balance</button>`,
            ].join(''),
            accountRecentActivity(account, tx),
        ].join('\n '),
    };
};

/** Balance, opening balance note and the twelve-month balance line. */
function accountSummaryCard(a, tx) {
    const bal = accountBalance(a.id);
    const ks = monthlyAggregates().keys.slice(-12);
    const bs = ks.map((k) =>
        accountBalance(a.id, k == CURRENT_MONTH_KEY ? TODAY_KEY : dateInMonth(k, 31)),
    );
    const chart = lineChart({
        labels: ks.map(monthLabel),
        series: [{ name: 'Balance', col: '#3A7BD5', vals: bs, area: true }],
        h: 120,
    });
    return [
        [
            `<div class="card">`,
            `<div class="tiny sub">`,
            `${escapeHtml(a.type || a.kind)}${a.provider ? ' · ' + escapeHtml(a.provider) : ''}${a.last ? ' · ••' + escapeHtml(a.last) : ''}`,
            `</div>`,
        ].join(''),
        `<div class="big num">${formatMoney(bal)}</div>`,
        [
            `<div class="small sub">Opening balance ${formatMoney(a.open || 0)} on ${dateLabel(appState.start + '-01')} · ${tx.length} transactions</div>`,
        ].join(''),
        `<div style="margin-top:10px">${chart}</div></div>`,
    ].join('');
}

/** Reconcile (demo only) and All activity buttons. */
function accountButtons(a) {
    const reconcile = isDemo()
        ? `<button class="btn sec" ${navAttrs('reconcile', { acct: a.id })}>${iconSvg('scale')}Reconcile</button>`
        : '';
    return [
        `<div class="${isDemo() ? 'g2' : ''}">`,
        `${reconcile}`,
        `<button class="btn sec" data-act="acctFilter" data-id="${a.id}">`,
        `${iconSvg('list')}All activity</button>`,
        `</div>`,
    ].join('');
}

/** The latest 15 transactions; money coming in from a transfer is shown as a positive amount. */
function accountRecentActivity(a, tx) {
    const rows = tx
        .slice(0, 15)
        .map((t) => {
            const r = transactionRow(t);
            return t.to == a.id
                ? r.replace('−₹', '+₹').replace('class="num "', 'class="num pos"')
                : r;
        })
        .join('');
    return [
        `<div class="sh">`,
        `<span>Recent activity</span>`,
        `<span>${tx.length}</span>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

function matchBalanceBody(cur) {
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Balance in your bank app ₹</span>`,
            `<input id="mbv" type="number" inputmode="decimal" data-neg="1">`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
        [
            `<p class="hint">Finora shows ${formatMoney(cur, { show: true })} from the opening balance and transactions. If your real balance differs, the gap is money Finora hasn’t seen. Matching changes only the opening balance; no transactions are added, and you can undo it.</p>`,
        ].join(''),
    ].join('');
}

actions.matchBal = (dataset) => {
    const account = findById(appState.accounts, dataset.id);
    if (!account) return;
    const cur = accountBalance(account.id);
    sheet({
        title: 'Match to real balance',
        ok: 'Adjust',
        body: matchBalanceBody(cur),
        onOk(sheetBody) {
            const v = fieldValue(sheetBody, '#mbv');
            if (v === '' || !isFinite(+v)) return showFormError(sheetBody, 'Enter your balance.');
            const gap = Math.round(+v) - Math.round(cur);
            if (!gap) {
                return;
            }
            const old = account.open || 0;
            account.open = old + gap;
            logAudit('Matched balance', account.name + ' gap ' + gap);
            saveState();
            rerender();
            toast(
                'Opening balance changed by ' +
                    (gap > 0 ? '+' : '−') +
                    '₹' +
                    formatNumber(Math.abs(gap)),
                () => {
                    account.open = old;
                    saveState();
                    rerender();
                },
            );
        },
    });
};

actions.acctFilter = (dataset) => {
    transactionFilters = {
        ...transactionFilters,
        accts: [dataset.id],
        cats: [],
        type: 'all',
        q: '',
    };
    goToTab('txns', 'txns');
};
