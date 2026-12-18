/**
 * Import: wizard actions
 *
 * Handlers for the wizard buttons: edit or delete a row, change the mapping, move between
 * steps, review duplicates and finish the import.
 */

actions.impDel = (d) => {
    const i = importState.parsed.findIndex((x) => x.i == +d.i);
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
function importEditBody(r) {
    const typeOptions = [
        `<option value="expense" ${r.type == 'expense' ? 'selected' : ''}>Money out</option>`,
        `<option value="income" ${r.type == 'income' ? 'selected' : ''}>Money in</option>`,
    ].join('');
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<label>`,
            `<span>Caption</span>`,
            `<input class="inp" id="ie_m" value="${escapeHtml(r.mer)}" maxlength="120">`,
            `</label>`,
        ].join(''),
        [
            `<div class="fl">`,
            `<label>`,
            `<span>Amount (₹)</span>`,
            `<input class="inp" id="ie_a" type="number" inputmode="decimal" min="0" step="0.01" value="${r.amt}">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Date</span>`,
            `<input class="inp" id="ie_d" type="date" value="${r.date}" max="${addDays(TODAY_KEY, 365)}">`,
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
            `<select class="inp" id="ie_c">${importCatOptions(r)}</select>`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
        `<p class="hint">The original statement text is kept: ${escapeHtml(r.cap || '')}</p>`,
    ].join('');
}

actions.impEdit = (d) => {
    const r = importState.parsed.find((x) => x.i == +d.i);
    if (!r) return;
    sheet({
        title: 'Edit transaction',
        ok: 'Save',
        body: importEditBody(r),
        mount(sb) {
            const t = sb.querySelector('#ie_t');
            const c = sb.querySelector('#ie_c');
            if (t && c)
                t.onchange = () => {
                    const L = t.value == 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
                    c.innerHTML = L.map((x) => `<option>${x}</option>`).join('');
                };
        },
        onOk(sb) {
            const mer = fieldValue(sb, '#ie_m').trim();
            const amt = Math.round(+fieldValue(sb, '#ie_a'));
            const date = fieldValue(sb, '#ie_d');
            const type = fieldValue(sb, '#ie_t');
            const cat = fieldValue(sb, '#ie_c');
            const e = transactionError({ type, amt, date, mer });
            if (e) return showFormError(sb, e);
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

fieldHandlers.impMap = (el) => {
    importState.map[el.dataset.k] = +el.value;
};

fieldHandlers.impAcct = (el) => {
    importState.acct = el.value;
};

fieldHandlers.impCat = (el) => {
    const r = importState.parsed.find((x) => x.i == +el.dataset.i);
    r.cat = el.value;
    r.review = false;
    r.by = 'Chosen by you';
    el.style.color = 'var(--acc)';
};

actions.impInc = (d, el) => {
    importState.parsed.find((x) => x.i == +d.i).inc = el.checked;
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
function importedTxn(r) {
    return {
        id: generateId('t'),
        type: r.type,
        amt: r.amt,
        mer: r.mer,
        cat: r.cat,
        sub: r.sub || autoSubcategory(r.mer, r.cat),
        acct: importState.acct,
        to: '',
        method: r.method,
        date: r.date,
        time: '12:00',
        tags: r.review ? ['review'] : [],
        note: 'Imported from ' + importState.file.name,
        ref: r.ref,
        src: 'import',
        fp: r.fp,
        cap: r.cap || '',
    };
}

actions.impGo = () => {
    const P = importState.parsed;
    const go = P.filter(
        (r) => r.inc && !transactionError({ type: r.type, amt: r.amt, date: r.date, mer: r.mer }),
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
        dup: P.filter((r) => r.st == 'dup' || (r.st == 'maybe' && !r.inc)).length,
        review: go.filter((r) => r.review).length,
        fail: P.filter((r) => r.st == 'fail').length,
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
