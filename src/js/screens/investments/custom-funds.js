/**
 * Custom funds
 *
 * Funds the owner adds by hand with units, invested amount and NAV.
 */

/** Sheet body for adding or editing a fund by hand: name, category, units, amount, NAV and date. */
function fundFormBody(c, isNew) {
    const remove = isNew
        ? ''
        : `<button class="btn danger" data-act="delFund" data-id="${c.id}">Delete fund</button>`;
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
        `<label><span>Fund name</span><input id="cfn" value="${escapeHtml(c.name)}"></label>`,
        [
            `<label>`,
            `<span>Category</span>`,
            `<input id="cfc" value="${escapeHtml(c.cat)}" placeholder="Small cap, Liquid…">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Units held</span>`,
            `<input id="cfu" type="number" inputmode="decimal" value="${c.units}">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Amount invested ₹</span>`,
            `<input id="cfi" type="number" inputmode="numeric" value="${c.inv}">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Current NAV ₹</span>`,
            `<input id="cfv" type="number" inputmode="decimal" value="${c.nav}">`,
            `</label>`,
        ].join(''),
        `<label><span>Held since</span><input id="cfd" type="date" value="${c.since}"></label>`,
        `</div></div>${remove}`,
    ].join('');
}

function fundForm(c) {
    const isNew = !c;
    c = c || { name: '', cat: 'Other', amc: '', units: '', inv: '', nav: '', since: TODAY_KEY };
    if (!isNew) c = { ...c, nav: appState.mf.nav[c.id] };
    sheet({
        title: isNew ? 'Add your fund' : 'Edit fund',
        ok: 'Save',
        body: fundFormBody(c, isNew),
        onOk(sb) {
            const name = fieldValue(sb, '#cfn').trim();
            const u = +fieldValue(sb, '#cfu');
            const inv = Math.round(+fieldValue(sb, '#cfi'));
            const nav = +fieldValue(sb, '#cfv');
            const since = fieldValue(sb, '#cfd') || TODAY_KEY;
            if (!name) return showFormError(sb, 'Enter the fund name.');
            if (!(u > 0)) return showFormError(sb, 'Enter the units you hold.');
            if (!(inv > 0)) return showFormError(sb, 'Enter the amount invested.');
            if (!(nav > 0)) return showFormError(sb, 'Enter today’s NAV.');
            if (!isValidDate(since)) return showFormError(sb, 'Enter a valid date.');
            appState.cfunds = appState.cfunds || [];
            const o = { name, cat: fieldValue(sb, '#cfc').trim() || 'Other', units: u, inv, since };
            if (isNew) {
                const id = generateId('cf');
                appState.cfunds.push({
                    id,
                    ...o,
                    col: ['#635BFF', '#3A7BD5', '#E0673A', '#3E9B5B', '#C2872B'][
                        appState.cfunds.length % 5
                    ],
                });
                appState.mf.nav[id] = nav;
            } else {
                Object.assign(findById(appState.cfunds, c.id), o);
                appState.mf.nav[c.id] = nav;
            }
            appState.mf.navAt = relativeDayLabel(TODAY_KEY);
            syncFunds();
            logAudit(isNew ? 'Added fund' : 'Edited fund', name);
            saveState();
            rerender();
            toast('Fund saved');
        },
    });
}

actions.addFund = () => {
    if (openSheets.length) closeSheet();
    fundForm();
};

actions.editFund = (d) => fundForm(findById(appState.cfunds, d.id));

actions.delFund = async (d) => {
    const customFund = findById(appState.cfunds, d.id);
    if (
        !customFund ||
        !(await confirmDialog(
            'Delete fund?',
            customFund.name +
                ' and its holding will be removed from Finora. SIPs and purchases linked to it stay in your transactions.',
            'Delete',
            true,
        ))
    )
        return;
    appState.cfunds = appState.cfunds.filter((customFund) => customFund.id != d.id);
    appState.sips = appState.sips.filter((sip) => sip.fund != d.id);
    delete appState.mf.nav[d.id];
    syncFunds();
    closeSheet();
    logAudit('Deleted fund', customFund.name);
    saveState();
    rerender();
    toast('Fund deleted');
};
