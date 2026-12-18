/**
 * Transaction form saving
 *
 * Reads and validates the form, checks for duplicates, saves a new or edited transaction and
 * schedules repeats.
 */

/** Splits "family, #trip" into ['family', 'trip']. */
function txParseTags(text) {
    return text
        .split(',')
        .map((x) => x.trim().replace(/^#/, ''))
        .filter(Boolean);
}

/**
 * Reads and checks the fields. Shows the first problem inline and returns false, or returns the
 * entered amount, title, date, accounts and picked category.
 */
function readTxInput(sheetBody, type) {
    const raw = fieldValue(sheetBody, '#fa');
    const ae = amountError(raw, 'Amount');
    if (ae) return showFormError(sheetBody, ae);
    const amt = Math.round(parseFloat(raw));
    if (amt < 1) return showFormError(sheetBody, 'Amount must be at least ₹1.');
    const mer = fieldValue(sheetBody, '#fm');
    const date = fieldValue(sheetBody, '#fd');
    if (!mer) return showFormError(sheetBody, 'Add a title, like the merchant name.');
    if (!isValidDate(date)) return showFormError(sheetBody, 'Choose a valid date.');
    const to = fieldValue(sheetBody, '#fto');
    const acct = fieldValue(sheetBody, '#fac');
    if (type === 'transfer' && (!to || to == acct))
        return showFormError(sheetBody, 'Choose a different account to transfer to.');
    const pk = fieldValue(sheetBody, '#fc');
    if (pk === '__new') return showFormError(sheetBody, 'Choose a category.');
    return { amt, mer, date, to, acct, pk };
}

/** The transaction fields entered in the form (without id, reference or source). */
function buildTxFields(sheetBody, t, type, inp) {
    const eng = sheetBody.querySelector('#fc').dataset.eng || t.cat;
    return {
        type,
        amt: inp.amt,
        mer: inp.mer,
        cat: catFromPick(type, inp.pk, eng),
        sub: t.sub || '',
        acct: inp.acct,
        to: type === 'transfer' ? inp.to : '',
        method: fieldValue(sheetBody, '#fme'),
        date: inp.date,
        time: fieldValue(sheetBody, '#fti') || '12:00',
        tags: txParseTags(fieldValue(sheetBody, '#ftg')),
        note: fieldValue(sheetBody, '#fn'),
    };
}

/** Remembers a hand-picked category for this merchant so the next one is categorised the same way. */
function learnTxCategory(o, state) {
    if (state.catTouched && state.type !== 'transfer') {
        appState.learn = appState.learn || {};
        appState.learn[normaliseMerchant(o.mer)] = { cat: o.cat, at: TODAY_KEY };
    }
}

/** "One-time purchase": adds the amount as an asset and turns the entry into a transfer to it. */
function applyOneTimePurchase(o, inp) {
    const id = generateId('oa');
    appState.otherAssets.push({
        id,
        type: 'Other',
        name: inp.mer,
        val: inp.amt,
        cost: inp.amt,
        inv: false,
        date: inp.date,
    });
    o.type = 'transfer';
    o.cat = 'Transfer';
    o.to = 'oa:' + id;
    o.sub = '';
    logAudit('Added one-time purchase', inp.mer + ' ' + inp.amt);
}

/** The full record for a new transaction, with a fresh id and fingerprint. */
function newTxRecord(t, o) {
    const n = {
        id: generateId('t'),
        ...o,
        ref: t.ref || '',
        src: t.src && t.src !== 'demo' ? t.src : 'manual',
        receipt: t.receipt || '',
        loan: '',
        rec: t.rec || '',
        recId: t.recId || '',
    };
    n.fp = fingerprintOf(n);
    return n;
}

/** An existing record that looks like this new entry ({lvl, tx}), or null. */
function findTxDuplicate(t, type, inp, o, n) {
    return (
        findDup({
            type,
            amt: inp.amt,
            date: inp.date,
            acct: inp.acct,
            to: o.to,
            mer: inp.mer,
            ref: t.ref || '',
        }) ||
        (appState.txns.find((transaction) => transaction.fp == n.fp)
            ? { lvl: 'likely', tx: appState.txns.find((transaction) => transaction.fp == n.fp) }
            : null)
    );
}

/** Message of the "possible duplicate" confirmation. */
function txDuplicateMessage(dupe) {
    const transaction = dupe.tx;
    const srcN = TX_DUP_SOURCES[transaction.src] || 'your data';
    const why =
        dupe.lvl === 'exact'
            ? 'It has the same reference number.'
            : dupe.lvl === 'likely'
              ? 'Same account, date, amount and similar caption.'
              : 'Same amount within 2 days.';
    return `${escapeHtml(transaction.mer)} · ${formatMoney(transaction.amt, { show: true })} · ${dateLabel(transaction.date)} · ${escapeHtml(accountName(transaction.acct))} already exists (from ${srcN}). ${why} Save anyway?`;
}

/** Also schedules the entry as a recurring payment or income when "Repeats" is set. */
function scheduleRepeat(rp, type, o, inp) {
    if (
        rp &&
        rp !== 'Never' &&
        type !== 'transfer' &&
        !appState.recurring.some(
            (recurringItem) => normaliseMerchant(recurringItem.name) == normaliseMerchant(inp.mer),
        )
    ) {
        appState.recurring.push({
            id: generateId('r'),
            name: inp.mer,
            cat: o.cat,
            sub: o.sub,
            amt: inp.amt,
            day: +inp.date.slice(8),
            method: o.method,
            acct: o.acct,
            freq: rp,
            type,
            startM: monthKeyOf(inp.date),
            key: '',
        });
        setTimeout(
            () =>
                toast(
                    'Also scheduled as a ' +
                        rp.toLowerCase() +
                        ' ' +
                        (type === 'income' ? 'income' : 'payment'),
                    null,
                    'repeat',
                ),
            2700,
        );
    }
}

/** Adds the new transaction to the ledger, closes the sheet and offers undo. */
function commitNewTx(rp, t, type, inp, o, n) {
    scheduleRepeat(rp, type, o, inp);
    appState.txns.unshift(n);
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    logAudit('Added transaction', n.mer + ' ' + n.amt);
    saveState();
    closeSheet();
    rerender();
    toast(
        (type === 'income' ? 'Income' : type === 'transfer' ? 'Transfer' : 'Expense') +
            ' saved · ' +
            formatMoney(inp.amt, { show: true }),
        () => {
            appState.txns = appState.txns.filter((transaction) => transaction != n);
            saveState();
            rerender();
        },
    );
    budgetAlert(n);
    if (t.onSaved) t.onSaved(n);
}

/** Saves a new entry, asking first when it looks like a duplicate of an existing one. */
function saveNewTx(sheetBody, t, type, inp, o) {
    const n = newTxRecord(t, o);
    const dupe = findTxDuplicate(t, type, inp, o, n);
    const rp = fieldValue(sheetBody, '#frp');
    const commit = () => commitNewTx(rp, t, type, inp, o, n);
    if (dupe) {
        confirmDialog(
            dupe.lvl === 'possible' ? 'Looks similar to an existing record' : 'Possible duplicate',
            txDuplicateMessage(dupe),
            'Save anyway',
        ).then((ok) => ok && commit());
        return;
    }
    commit();
}

/** Applies the form's fields to an existing transaction. */
function saveEditedTx(t, o) {
    const transaction = findById(appState.txns, t.id);
    Object.assign(transaction, o);
    transaction.fp = transaction.ref ? 'ref:' + transaction.ref : fingerprintOf(transaction);
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    logAudit('Edited transaction', transaction.mer + ' ' + transaction.amt);
    saveState();
    rerender();
    toast('Changes saved');
}

/** True when the "One-time purchase" switch is on (it exists only on new entries). */
function isOneTimeChecked(sheetBody) {
    return !!(sheetBody.querySelector('#fot') && sheetBody.querySelector('#fot').checked);
}

/** Validates the form and saves: a new entry (maybe after a duplicate warning) or an edit. */
function submitTxForm(sheetBody, t, isNew, state) {
    const inp = readTxInput(sheetBody, state.type);
    if (!inp) return false;
    const o = buildTxFields(sheetBody, t, state.type, inp);
    learnTxCategory(o, state);
    if (isNew && state.type === 'expense' && isOneTimeChecked(sheetBody))
        applyOneTimePurchase(o, inp);
    if (isNew) {
        saveNewTx(sheetBody, t, state.type, inp, o);
        return false;
    }
    saveEditedTx(t, o);
}
