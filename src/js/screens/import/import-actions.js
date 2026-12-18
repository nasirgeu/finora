/**
 * Import: wizard actions
 *
 * Handlers for the wizard buttons: edit or delete a row, change the mapping, move between
 * steps, review duplicates and finish the import.
 */

actions.impDel = (dataset) => {
    const i = importState.parsed.findIndex((x) => x.i == +dataset.i);
    if (i < 0) return;
    const r = importState.parsed.splice(i, 1)[0];
    rerender();
    toast(
        'Removed from this import',
        () => {
            importState.parsed.splice(i, 0, r);
            rerender();
        },
        'trash-2',
    );
};

/** Sheet body for editing one import row: caption, amount, date, type and category. */
function importEditBody(transaction) {
    const typeOptions = [
        `<option value="expense" ${transaction.type === 'expense' ? 'selected' : ''}>Money out</option>`,
        `<option value="income" ${transaction.type === 'income' ? 'selected' : ''}>Money in</option>`,
    ].join('');
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<label>`,
            `<span>Caption</span>`,
            `<input class="inp" id="ie_m" value="${escapeHtml(transaction.mer)}" maxlength="120">`,
            `</label>`,
        ].join(''),
        [
            `<div class="fl">`,
            `<label>`,
            `<span>Amount (₹)</span>`,
            `<input class="inp" id="ie_a" type="number" inputmode="decimal" min="0" step="0.01" value="${transaction.amt}">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Date</span>`,
            `<input class="inp" id="ie_d" type="date" value="${transaction.date}" max="${addDays(TODAY_KEY, 365)}">`,
            `</label>`,
            `</div>`,
        ].join(''),
        [
            `<div class="fl">`,
            `<label>`,
            `<span>Type</span>`,
            `<select class="inp" id="ie_t">${typeOptions}</select>`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Category</span>`,
            `<select class="inp" id="ie_c">${importCatOptions(transaction)}</select>`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
        `<p class="hint">The original statement text is kept: ${escapeHtml(transaction.cap || '')}</p>`,
    ].join('');
}

actions.impEdit = (dataset) => {
    const r = importState.parsed.find((x) => x.i == +dataset.i);
    if (!r) return;
    sheet({
        title: 'Edit transaction',
        ok: 'Save',
        body: importEditBody(r),
        mount(sheetBody) {
            const t = sheetBody.querySelector('#ie_t');
            const c = sheetBody.querySelector('#ie_c');
            if (t && c)
                t.onchange = () => {
                    const L = t.value === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
                    c.innerHTML = L.map((x) => `<option>${x}</option>`).join('');
                };
        },
        onOk(sheetBody) {
            const mer = fieldValue(sheetBody, '#ie_m').trim();
            const amt = Math.round(+fieldValue(sheetBody, '#ie_a'));
            const date = fieldValue(sheetBody, '#ie_d');
            const type = fieldValue(sheetBody, '#ie_t');
            const cat = fieldValue(sheetBody, '#ie_c');
            const e = transactionError({ type, amt, date, mer });
            if (e) return showFormError(sheetBody, e);
            Object.assign(r, {
                mer,
                amt,
                date,
                type,
                cat,
                ok: true,
                err: '',
                review: false,
                by: 'Edited by you',
            });
            importStat(r);
            rerender();
        },
    });
};

actions.impBack = () => {
    importState.step = Math.max(1, importState.step - 1);
    rerender();
};

fieldHandlers.impMap = (element) => {
    importState.map[element.dataset.k] = +element.value;
};

fieldHandlers.impAcct = (element) => {
    importState.acct = element.value;
};

fieldHandlers.impCat = (element) => {
    const r = importState.parsed.find((x) => x.i == +element.dataset.i);
    r.cat = element.value;
    r.review = false;
    r.by = 'Chosen by you';
    element.style.color = 'var(--acc)';
};

actions.impInc = (dataset, element) => {
    importState.parsed.find((x) => x.i == +dataset.i).inc = element.checked;
};

actions.impNext = () => {
    if (importState.step == 3) {
        const m = importState.map;
        if (m.date < 0 || m.desc < 0 || (m.amt < 0 && m.wd < 0 && m.dep < 0)) {
            const e = stageElement.querySelector('.err');
            e.textContent = 'Choose the date, description and amount columns.';
            e.style.display = 'block';
            return;
        }
        importState.parsed = importParse();
    }
    importState.step++;
    rerender();
};

/** The ledger entry saved for one import row. */
function importedTxn(transaction) {
    return {
        id: generateId('t'),
        type: transaction.type,
        amt: transaction.amt,
        mer: transaction.mer,
        cat: transaction.cat,
        sub: transaction.sub || autoSubcategory(transaction.mer, transaction.cat),
        acct: importState.acct,
        to: '',
        method: transaction.method,
        date: transaction.date,
        time: '12:00',
        tags: transaction.review ? ['review'] : [],
        note: 'Imported from ' + importState.file.name,
        ref: transaction.ref,
        src: 'import',
        fp: transaction.fp,
        cap: transaction.cap || '',
    };
}

actions.impGo = () => {
    const P = importState.parsed;
    const go = P.filter(
        (transaction) =>
            transaction.inc &&
            !transactionError({
                type: transaction.type,
                amt: transaction.amt,
                date: transaction.date,
                mer: transaction.mer,
            }),
    );
    const ids = [];
    go.forEach((r) => {
        const t = importedTxn(r);
        appState.txns.push(t);
        ids.push(t.id);
    });
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    importState.result = {
        total: P.length,
        added: go.length,
        dup: P.filter((r) => r.st === 'dup' || (r.st === 'maybe' && !r.inc)).length,
        review: go.filter((r) => r.review).length,
        fail: P.filter((r) => r.st === 'fail').length,
        ids,
    };
    appState.files.unshift({
        name: importState.file.name,
        hash: importState.file.hash,
        at: TODAY_KEY,
        added: go.length,
        dup: importState.result.dup,
    });
    logAudit(
        'Imported statement',
        importState.file.name +
            ': ' +
            go.length +
            ' added, ' +
            importState.result.dup +
            ' duplicates skipped',
    );
    saveState();
    importState.step = 7;
    rerender();
};

actions.impReview = () => {
    transactionFilters = {
        q: '',
        type: 'all',
        cats: [],
        meths: [],
        accts: [],
        sort: 'new',
        from: '',
        to: '',
        lim: 60,
    };
    transactionFilters.q = 'Imported from';
    importState = { step: 1 };
    goToTab('txns', 'txns');
};

actions.impDone = () => {
    importState = { step: 1 };
    goBack();
};

actions.import = () => navigate('import');

screenEnterHooks.import = () => {
    if (importState.step == 7) importState = { step: 1 };
};
