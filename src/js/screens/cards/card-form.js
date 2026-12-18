/**
 * Credit card form
 *
 * Add / edit a card.
 */

/** Options for the day-of-month pickers (1st to 28th) with one selected. */
function dayOptions(selected) {
    return Array.from(
        { length: 28 },
        (_, i) =>
            `<option value="${i + 1}" ${i + 1 == selected ? 'selected' : ''}>${i + 1}${ordinalSuffix(i + 1)}</option>`,
    ).join('');
}

/** Sheet body for adding or editing a card: details, billing and due dates, fee, rewards, benefits. */
function cardFormBody(c, isNew) {
    const footer = isNew
        ? ''
        : appState.txns.some((transaction) => transaction.acct == c.id || transaction.to == c.id)
          ? '<p class="hint">This card has transactions, so it can’t be deleted.</p>'
          : `<button class="btn danger" data-act="delCard" data-id="${c.id}">Delete card</button>`;
    // The three field groups are joined with a newline and a space, exactly as the old single template did.
    return [
        [
            `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
            [
                `<label>`,
                `<span>Card name</span>`,
                `<input id="cn" value="${escapeHtml(c.name)}" placeholder="SBI SimplyCLICK">`,
                `</label>`,
            ].join(''),
            `<label><span>Bank</span><input id="cb" value="${escapeHtml(c.bank)}"></label>`,
            [
                `<label>`,
                `<span>Last 4 digits</span>`,
                `<input id="cl" maxlength="4" inputmode="numeric" value="${escapeHtml(c.last)}">`,
                `</label>`,
            ].join(''),
            [
                `<label>`,
                `<span>Credit limit ₹</span>`,
                `<input id="clim" type="number" value="${c.limit}">`,
                `</label>`,
                `</div>`,
            ].join(''),
        ].join(''),
        [
            [
                `<div class="fl">`,
                `<label>`,
                `<span>Billing date</span>`,
                `<select id="cbd">${dayOptions(c.bill)}</select>`,
                `</label>`,
            ].join(''),
            `<label><span>Due date</span><select id="cdd">${dayOptions(c.due)}</select></label></div>`,
        ].join(''),
        [
            [
                `<div class="fl">`,
                `<label>`,
                `<span>Annual fee ₹</span>`,
                `<input id="cf" type="number" value="${c.fee}">`,
                `</label>`,
            ].join(''),
            [
                `<label>`,
                `<span>Fee waived at spend ₹</span>`,
                `<input id="cw" type="number" value="${c.waive || ''}" placeholder="Optional">`,
                `</label>`,
            ].join(''),
            [
                `<label>`,
                `<span>Reward / cashback %</span>`,
                `<input id="cr2" type="number" step="0.1" value="${(c.rate * 100).toFixed(1)}">`,
                `</label>`,
            ].join(''),
            [
                `<label style="align-items:flex-start">`,
                `<span style="padding-top:13px">Benefits</span>`,
                `<textarea id="cbn">${escapeHtml(c.benefits)}</textarea>`,
                `</label>`,
                `</div>`,
                `</div>`,
                `${footer}`,
            ].join(''),
        ].join(''),
    ].join('\n ');
}

function cardForm(c) {
    const isNew = !c;
    c = c || {
        name: '',
        bank: '',
        last: '',
        limit: '',
        bill: 1,
        due: 15,
        fee: 0,
        waive: 0,
        rate: 0.01,
        benefits: '',
        color: '#1b3a6b',
    };
    sheet({
        title: isNew ? 'Add credit card' : 'Edit card',
        ok: 'Save',
        body: cardFormBody(c, isNew),
        onOk(sheetBody) {
            const o = {
                name: fieldValue(sheetBody, '#cn'),
                bank: fieldValue(sheetBody, '#cb'),
                last: fieldValue(sheetBody, '#cl'),
                limit: +fieldValue(sheetBody, '#clim'),
                bill: +fieldValue(sheetBody, '#cbd'),
                due: +fieldValue(sheetBody, '#cdd'),
                fee: +fieldValue(sheetBody, '#cf') || 0,
                waive: +fieldValue(sheetBody, '#cw') || 0,
                rate: (+fieldValue(sheetBody, '#cr2') || 0) / 100,
                benefits: fieldValue(sheetBody, '#cbn'),
            };
            if (!o.name || !o.bank)
                return showFormError(sheetBody, 'Enter the card name and bank.');
            if (!(o.limit > 0)) return showFormError(sheetBody, 'Enter the credit limit.');
            if (isNew)
                appState.cards.push({
                    id: generateId('c'),
                    ...o,
                    open: 0,
                    color: CHART_PALETTE[appState.cards.length % CHART_PALETTE.length],
                });
            else Object.assign(findById(appState.cards, c.id), o);
            logAudit(isNew ? 'Added card' : 'Edited card', o.name);
            saveState();
            rerender();
            toast('Card saved');
        },
    });
}

actions.addCard = () => {
    if (openSheets.length) closeSheet();
    cardForm();
};

actions.editCard = (dataset) => cardForm(findById(appState.cards, dataset.id));

actions.delCard = async (dataset) => {
    if (!(await confirmDialog('Delete card?', '', 'Delete', true))) return;
    appState.cards = appState.cards.filter((card) => card.id != dataset.id);
    saveState();
    closeSheet();
    rerender();
    toast('Card deleted');
};
