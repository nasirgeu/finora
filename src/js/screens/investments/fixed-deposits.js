/**
 * Fixed deposits
 *
 * FD list, calculator and the form that records money leaving the bank.
 */

/** Card with the FD totals (value, principal, interest so far) and a bar split by bank. */
function fdSummaryCard(f, banks) {
    const split = stackBar(
        Object.entries(banks).map(([b, v], i) => ({ label: b, val: v, col: CHART_PALETTE[i + 2] })),
    );
    return [
        [
            `<div class="card">`,
            `<div class="g2">`,
            `<div>`,
            `<div class="tiny sub">Current value</div>`,
            `<div class="big num">${formatMoney(f.val)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div style="text-align:right">`,
            `<div class="tiny sub">Principal</div>`,
            `<div class="mid2 num">${formatMoney(f.inv)}</div>`,
        ].join(''),
        `<div class="small pos">${formatMoneyShort(f.val - f.inv, { plus: true })} interest so far</div></div></div>`,
        `<div style="margin-top:12px">${split}</div></div>`,
    ].join('');
}

/** One row of the maturity calendar: bank, rate and tenure, maturity date, value now and at maturity. */
function fdMaturityRow(x) {
    const tenure = (x.months / 12).toFixed(1).replace('.0', '');
    const when =
        x.left >= 0
            ? 'Matures ' + dateLabel(x.mat) + ' · in ' + x.left + ' days'
            : 'Matured ' + dateLabel(x.mat);
    return listItem({
        icon: actionChip('piggy-bank', '#3E9B5B'),
        t1: escapeHtml(x.bank) + ' · ' + x.rate + '% · ' + tenure + ' yrs',
        t2: when + ' · ' + x.type + (x.remind ? ' · reminder on' : ''),
        rt: `<span class="num">${formatMoney(x.val)}</span>`,
        rt2: '→ ' + formatMoney(x.matAmt),
        act: 'editFd',
        ds: `data-id="${x.id}"`,
    });
}

/** The "Maturity calendar" heading and list, soonest maturity first. */
function fdMaturityList(f) {
    const rows = f.h
        .slice()
        .sort((a, b) => a.mat.localeCompare(b.mat))
        .map(fdMaturityRow);
    return `<div class="sh">Maturity calendar</div><div class="list">${rows.join('')}</div>`;
}

/** Summary card and maturity calendar, joined with a newline and a space as the old template did. */
function fdHoldings(f, banks) {
    return [fdSummaryCard(f, banks), fdMaturityList(f)].join('\n ');
}

/** What the screen shows when there are no deposits. */
function fdEmptyState() {
    return (
        emptyView(
            'piggy-bank',
            'No fixed deposits yet',
            'Add an FD to track its maturity date and value.',
        ) + `<button class="btn" data-act="addFd">${iconSvg('plus')} Add a fixed deposit</button>`
    );
}

/** The interest calculator: principal, rate and months inputs and the result area (see fieldHandlers.fdc). */
function fdCalculatorCard() {
    return [
        `<div class="sh">Interest calculator</div><div class="card"><div class="g3">`,
        `<input class="inp box" id="cp" type="number" value="100000" aria-label="Principal" data-in="fdc">`,
        [
            `<input class="inp box" id="cr" type="number" step="0.05" value="7.1" aria-label="Rate %"`,
            ` data-in="fdc">`,
        ].join(''),
        `<input class="inp box" id="cm" type="number" value="36" aria-label="Months" data-in="fdc"></div>`,
        [
            `<div class="tiny sub" style="display:flex;justify-content:space-around;margin-top:4px">`,
            `<span>Principal ₹</span>`,
            `<span>Rate %</span>`,
            `<span>Months</span>`,
            `</div>`,
        ].join(''),
        `<div id="fdout" style="margin-top:10px"></div></div>`,
    ].join('');
}

/** Footnote under the calculator about compounding and tax. */
function fdTaxHint() {
    return [
        `<p`,
        ` class="hint">Values use quarterly compounding (cumulative FDs). Interest is taxable at your slab rate; banks deduct TDS above the threshold.</p>`,
    ].join('');
}

screens.fd = () => {
    const f = fdSummary();
    const banks = {};
    f.h.forEach((x) => (banks[x.bank] = (banks[x.bank] || 0) + x.val));
    return {
        title: 'Fixed deposits',
        right: `<button class="nbtn" data-act="addFd" aria-label="Add FD">${iconSvg('plus')}</button>`,
        // The three parts are joined with a newline and a space, exactly as the old single template did.
        body: [
            f.h.length ? fdHoldings(f, banks) : fdEmptyState(),
            fdCalculatorCard(),
            fdTaxHint(),
        ].join('\n '),
        mount(element) {
            fieldHandlers.fdc();
        },
    };
};

fieldHandlers.fdc = () => {
    const p = +document.getElementById('cp').value;
    const r = +document.getElementById('cr').value;
    const m = +document.getElementById('cm').value;
    const o = document.getElementById('fdout');
    if (!(p > 0 && r > 0 && m > 0)) {
        o.innerHTML = '<div class="err">Enter principal, rate and months.</div>';
        return;
    }
    const mat = p * (1 + r / 400) ** ((4 * m) / 12);
    o.innerHTML = [
        `<div class="row"><span>Maturity amount</span><b class="num">${formatMoney(mat, { show: true })}</b></div>`,
        [
            `<div class="row">`,
            `<span>Interest earned</span>`,
            `<b class="num pos">${formatMoney(mat - p, { show: true })}</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row">`,
            `<span>Effective annual yield</span>`,
            `<b>${formatPercent(((1 + r / 400) ** 4 - 1) * 100, 2)}</b>`,
            `</div>`,
        ].join(''),
    ].join('');
};

/** Blank FD used by "Add fixed deposit". */
function fdDraft() {
    return {
        bank: '',
        P: '',
        rate: 7,
        start: TODAY_KEY,
        months: 12,
        comp: 4,
        type: 'Cumulative',
        acct: defaultAccountId(),
    };
}

/** Sheet body for adding or editing an FD; a new FD can also record the money leaving the bank. */
function fdFormBody(fixedDeposit, isNew) {
    const accounts = accountOptions(fixedDeposit.acct);
    const types = ['Cumulative', 'Quarterly payout', 'Monthly payout']
        .map((t) => `<option ${t == fixedDeposit.type ? 'selected' : ''}>${t}</option>`)
        .join('');
    const record = isNew
        ? [
              `<label>`,
              `<span>Record the money leaving this account</span>`,
              `<span class="grow">`,
              `</span>`,
              `<span class="tg">`,
              `<input type="checkbox" id="fdbk" checked>`,
              `<i>`,
              `</i>`,
              `</span>`,
              `</label>`,
          ].join('')
        : '';
    const remove = isNew
        ? ''
        : `<button class="btn danger" data-act="delFd" data-id="${fixedDeposit.id}">Delete deposit</button>`;
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
        `<label><span>Bank</span><input id="fb" value="${escapeHtml(fixedDeposit.bank)}" placeholder="SBI"></label>`,
        `<label><span>Principal ₹</span><input id="fp" type="number" value="${fixedDeposit.P}"></label>`,
        [
            `<label>`,
            `<span>Rate % p.a.</span>`,
            `<input id="fr" type="number" step="0.05" value="${fixedDeposit.rate}">`,
            `</label>`,
        ].join(''),
        `<label><span>Start date</span><input id="fs" type="date" value="${fixedDeposit.start}"></label>`,
        `<label><span>Tenure (months)</span><input id="fmo" type="number" value="${fixedDeposit.months}"></label>`,
        `<label><span>Opened from</span><select id="fac">${accounts}</select></label>${record}`,
        [
            `<label>`,
            `<span>Renewal reminder</span>`,
            `<span class="grow">`,
            `</span>`,
            `<span class="tg">`,
            `<input type="checkbox" id="frm" ${fixedDeposit.remind !== false ? 'checked' : ''}>`,
            `<i>`,
            `</i>`,
            `</span>`,
            `</label>`,
        ].join(''),
        `<label><span>Interest type</span><select id="fty">${types}</select></label>`,
        `</div></div>${remove}`,
    ].join('');
}

/** Reads the FD sheet's fields into a deposit record. */
function fdFromSheet(sheetBody) {
    return {
        bank: fieldValue(sheetBody, '#fb'),
        P: +fieldValue(sheetBody, '#fp'),
        rate: +fieldValue(sheetBody, '#fr'),
        start: fieldValue(sheetBody, '#fs'),
        months: +fieldValue(sheetBody, '#fmo'),
        type: fieldValue(sheetBody, '#fty'),
        comp: 4,
        acct: fieldValue(sheetBody, '#fac') || defaultAccountId(),
        remind: sheetBody.querySelector('#frm').checked,
    };
}

/** The first thing wrong with a deposit, or '' when it can be saved. */
function fdError(fixedDeposit) {
    if (!fixedDeposit.bank) return 'Enter the bank name.';
    if (!(fixedDeposit.P > 0)) return 'Enter the principal.';
    if (!(fixedDeposit.rate > 0 && fixedDeposit.rate < 20))
        return 'Enter a rate between 0 and 20%.';
    if (!(fixedDeposit.months > 0)) return 'Enter the tenure in months.';
    return '';
}

/** Records the principal leaving the bank as a transfer into the new FD. */
function recordFdTransfer(o, nf) {
    const t = {
        id: generateId('t'),
        type: 'transfer',
        amt: Math.round(o.P),
        mer: o.bank + ' fixed deposit',
        cat: 'Investment',
        sub: '',
        acct: o.acct,
        to: 'fd:' + nf.id,
        method: 'Bank transfer',
        date: o.start,
        time: '09:00',
        tags: [],
        note: '',
        ref: '',
        src: 'manual',
    };
    t.fp = fingerprintOf(t);
    appState.txns.push(t);
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
}

/** Adds a new FD and, if the box is ticked and the account exists, the transfer out of the bank. */
function addFdFromSheet(sheetBody, o) {
    const nf = { id: generateId('f'), ...o };
    appState.fds.push(nf);
    const bk = sheetBody.querySelector('#fdbk');
    if (bk && bk.checked && findById(appState.accounts, o.acct)) recordFdTransfer(o, nf);
}

function fdForm(x) {
    const isNew = !x;
    x = x || fdDraft();
    sheet({
        title: isNew ? 'Add fixed deposit' : 'Edit fixed deposit',
        ok: 'Save',
        body: fdFormBody(x, isNew),
        onOk(sheetBody) {
            const o = fdFromSheet(sheetBody);
            const error = fdError(o);
            if (error) return showFormError(sheetBody, error);
            if (isNew) addFdFromSheet(sheetBody, o);
            else Object.assign(findById(appState.fds, x.id), o);
            logAudit(isNew ? 'Added FD' : 'Edited FD', o.bank + ' ' + o.P);
            saveState();
            rerender();
            toast('Deposit saved · matures ' + dateLabel(fdMaturity(o)));
        },
    });
}

actions.addFd = () => {
    if (openSheets.length) closeSheet();
    fdForm();
};

actions.editFd = (dataset) => fdForm(findById(appState.fds, dataset.id));

actions.delFd = async (dataset) => {
    if (
        !(await confirmDialog(
            'Delete deposit?',
            'It will be removed from your net worth.',
            'Delete',
            true,
        ))
    )
        return;
    appState.fds = appState.fds.filter((fixedDeposit) => fixedDeposit.id != dataset.id);
    saveState();
    closeSheet();
    rerender();
    toast('Deposit deleted');
};
