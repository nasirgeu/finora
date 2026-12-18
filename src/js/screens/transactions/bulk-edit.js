/**
 * Bulk edit
 *
 * Select several transactions to recategorise, tag, change method or delete.
 */

actions.selMode = () => {
    selectMode = !selectMode;
    selectedIds.clear();
    rerender();
};

actions.txSel = (dataset) => {
    selectedIds.has(dataset.id) ? selectedIds.delete(dataset.id) : selectedIds.add(dataset.id);
    rerender();
};

actions.selAll = () => {
    txFilter()
        .slice(0, transactionFilters.lim)
        .forEach((t) => selectedIds.add(t.id));
    rerender();
};

actions.selNone = () => {
    selectedIds.clear();
    rerender();
};

/** True when something is selected; otherwise shows a hint and returns false. */
function hasSelection() {
    if (selectedIds.size) return true;
    toast('Select some transactions first', null, 'info');
    return false;
}

function bulkApply(label, fn) {
    if (!hasSelection()) return false;
    const ids = [...selectedIds];
    const snap = ids
        .map((id) => {
            const transaction = findById(appState.txns, id);
            return transaction ? JSON.parse(JSON.stringify(transaction)) : null;
        })
        .filter(Boolean);
    ids.forEach((id) => {
        const transaction = findById(appState.txns, id);
        if (transaction) fn(transaction);
    });
    logAudit('Bulk edit', label + ' · ' + ids.length + ' transactions');
    saveState();
    selectedIds.clear();
    rerender();
    toast(label + ' · ' + ids.length + ' updated', () => {
        snap.forEach((o) => {
            const transaction = findById(appState.txns, o.id);
            if (transaction) Object.assign(transaction, o);
        });
        saveState();
        rerender();
    });
}

/** Sheet body for "Change category": a category picker and how many transactions it applies to. */
function bulkCatBody() {
    const options = [...EXPENSE_CATEGORIES, 'Income'].map((c) => `<option>${c}</option>`).join('');
    return [
        [
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Category</span>`,
            `<select id="bkc">${options}</select>`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
        `<p class="hint">Applies to ${selectedIds.size} selected transactions. You can undo.</p>`,
    ].join('');
}

actions.bulkCat = () => {
    if (!hasSelection()) return;
    sheet({
        title: 'Change category',
        ok: 'Apply',
        body: bulkCatBody(),
        onOk(sheetBody) {
            const c = fieldValue(sheetBody, '#bkc');
            bulkApply('Category → ' + c, (t) => {
                t.cat = c;
                t.sub = autoSubcategory(t.mer, c);
            });
        },
    });
};

actions.bulkTag = () => {
    if (!hasSelection()) return;
    sheet({
        title: 'Add tag',
        ok: 'Apply',
        body: [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<input class="inp box" id="bkt" placeholder="trip-goa" autofocus>`,
        ].join(''),
        onOk(sheetBody) {
            const g = fieldValue(sheetBody, '#bkt').replace(/^#/, '');
            if (!g) return showFormError(sheetBody, 'Enter a tag.');
            bulkApply('Tag #' + g, (t) => {
                t.tags = [...new Set([...(t.tags || []), g])];
            });
        },
    });
};

/** Sheet body for "Change payment method": a picker of the payment methods. */
function bulkMethodBody() {
    const options = PAYMENT_METHODS.map((m) => `<option>${m}</option>`).join('');
    return [
        `<div class="form">`,
        `<div class="fl">`,
        `<label>`,
        `<span>Paid with</span>`,
        `<select id="bkm">${options}</select>`,
        `</label>`,
        `</div>`,
        `</div>`,
    ].join('');
}

actions.bulkMeth = () => {
    if (!hasSelection()) return;
    sheet({
        title: 'Change payment method',
        ok: 'Apply',
        body: bulkMethodBody(),
        onOk(sheetBody) {
            const m = fieldValue(sheetBody, '#bkm');
            bulkApply('Method → ' + m, (t) => {
                t.method = m;
            });
        },
    });
};

actions.bulkDel = async () => {
    if (!hasSelection()) return;
    const ids = [...selectedIds];
    if (
        !(await confirmDialog(
            'Delete ' + ids.length + ' transactions?',
            'All totals, budgets and balances will update. You can undo right after.',
            'Delete',
            true,
        ))
    )
        return;
    const rem = appState.txns.filter((transaction) => ids.includes(transaction.id));
    appState.txns = appState.txns.filter((transaction) => !ids.includes(transaction.id));
    logAudit('Bulk delete', ids.length + ' transactions');
    saveState();
    selectedIds.clear();
    rerender();
    toast(
        ids.length + ' deleted',
        () => {
            appState.txns.push(...rem);
            appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
            saveState();
            rerender();
        },
        'trash-2',
    );
};
