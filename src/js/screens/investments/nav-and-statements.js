/**
 * Mutual funds: NAV updates and statement import
 *
 * Manual NAV entry and the consolidated-statement import sheet.
 */

actions.navRefresh = () => {
    const before = mutualFundSummary().val;
    const R = Math.random;
    FUND_DEFINITIONS.filter((f) => !f.custom).forEach((f) => {
        appState.mf.nav[f.id] = +(
            appState.mf.nav[f.id] *
            (1 + (R() + R() + R() - 1.5) * 0.012)
        ).toFixed(4);
    });
    const d = new Date();
    appState.mf.navAt =
        relativeDayLabel(TODAY_KEY) + ', ' + d.getHours() + ':' + padTwoDigits(d.getMinutes());
    saveState();
    rerender();
    const ch = mutualFundSummary().val - before;
    toast(
        `NAVs refreshed (simulated) · ${ch >= 0 ? '+' : '−'}₹${formatNumber(Math.abs(ch))} today`,
        null,
        'refresh-cw',
    );
};

/** Sheet body for entering NAVs: one number field per fund and the "as of" date. */
function navUpdateBody(fs) {
    const fields = fs
        .map((f) =>
            [
                `<label>`,
                `<span>${escapeHtml(f.name)}</span>`,
                `<input data-nv="${f.id}" type="number" step="0.0001" inputmode="decimal" value="${appState.mf.nav[f.id] || ''}">`,
                `</label>`,
            ].join(''),
        )
        .join('');
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">${fields}`,
        [
            `<label>`,
            `<span>NAV as of</span>`,
            `<input id="nvd" type="date" value="${TODAY_KEY}" max="${TODAY_KEY}">`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
        [
            `<p`,
            ` class="hint">Enter each fund’s latest NAV from Groww. Finora uses exactly what you enter and never fetches prices.</p>`,
        ].join(''),
    ].join('');
}

actions.navUpdate = () => {
    const fs = visibleFunds().filter(
        (f) =>
            fundHoldings(f.id).units > 0 || (appState.sips || []).some((sip) => sip.fund == f.id),
    );
    if (!fs.length) {
        toast('Add a fund first');
        return;
    }
    sheet({
        title: 'Update NAVs',
        ok: 'Save',
        body: navUpdateBody(fs),
        onOk(sheetBody) {
            const ins = [...sheetBody.querySelectorAll('[data-nv]')];
            if (ins.some((i) => i.value !== '' && !(+i.value > 0)))
                return showFormError(sheetBody, 'A NAV must be a number above 0.');
            const before = mutualFundSummary().val;
            ins.forEach((i) => {
                if (i.value !== '') appState.mf.nav[i.dataset.nv] = +(+i.value).toFixed(4);
            });
            appState.mf.navDate = fieldValue(sheetBody, '#nvd') || TODAY_KEY;
            appState.mf.navAt = dateLabel(appState.mf.navDate);
            logAudit('Updated NAVs', fs.length + ' funds');
            saveState();
            rerender();
            const ch = mutualFundSummary().val - before;
            toast('NAVs saved · value ' + (ch >= 0 ? '+' : '−') + '₹' + formatNumber(Math.abs(ch)));
        },
    });
};

/** Sheet body for the (demo-only) CAS import: the sample file and what the import does. */
function casImportBody() {
    return [
        [
            `<div class="drop" data-act="casRun">`,
            iconSvg('file-text'),
            `<div style="font-weight:600;color:var(--ink);margin-top:6px">CAS_${CURRENT_MONTH_KEY.replace('-', '')}_CAMS.pdf</div>`,
        ].join(''),
        `<div class="small">Sample statement · password-protected</div></div>`,
        [
            `<p class="hint"`,
            ` style="margin-top:12px">Request a CAS from CAMS or MF Central; you set its password. Finora matches each fund by name, replaces estimated SIP units with exact units and adds any lump sums or redemptions it finds.</p>`,
        ].join(''),
        `<button class="btn" data-act="casRun">${iconSvg('file-up')} Import sample CAS</button>`,
    ].join('');
}

actions.casImport = () => {
    sheet({
        title: 'Import CAS',
        body: casImportBody(),
    });
};

actions.casRun = () => {
    const done = appState.mf.lastCas == TODAY_KEY;
    closeSheet();
    if (done) {
        confirmDialog(
            'Already imported',
            'This CAS (same file fingerprint) was imported today. Nothing new to add.',
            'OK',
            false,
            '',
        );
        return;
    }
    appState.mf.lastCas = TODAY_KEY;
    logAudit('Imported CAS', '3 funds matched; units reconciled');
    saveState();
    rerender();
    toast('CAS imported · 3 funds matched · units now exact', null, 'file-check');
};
