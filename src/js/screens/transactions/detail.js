/**
 * Transaction detail
 *
 * One transaction: edit, duplicate, delete with undo, create a rule from it.
 */

const TX_TYPE_NAMES = { expense: 'Expense', income: 'Income', transfer: 'Transfer' };

const TX_SOURCE_NAMES = {
    demo: 'Demo data',
    manual: 'Added manually',
    sms: 'Bank SMS (reviewed)',
    import: 'Statement import',
    voice: 'Voice entry',
    receipt: 'Receipt scan',
    recurring: 'Recurring payment',
};

/** Top of the detail page: category icon, merchant, signed amount and the date and time. */
function txDetailHero(transaction, icn, col) {
    const sign = transaction.type === 'income' ? '+' : transaction.type === 'expense' ? '−' : '';
    const when = parseDateKey(transaction.date).toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
    return [
        [
            `<div style="text-align:center;padding:14px 0 18px">`,
            `<span class="ib" style="background:${col};width:60px;height:60px;border-radius:18px;margin:0 auto 10px">`,
            iconSvg(icn),
            `</span>`,
        ].join(''),
        `<div style="font-weight:600;font-size:17px">${escapeHtml(transaction.mer)}</div>`,
        [
            `<div class="big num ${transaction.type === 'income' ? 'pos' : ''}" style="margin:4px 0">`,
            `${sign}${formatMoney(transaction.amt)}`,
            `</div>`,
        ].join(''),
        `<div class="sub small">${when} · ${transaction.time}</div></div>`,
    ].join('');
}

/** The label / value pairs shown for a transaction; fields that are empty are left out. */
function txDetailPairs(t) {
    return [
        ['Type', TX_TYPE_NAMES[t.type]],
        ['Category', mainCategoryOfTx(t)],
        t.cap && t.cap != t.mer ? ['Original caption', t.cap] : null,
        [t.type === 'transfer' ? 'From' : 'Account', accountName(t.acct)],
        t.to ? ['To', accountName(t.to)] : null,
        ['Payment method', t.method],
        t.ref ? ['UPI / bank reference', t.ref] : null,
        ['Source', TX_SOURCE_NAMES[t.src] || t.src],
        t.tags && t.tags.length ? ['Tags', t.tags.map((x) => '#' + x).join(' ')] : null,
        t.note ? ['Note', t.note] : null,
    ].filter(Boolean);
}

/** The list of label / value rows. */
function txDetailList(t) {
    const rows = txDetailPairs(t)
        .map(([a, b]) =>
            listItem({
                t1: `<span class="sub" style="font-weight:400">${a}</span>`,
                rt: `<span style="white-space:normal">${escapeHtml(b)}</span>`,
                cls: 'noic',
            }),
        )
        .join('');
    return `<div class="list plain">${rows}</div>`;
}

/** Receipt section: heading with Remove, the photo when there is one, and the attach / replace button. */
function txReceiptSection(t) {
    const remove = t.receipt ? `<a data-act="rcDel" data-id="${t.id}">Remove</a>` : '';
    // A photo kept in storage is filled in by showStoredReceipt() once the screen is on the page.
    const source = isInlineReceipt(t.receipt) ? `src="${t.receipt}"` : 'data-receipt="1"';
    const photo = t.receipt
        ? [
              `<div class="card" style="padding:8px">`,
              `<img ${source} alt="Receipt" style="width:100%;border-radius:10px;display:block">`,
              `</div>`,
          ].join('')
        : '';
    const attach = [
        [
            `<label class="btn sec" style="cursor:pointer;margin-bottom:12px">`,
            `${iconSvg('paperclip')} ${t.receipt ? 'Replace' : 'Attach'} receipt photo`,
        ].join(''),
        [
            `<input type="file" accept="image/*" data-ch="rcAtt" data-id="${t.id}" style="display:none">`,
            `</label>`,
        ].join(''),
    ].join('');
    return `<div class="sh"><span>Receipt</span>${remove}</div>${photo}${attach}`;
}

/** Duplicate / Rule / Delete buttons. */
function txDetailButtons(t) {
    return [
        [
            `<div class="g3" style="margin:4px 0 12px">`,
            `<button class="btn sec" data-act="dupTx" data-id="${t.id}">`,
            `${iconSvg('copy')}Duplicate</button>`,
        ].join(''),
        `<button class="btn sec" data-act="ruleFrom" data-id="${t.id}">${iconSvg('wand-sparkles')}Rule</button>`,
        [
            `<button class="btn danger" data-act="delTx" data-id="${t.id}">`,
            `${iconSvg('trash-2')}Delete</button>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Other transactions from the same merchant (first six), or nothing when there are none. */
function txSimilarList(t, sim) {
    if (!sim.length) return '';
    const rows = sim
        .slice(0, 6)
        .map((x) => transactionRow(x))
        .join('');
    return [
        `<div class="sh">`,
        `<span>Other ${escapeHtml(t.mer)} transactions</span>`,
        `<span>`,
        `${sim.length} · ${formatMoneyShort(sumBy(sim, (x) => x.amt))}`,
        `</span>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

/** Footnote explaining the fingerprint used to stop double imports. */
function txFingerprintHint(t) {
    return [
        `<p class="hint">Fingerprint ${escapeHtml(t.fp || '')} — used to stop the same transaction being imported twice.</p>`,
    ].join('');
}

screens.txn = (params) => {
    const t = findById(appState.txns, params.id);
    if (!t)
        return { title: 'Transaction', body: emptyView('file-x', 'This transaction was deleted') };
    const sim = appState.txns.filter(
        (transaction) =>
            transaction.id != t.id &&
            normaliseMerchant(transaction.mer) == normaliseMerchant(t.mer),
    );
    const [icn, col] = categoryIcon(t.cat);
    return {
        title: 'Transaction',
        large: false,
        right: [
            `<button class="lnk" style="font-size:17px;padding:8px" data-act="edit" data-id="${t.id}">Edit</button>`,
        ].join(''),
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            txDetailHero(t, icn, col),
            txDetailList(t),
            txReceiptSection(t),
            txDetailButtons(t),
            txSimilarList(t, sim),
            txFingerprintHint(t),
        ].join('\n '),
        mount: (root) => showStoredReceipt(root, t),
    };
};

actions.delTx = async (dataset) => {
    const transaction = findById(appState.txns, dataset.id);
    if (
        !(await confirmDialog(
            'Delete transaction?',
            `${escapeHtml(transaction.mer)} · ${formatMoney(transaction.amt, { show: true })} will be removed and all totals updated.`,
            'Delete',
            true,
        ))
    )
        return;
    const i = appState.txns.indexOf(transaction);
    appState.txns.splice(i, 1);
    logAudit('Deleted transaction', transaction.mer + ' ' + transaction.amt);
    saveState();
    goBack();
    toast(
        'Transaction deleted',
        () => {
            appState.txns.splice(i, 0, transaction);
            logAudit('Restored transaction', transaction.mer);
            saveState();
            rerender();
        },
        'trash-2',
    );
};

actions.dupTx = (dataset) => {
    const transaction = findById(appState.txns, dataset.id);
    txForm(
        {
            ...transaction,
            id: null,
            date: TODAY_KEY,
            time: new Date().toTimeString().slice(0, 5),
            ref: '',
            src: 'manual',
        },
        'Duplicate',
    );
};

actions.edit = (dataset) => txForm(findById(appState.txns, dataset.id));

actions.ruleFrom = (dataset) => {
    const transaction = findById(appState.txns, dataset.id);
    ruleForm({
        field: 'merchant',
        val: transaction.mer.split(/[·\-]/)[0].trim(),
        cat: transaction.cat,
        tag: '',
        on: true,
    });
};
