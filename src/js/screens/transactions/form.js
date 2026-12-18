/**
 * Add and edit transaction form
 *
 * The form layout: one function per group of fields, the form body and the sheet that opens
 * it.
 */

actions.add = () => txForm();

/** <option> list of accounts and cards (and, with `inclInv`, funds, PPF, FDs and gold) with `sel` picked. */
function acctOpts(sel, inclInv) {
    const o = [
        ...appState.accounts.map((account) => [account.id, account.name]),
        ...appState.cards.map((card) => [card.id, card.name + ' (card)']),
    ];
    if (inclInv) {
        visibleFunds(String(sel || '').startsWith('mf:') ? sel.slice(3) : '').forEach((f) =>
            o.push(['mf:' + f.id, f.name]),
        );
        o.push(['ppf', 'PPF']);
        appState.fds.forEach((fixedDeposit) =>
            o.push(['fd:' + fixedDeposit.id, fixedDeposit.bank + ' FD']),
        );
        appState.gold.forEach((goldHolding) =>
            o.push(['gold:' + goldHolding.id, 'Gold · ' + goldHolding.type]),
        );
    }
    return o
        .map(
            ([v, l]) =>
                `<option value="${v}" ${v == sel ? 'selected' : ''}>${escapeHtml(l)}</option>`,
        )
        .join('');
}

/** <option> list of categories for the transaction type, with `sel` picked. */
function catOpts(type, sel) {
    const l =
        type === 'income'
            ? INCOME_CATEGORIES
            : type === 'transfer'
              ? TRANSFER_CATEGORIES
              : EXPENSE_CATEGORIES;
    const cur = type === 'expense' ? mainCategoryOf(sel) : sel;
    return (
        l
            .map(
                (c) =>
                    `<option ${c == cur || (type === 'income' && c === 'Income') ? 'selected' : ''}>${escapeHtml(c)}</option>`,
            )
            .join('') +
        (type === 'expense' ? '<option value="__new">＋ New category…</option>' : '')
    );
}

/** An empty expense, used when the form opens without a transaction. */
function blankTxDraft() {
    return {
        type: 'expense',
        amt: '',
        mer: '',
        cat: 'Food',
        acct: defaultAccountId(),
        method: 'UPI',
        date: TODAY_KEY,
        time: new Date().toTimeString().slice(0, 5),
        tags: [],
        note: '',
        to: '',
    };
}

const TX_TYPES = [
    ['expense', 'Expense'],
    ['income', 'Income'],
    ['transfer', 'Transfer'],
];

const TX_REPEATS = ['Never', 'Monthly', 'Quarterly', 'Yearly'];

/** Names for where a possible duplicate came from, used in the duplicate warning. */
const TX_DUP_SOURCES = {
    import: 'a statement import',
    sms: 'a bank SMS',
    manual: 'a manual entry',
    recurring: 'a recurring payment',
    demo: 'your data',
};

/** Expense / Income / Transfer switch at the top of the form. */
function txTypeSwitch(type) {
    const buttons = TX_TYPES.map(
        ([v, l]) =>
            `<button type="button" data-tv="${v}" class="${v == type ? 'on' : ''}">${l}</button>`,
    ).join('');
    return `<div class="seg" id="tt">${buttons}</div>`;
}

/** Big amount input and the inline error line under it. */
function txAmountRow(t) {
    return [
        [
            `<div style="text-align:center;margin:6px 0 14px">`,
            `<input class="amtin num" id="fa" type="number" inputmode="decimal" min="0" step="0.01" placeholder="₹0" value="${t.amt || ''}" aria-label="Amount" autofocus>`,
            `</div>`,
        ].join(''),
        `<div class="err" style="display:none"></div>`,
    ].join('');
}

/** Title and category fields with the line that shows the suggested category. Opens the .form wrapper. */
function txTitleGroup(t, type) {
    return [
        [
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Title</span>`,
            `<input id="fm" placeholder="Swiggy, Rent, Salary" value="${escapeHtml(t.mer)}" maxlength="60">`,
            `</label>`,
        ].join(''),
        `<label><span>Category</span><select id="fc">${catOpts(type, t.cat)}</select></label>`,
        `<div class="hint" id="fsug" style="margin:0;padding:0 14px 8px"></div></div>`,
    ].join('');
}

/** Account, "To" (transfers only) and payment-method fields. */
function txAccountGroup(t, type) {
    const methods = PAYMENT_METHODS.map(
        (m) => `<option ${m == t.method ? 'selected' : ''}>${m}</option>`,
    ).join('');
    return [
        [
            `<div class="fl">`,
            `<label>`,
            `<span id="fal">${type === 'transfer' ? 'From' : 'Account'}</span>`,
            `<select id="fac">${acctOpts(t.acct)}</select>`,
            `</label>`,
        ].join(''),
        [
            `<label id="ftol" style="${type === 'transfer' ? '' : 'display:none'}">`,
            `<span>To</span>`,
            `<select id="fto">`,
            `<option value="">Choose</option>`,
            acctOpts(t.to, true),
            `</select>`,
            `</label>`,
        ].join(''),
        `<label><span>Paid with</span><select id="fme">${methods}</select></label></div>`,
    ].join('');
}

/** Date and time fields. */
function txDateGroup(t) {
    return [
        [
            `<div class="fl">`,
            `<label>`,
            `<span>Date</span>`,
            `<input id="fd" type="date" value="${t.date}" max="${addDays(TODAY_KEY, 365)}">`,
            `</label>`,
        ].join(''),
        `<label><span>Time</span><input id="fti" type="time" value="${t.time}"></label></div>`,
    ].join('');
}

/** "One-time purchase" switch (new entries only). */
function txOneTimeSwitch() {
    return [
        [
            `<div id="fotw">`,
            `<div class="fl">`,
            `<label>`,
            `<span>One-time purchase</span>`,
            `<span class="grow">`,
            `</span>`,
            `<span class="tg">`,
            `<input type="checkbox" id="fot">`,
            `<i>`,
            `</i>`,
            `</span>`,
            `</label>`,
            `</div>`,
        ].join(''),
        [
            `<p class="hint"`,
            ` style="margin:6px 4px 0">Bike, phone… kept out of monthly spending and added as an asset.</p>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** "Repeats" picker that also schedules a recurring payment (new entries only). */
function txRepeatPicker() {
    const options = TX_REPEATS.map((x) => `<option>${x}</option>`).join('');
    return `<div class="fl"><label><span>Repeats</span><select id="frp">${options}</select></label></div>`;
}

/** Tags and note fields. */
function txTagsNote(t) {
    return [
        [
            `<div class="fl">`,
            `<label>`,
            `<span>Tags</span>`,
            `<input id="ftg" placeholder="family, trip" value="${escapeHtml((t.tags || []).join(', '))}">`,
            `</label>`,
        ].join(''),
        [
            `<label style="align-items:flex-start">`,
            `<span style="padding-top:13px">Note</span>`,
            `<textarea id="fn" placeholder="Optional">${escapeHtml(t.note)}</textarea>`,
            `</label>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** The optional rows (one-time, repeats), then tags and note; closes the .form wrapper. */
function txExtraGroup(t, isNew) {
    const oneTime = isNew ? txOneTimeSwitch() : '';
    const repeats = isNew && !t.noRepeat ? txRepeatPicker() : '';
    return oneTime + repeats + txTagsNote(t) + '</div>';
}

/** Note shown when the transaction already has a receipt photo. */
function txReceiptNote(t) {
    return t.receipt
        ? `<div class="note">${iconSvg('paperclip')}<div>Receipt attached</div></div>`
        : '';
}

/** Sheet body of the transaction form. */
function txFormBody(t, isNew, type) {
    // The sections are joined with a newline and a space, exactly as the old single template did.
    return [
        txTypeSwitch(type),
        txAmountRow(t),
        txTitleGroup(t, type),
        txAccountGroup(t, type),
        txDateGroup(t),
        txExtraGroup(t, isNew),
        txReceiptNote(t),
    ].join('\n ');
}

/**
 * Opens the add / edit transaction sheet. `t` is the transaction to edit; without an id it is a
 * new entry (prefilled when `t` has fields); `label` overrides the sheet title.
 */
function txForm(t, label) {
    const isNew = !t || !t.id;
    t = t || blankTxDraft();
    const state = { type: t.type, catTouched: !isNew };
    sheet({
        title: label || (isNew ? 'Add transaction' : 'Edit transaction'),
        ok: 'Save',
        full: true,
        body: txFormBody(t, isNew, state.type),
        mount(sheetBody) {
            txWireTypeSwitch(sheetBody, state);
            txWireCategory(sheetBody, state);
            txWireTitleSuggestion(sheetBody, state);
            txWireAccountMethod(sheetBody);
            txWireAmountError(sheetBody);
        },
        onOk(sheetBody) {
            return submitTxForm(sheetBody, t, isNew, state);
        },
    });
}

/** After saving an expense, warns (a moment later) when its category budget is nearly used up or exceeded. */
function budgetAlert(t) {
    if (t.type !== 'expense') return;
    const budget = appState.budgets.find((budget) => budget.cat == mainCategoryOf(t.cat));
    if (!budget) return;
    const bi = budgetInfo(budget);
    const th = [
        [100, 'exceeded'],
        [95, '95% used'],
        [85, '85% used'],
        [70, '70% used'],
    ].find(([p]) => bi.pct >= p);
    if (th)
        setTimeout(
            () =>
                toast(
                    `${budget.cat} budget ${th[1]} · ${formatMoney(bi.left)} left`,
                    null,
                    'gauge',
                ),
            2700,
        );
}
