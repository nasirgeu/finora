/**
 * Accounts
 *
 * List of bank and cash accounts with edit and delete.
 */

screens.accounts = () => {
    const grp = {};
    appState.accounts.forEach((account) => {
        const g = account.type || (account.kind === 'Cash' ? 'Cash wallet' : 'Savings account');
        (grp[g] = grp[g] || []).push(account);
    });
    const m = mutualFundSummary();
    const tot = sumBy(appState.accounts, (a) => accountBalance(a.id));
    const cc = sumBy(appState.cards, (c) => Math.max(0, cardOutstanding(c.id)));
    return {
        title: 'Accounts',
        right: `<button class="nbtn" data-act="addAcct" aria-label="Add account">${iconSvg('plus')}</button>`,
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            accountsTotals(tot, cc),
            accountGroups(grp),
            cardAccountsList(),
            investmentAccountsList(m),
            noteBox(
                'Every transaction belongs to an account. Balances are the opening balance plus all transactions — edit the opening balance if a balance looks off, or use Reconcile.',
                'link',
            ),
        ].join('\n '),
    };
};

/** Two tiles: bank and cash total, and credit card dues. */
function accountsTotals(tot, cc) {
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Bank and cash</div>`,
            `<div class="v">${formatMoney(tot)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Card dues</div>`,
            `<div class="v ${cc > 0 ? 'neg' : ''}">`,
            `${formatMoney(cc)}`,
            `</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** One heading and list per account type, with the group's total balance. */
function accountGroups(grp) {
    return Object.entries(grp)
        .map(([g, L]) => {
            const total = formatMoneyShort(sumBy(L, (a) => accountBalance(a.id)));
            return [
                `<div class="sh">`,
                `<span>`,
                `${g}s</span>`,
                `<span class="num">${total}</span>`,
                `</div>`,
                `<div class="list">${L.map(accountRow).join('')}</div>`,
            ].join('');
        })
        .join('');
}

function accountRow(a) {
    return listItem({
        icon: actionChip(
            a.kind === 'Cash' ? 'wallet' : 'landmark',
            a.kind === 'Cash' ? '#8E8E93' : '#3A7BD5',
        ),
        t1: escapeHtml(a.name),
        t2:
            escapeHtml((a.provider || a.type || '') + (a.last ? ' · ••' + a.last : '')) +
            ' · ' +
            appState.txns.filter(
                (transaction) => transaction.acct == a.id || transaction.to == a.id,
            ).length +
            ' transactions',
        rt: `<span class="num ${accountBalance(a.id) < 0 ? 'neg' : ''}">${formatMoney(accountBalance(a.id))}</span>`,
        go: 'account',
        p: { id: a.id },
    });
}

/** Credit cards with what is outstanding on each. */
function cardAccountsList() {
    const rows =
        appState.cards
            .map((card) => {
                const ci = cardInfo(card);
                return listItem({
                    icon: actionChip('credit-card', card.color || '#1b3a6b'),
                    t1: escapeHtml(card.name),
                    t2:
                        escapeHtml(card.bank) +
                        ' ••' +
                        card.last +
                        ' · available ' +
                        formatMoneyShort(ci.avail),
                    rt: `<span class="num neg">${formatMoney(ci.out)}</span>`,
                    go: 'cards',
                });
            })
            .join('') || emptyView('credit-card', 'No cards');
    return [
        `<div class="sh">`,
        `<span>Credit cards</span>`,
        `<a data-act="addCard">Add</a>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

/** Groww mutual funds, the demat account (when there are stocks), PPF and EPF. */
function investmentAccountsList(m) {
    const demat = appState.stocks.length
        ? listItem({
              icon: actionChip('trending-up', '#3A7BD5'),
              t1: 'Demat · stocks and ETFs',
              t2: appState.stocks.length + ' holdings',
              rt: formatMoney(sumBy(appState.stocks, (s) => s.qty * s.price)),
              go: 'stocks',
          })
        : '';
    return [
        `<div class="sh">Investment accounts</div><div class="list">`,
        listItem({
            icon: actionChip('chart-line', '#635BFF'),
            t1: 'Groww',
            t2: 'Mutual funds · ' + m.fs.length + ' funds',
            rt: formatMoney(m.val),
            go: 'mf',
        }),
        demat,
        listItem({
            icon: actionChip('shield-check', '#5F6BD8'),
            t1: 'PPF',
            t2: 'Linked to ' + accountName(appState.ppf.acct),
            rt: formatMoney(ppfBalance()),
            go: 'ppf',
        }),
        listItem({
            icon: actionChip('building-2', '#D14D86'),
            t1: 'EPF',
            t2: 'UAN ' + escapeHtml(appState.epf.uan),
            rt: formatMoney(epfBalance()),
            go: 'epf',
        }),
        '</div>',
    ].join('');
}

/** Sheet body for editing an account: fields, current balance note and a delete button or reason. */
function accountEditBody(a, txCount) {
    const types = ACCOUNT_TYPES.map(
        (t) => `<option ${t == a.type ? 'selected' : ''}>${t}</option>`,
    ).join('');
    const footer = txCount
        ? `<p class="hint">${txCount} transactions use this account, so it can’t be deleted.</p>`
        : `<button class="btn danger" data-act="delAcct" data-id="${a.id}">Delete account</button>`;
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Name</span>`,
            `<input id="ean" value="${escapeHtml(a.name)}">`,
            `</label>`,
        ].join(''),
        `<label><span>Type</span><select id="eak">${types}</select></label>`,
        `<label><span>Bank or provider</span><input id="eapv" value="${escapeHtml(a.provider || '')}"></label>`,
        [
            `<label>`,
            `<span>Last 4 digits</span>`,
            `<input id="eal" maxlength="4" inputmode="numeric" value="${escapeHtml(a.last || '')}">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Opening balance ₹</span>`,
            `<input id="eab" type="number" value="${Math.round(a.open || 0)}">`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
        [
            `<p class="hint">Current balance ${formatMoney(accountBalance(a.id), { show: true })}. Changing the opening balance moves the current balance by the same amount.</p>`,
            `${footer}`,
        ].join(''),
    ].join('');
}

actions.editAcct = (dataset) => {
    const a = findById(appState.accounts, dataset.id);
    const n = appState.txns.filter(
        (transaction) => transaction.acct == a.id || transaction.to == a.id,
    ).length;
    sheet({
        title: 'Edit account',
        ok: 'Save',
        body: accountEditBody(a, n),
        onOk(sheetBody) {
            const nm = fieldValue(sheetBody, '#ean');
            if (!nm) return showFormError(sheetBody, 'Enter a name.');
            if (
                appState.accounts.some(
                    (account) =>
                        account != a && normaliseMerchant(account.name) == normaliseMerchant(nm),
                )
            )
                return showFormError(sheetBody, 'Another account has this name.');
            const ob = +fieldValue(sheetBody, '#eab');
            if (isNaN(ob)) return showFormError(sheetBody, 'Enter the opening balance.');
            const ty = fieldValue(sheetBody, '#eak');
            Object.assign(a, {
                name: nm,
                type: ty,
                provider: fieldValue(sheetBody, '#eapv'),
                last: fieldValue(sheetBody, '#eal'),
                open: ob,
                kind: ty === 'Cash wallet' ? 'Cash' : 'Bank',
            });
            a.sub = ty + (a.last ? ' ••' + a.last : '');
            logAudit('Edited account', nm);
            saveState();
            rerender();
            toast('Account saved');
        },
    });
};

actions.delAcct = async (dataset) => {
    if (!(await confirmDialog('Delete account?', '', 'Delete', true))) return;
    appState.accounts = appState.accounts.filter((account) => account.id != dataset.id);
    saveState();
    closeSheet();
    goBack();
    toast('Account deleted');
};
