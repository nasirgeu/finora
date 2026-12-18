/**
 * Income and payslip forms
 *
 * Forms and handlers to add recurring income, one-off income and payslips, and to edit or
 * delete a payslip.
 */

actions.addRecInc = () =>
    recForm(
        {
            name: '',
            cat: 'Rental income',
            amt: '',
            day: 5,
            method: 'Bank transfer',
            acct: defaultAccountId(),
            freq: 'Monthly',
            type: 'income',
        },
        true,
    );

actions.addIncome = () =>
    txForm(
        {
            type: 'income',
            amt: '',
            mer: '',
            cat: 'Freelance',
            acct: defaultAccountId(),
            method: 'Bank transfer',
            date: TODAY_KEY,
            time: '12:00',
            tags: [],
            note: '',
        },
        'Add income',
    );

actions.addSal = () => salaryForm();

actions.editSal = (dataset) => salaryForm(findById(appState.sal, dataset.id));

const SALARY_FIELDS = [
    ['basic', 'Basic'],
    ['hra', 'HRA'],
    ['special', 'Special allowance'],
    ['other', 'Other allowances'],
    ['pf', 'Employee PF'],
    ['tds', 'TDS'],
    ['pt', 'Professional tax'],
    ['od', 'Other deductions'],
    ['ctc', 'CTC (annual)'],
];

function salaryField([k, l], x) {
    return [
        `<label>`,
        `<span>${l}</span>`,
        `<input data-f="${k}" type="number" inputmode="numeric" value="${x[k] || 0}">`,
        `</label>`,
    ].join('');
}

/** Sheet body for a payslip: month, earnings, deductions, CTC, a live total and (new) the credit option. */
function salaryFormBody(payslip, isNew) {
    const earnings = SALARY_FIELDS.slice(0, 4)
        .map((f) => salaryField(f, payslip))
        .join('');
    const deductions = SALARY_FIELDS.slice(4, 8)
        .map((f) => salaryField(f, payslip))
        .join('');
    // The two halves are joined with a newline and a space, exactly as the old single template did.
    return [
        [
            [
                `<div class="err" style="display:none">`,
                `</div>`,
                `<div class="form">`,
                `<div class="fl">`,
                `<label>`,
                `<span>Month</span>`,
                `<input id="sm" type="month" value="${payslip.m}" ${isNew ? '' : 'disabled'}>`,
                `</label>`,
                `</div>`,
            ].join(''),
            `<div class="fl">${earnings}</div><div class="fl">${deductions}</div>`,
            [
                `<div class="fl">`,
                `<label>`,
                `<span>CTC (annual)</span>`,
                `<input data-f="ctc" type="number" value="${payslip.ctc || 0}">`,
                `</label>`,
                `</div>`,
                `</div>`,
            ].join(''),
        ].join(''),
        [
            `<div class="card" id="sumc">`,
            `</div>`,
            isNew
                ? salaryCreditOption()
                : `<button class="btn danger" data-act="delSal" data-id="${payslip.id}">Delete this month</button>`,
        ].join(''),
    ].join('\n ');
}

/** For a new payslip: a switch to also add the salary credit, and the account it goes to. */
function salaryCreditOption() {
    const banksFirst = appState.accounts
        .filter((account) => account.kind !== 'Cash')
        .concat(appState.accounts.filter((account) => account.kind === 'Cash'));
    const accounts = accountOptions(defaultAccountId(), banksFirst);
    return [
        [
            `<div class="list">`,
            `<div class="li noic">`,
            `<div class="mid">`,
            `<div class="t1">Also add salary credit</div>`,
            `<div class="t2">Income transaction on the 1st</div>`,
            `</div>`,
        ].join(''),
        `<span class="tg"><input type="checkbox" id="scr" checked><i></i></span></div></div>`,
        [
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Credit to account</span>`,
            `<select id="sac">${accounts}</select>`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Keeps the Gross / Deductions / Net card in step with the numbers typed into the payslip fields. */
function salaryFormMount(sheetBody) {
    const upd = () => {
        const v = {};
        sheetBody.querySelectorAll('[data-f]').forEach((i) => (v[i.dataset.f] = +i.value || 0));
        sheetBody.querySelector('#sumc').innerHTML = [
            `<div class="row"><span>Gross</span><b class="num">${formatMoney(salaryGross(v), { show: true })}</b></div>`,
            [
                `<div class="row">`,
                `<span>Deductions</span>`,
                `<b class="num neg">${formatMoney(v.pf + v.tds + v.pt + v.od, { show: true })}</b>`,
                `</div>`,
            ].join(''),
            `<div class="row"><b>Net salary</b><b class="num pos">${formatMoney(salaryNet(v), { show: true })}</b></div>`,
        ].join('');
    };
    sheetBody.addEventListener('input', upd);
    upd();
}

/** Adds a new payslip and, if asked, its income transaction on the 1st of the month. */
function addPayslip(m, v, sheetBody) {
    const r = { id: 'sal' + m, m, ...v };
    appState.sal.push(r);
    appState.sal.sort((a, b) => a.m.localeCompare(b.m));
    if (
        sheetBody.querySelector('#scr').checked &&
        !appState.txns.some((transaction) => transaction.sal == m)
    ) {
        const t = {
            id: generateId('t'),
            type: 'income',
            amt: salaryNet(r),
            mer: 'Northwind Technologies · Salary',
            cat: 'Salary',
            acct: fieldValue(sheetBody, '#sac') || defaultAccountId(),
            to: '',
            method: 'Bank transfer',
            date: dateInMonth(m, 1),
            time: '09:12',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
            sal: m,
        };
        t.fp = fingerprintOf(t);
        appState.txns.unshift(t);
        appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    }
}

/** Saves edits to a payslip and updates the amount of its linked salary credit. */
function editPayslip(x, v) {
    Object.assign(findById(appState.sal, x.id), v);
    const transaction = appState.txns.find((transaction) => transaction.sal == x.m);
    if (transaction) {
        transaction.amt = salaryNet(v);
        transaction.fp = fingerprintOf(transaction);
    }
}

function salaryForm(x) {
    const isNew = !x;
    const last = appState.sal[appState.sal.length - 1];
    x = x || {
        ...last,
        id: null,
        m: appState.sal.some((payslip) => payslip.m == CURRENT_MONTH_KEY)
            ? addMonths(CURRENT_MONTH_KEY, 1)
            : CURRENT_MONTH_KEY,
    };
    sheet({
        title: isNew ? 'Record salary' : 'Edit salary · ' + monthLabel(x.m),
        ok: 'Save',
        full: true,
        body: salaryFormBody(x, isNew),
        mount: salaryFormMount,
        onOk(sheetBody) {
            const m = isNew ? fieldValue(sheetBody, '#sm') : x.m;
            if (!m) return showFormError(sheetBody, 'Choose the month.');
            if (isNew && appState.sal.some((payslip) => payslip.m == m))
                return showFormError(
                    sheetBody,
                    `Salary for ${monthLabelLong(m)} is already recorded. Open it from the history to edit instead.`,
                );
            const v = {};
            sheetBody
                .querySelectorAll('[data-f]')
                .forEach((i) => (v[i.dataset.f] = Math.max(0, +i.value || 0)));
            if (salaryGross(v) <= 0)
                return showFormError(sheetBody, 'Enter at least the basic salary.');
            if (salaryNet(v) <= 0)
                return showFormError(sheetBody, 'Deductions can’t be more than gross salary.');
            if (isNew) addPayslip(m, v, sheetBody);
            else editPayslip(x, v);
            logAudit(
                isNew ? 'Recorded salary' : 'Edited salary',
                monthLabel(m) + ' net ' + salaryNet(v),
            );
            saveState();
            rerender();
            toast('Salary saved for ' + monthLabelLong(m));
        },
    });
}

actions.delSal = async (dataset) => {
    const s = findById(appState.sal, dataset.id);
    if (
        !(await confirmDialog(
            'Delete salary record?',
            `${monthLabelLong(s.m)} and its salary credit transaction will be removed.`,
            'Delete',
            true,
        ))
    )
        return;
    appState.sal = appState.sal.filter((payslip) => payslip != s);
    appState.txns = appState.txns.filter((transaction) => transaction.sal != s.m);
    saveState();
    closeSheet();
    rerender();
    toast('Salary record deleted');
};
