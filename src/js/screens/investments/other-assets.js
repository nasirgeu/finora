/**
 * Other assets and liabilities
 *
 * NPS, property and other manual items.
 */

actions.addOther = () => {
    if (openSheets.length) closeSheet();
    otherForm('asset');
};

/** Cost and "since" fields, shown for assets only (a debt has just an outstanding amount). */
function otherAssetFields(x) {
    return [
        [
            `<label>`,
            `<span>Cost ₹</span>`,
            `<input id="oc" type="number" value="${x.cost || ''}" placeholder="Optional">`,
            `</label>`,
        ].join(''),
        `<label><span>Since</span><input id="odt" type="date" value="${x.date || TODAY_KEY}" max="${TODAY_KEY}"></label>`,
    ].join('');
}

/** Warning that tracked accounts, loans and cards must not be added a second time. */
function otherDoubleCountNote(kind) {
    return noteBox(
        kind === 'asset'
            ? 'Don’t add a bank account or fund that Finora already tracks — it would be counted twice.'
            : 'Don’t add loans or cards already tracked in Loans or Credit cards.',
        'copy-x',
    );
}

/** Sheet body for adding or editing a manual asset or debt. */
function otherFormBody(kind, x, isNew, types) {
    const typeOptions = types
        .map((t) => `<option ${t == x.type ? 'selected' : ''}>${t}</option>`)
        .join('');
    const assetFields = kind === 'asset' ? otherAssetFields(x) : '';
    const remove = isNew
        ? ''
        : `<button class="btn danger" data-act="delOther" data-k="${kind}" data-id="${x.id}">Delete</button>`;
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
        `<label><span>Type</span><select id="ot">${typeOptions}</select></label>`,
        `<label><span>Name</span><input id="on" value="${escapeHtml(x.name)}"></label>`,
        [
            `<label>`,
            `<span>`,
            kind === 'asset' ? 'Current value' : 'Outstanding',
            ` ₹</span>`,
            `<input id="ov" type="number" value="${x.val}">`,
            `</label>`,
        ].join(''),
        `${assetFields}</div></div>${otherDoubleCountNote(kind)}${remove}`,
    ].join('');
}

function otherForm(kind, x) {
    const isNew = !x;
    const L = kind === 'asset' ? appState.otherAssets : appState.otherLiabs;
    x = x || {
        name: '',
        type: kind === 'asset' ? 'NPS' : 'Personal debt',
        val: '',
        cost: '',
        inv: kind === 'asset',
    };
    const types =
        kind === 'asset'
            ? ['NPS', 'Bonds', 'Real estate', 'Vehicle', 'Crypto', 'Other']
            : ['Personal debt', 'Bike loan', 'Home loan', 'Other'];
    sheet({
        title: (isNew ? 'Add ' : 'Edit ') + (kind === 'asset' ? 'asset' : 'debt'),
        ok: 'Save',
        body: otherFormBody(kind, x, isNew, types),
        onOk(sheetBody) {
            const o = {
                type: fieldValue(sheetBody, '#ot'),
                name: fieldValue(sheetBody, '#on'),
                val: +fieldValue(sheetBody, '#ov'),
                cost: +(fieldValue(sheetBody, '#oc') || 0),
                date: fieldValue(sheetBody, '#odt') || TODAY_KEY,
                inv: kind === 'asset' && fieldValue(sheetBody, '#ot') !== 'Vehicle',
            };
            if (!o.name) return showFormError(sheetBody, 'Enter a name.');
            if (!(o.val >= 0)) return showFormError(sheetBody, 'Enter the amount.');
            const dup = [...appState.accounts, ...appState.loans, ...appState.cards].find(
                (a) => normaliseMerchant(a.name) == normaliseMerchant(o.name),
            );
            if (dup)
                return showFormError(
                    sheetBody,
                    '“' + o.name + '” is already tracked. Adding it again would double-count it.',
                );
            if (isNew) L.push({ id: generateId('o'), ...o });
            else Object.assign(findById(L, x.id), o);
            saveState();
            rerender();
            toast('Saved');
        },
    });
}

actions.delOther = (dataset) => {
    if (dataset.k === 'asset')
        appState.otherAssets = appState.otherAssets.filter(
            (otherAsset) => otherAsset.id != dataset.id,
        );
    else
        appState.otherLiabs = appState.otherLiabs.filter(
            (otherLiability) => otherLiability.id != dataset.id,
        );
    saveState();
    closeSheet();
    rerender();
    toast('Deleted');
};
