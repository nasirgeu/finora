/**
 * Loan form
 *
 * Add and edit a loan, including back-filling the EMIs already paid.
 */

const LOAN_TYPES = ['Personal loan', 'Car loan', 'Bike loan', 'Home loan', 'Credit card EMI'];

/** Sheet body for adding or editing a loan: the fields, the live EMI card and a note or delete button. */
function loanFormBody(loan, isNew) {
    const types = LOAN_TYPES.map(
        (t) => `<option ${t == loan.type ? 'selected' : ''}>${t}</option>`,
    ).join('');
    const backfill = isNew
        ? '<label><span>Record past EMIs</span><span class="grow"></span><span class="tg"><input type="checkbox" id="lbk" checked><i></i></span></label>'
        : '';
    const footer = isNew
        ? noteBox(
              'If the first EMI is in the past, “Record past EMIs” adds them as paid expenses from your main bank account so the outstanding balance is right. Turn it off if you’ll import them from statements.',
              'info',
          )
        : `<button class="btn danger" data-act="delLoan" data-id="${loan.id}">Delete loan</button>`;
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
        `<label><span>Type</span><select id="lt">${types}</select></label>`,
        `<label><span>Name</span><input id="ln" value="${escapeHtml(loan.name)}" placeholder="Bike loan"></label>`,
        `<label><span>Lender</span><input id="ll" value="${escapeHtml(loan.lender)}"></label>`,
        `<label><span>Loan amount ₹</span><input id="lp" type="number" value="${loan.P}"></label>`,
        [
            `<label>`,
            `<span>Rate % p.a.</span>`,
            `<input id="lr" type="number" step="0.05" value="${loan.rate}">`,
            `</label>`,
        ].join(''),
        `<label><span>Tenure (months)</span><input id="lnn" type="number" value="${loan.n}"></label>`,
        [
            `<label>`,
            `<span>Loan start</span>`,
            `<input id="ld" type="date" value="`,
            `${loan.disb || addMonths(monthKeyOf(loan.first), -1) + loan.first.slice(7)}`,
            `">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>First EMI</span>`,
            `<input id="lf" type="date" value="${loan.first}">`,
            `</label>`,
            `${backfill}`,
            `</div>`,
            `</div>`,
        ].join(''),
        `<div class="card" id="lemi"></div>${footer}`,
    ].join('');
}

/** Keeps the EMI and total-interest card in step with the amount, rate and tenure fields. */
function loanFormMount(sheetBody) {
    const u = () => {
        const P = +fieldValue(sheetBody, '#lp');
        const r = +fieldValue(sheetBody, '#lr');
        const n = +fieldValue(sheetBody, '#lnn');
        sheetBody.querySelector('#lemi').innerHTML =
            P > 0 && n > 0
                ? [
                      `<div class="row">`,
                      `<span>EMI</span>`,
                      `<b class="num">${formatMoney(computeEmi(P, r, n), { show: true })}</b>`,
                      `</div>`,
                      `<div class="row">`,
                      `<span>Total interest</span>`,
                      `<b class="num">${formatMoney(computeEmi(P, r, n) * n - P, { show: true })}</b>`,
                      `</div>`,
                  ].join('')
                : '<span class="sub small">Enter amount and tenure to see the EMI.</span>';
    };
    sheetBody.addEventListener('input', u);
    u();
}

/** Records every EMI already due for a new loan as a paid expense, so the balance starts right. */
function backfillPastEmis(nl) {
    let k = 0;
    amortisationSchedule(nl)
        .filter((x) => x.date <= TODAY_KEY)
        .forEach((x) => {
            const t = {
                id: generateId('t'),
                type: 'expense',
                amt: x.emi,
                mer: nl.name + ' EMI · ' + nl.lender,
                cat: 'EMI',
                sub: '',
                acct: nl.acct,
                to: '',
                method: 'Bank transfer',
                date: x.date,
                time: '07:30',
                tags: [],
                note: 'Backfilled when the loan was added',
                ref: '',
                src: 'manual',
                loan: nl.id,
            };
            t.fp = fingerprintOf(t) + '#' + nl.id + k++;
            appState.txns.push(t);
        });
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
}

function loanForm(x) {
    const isNew = !x;
    x = x || {
        name: '',
        lender: '',
        type: 'Personal loan',
        P: '',
        rate: 10.5,
        n: 36,
        first: nextDate(5),
    };
    sheet({
        title: isNew ? 'Add loan' : 'Edit loan',
        ok: 'Save',
        body: loanFormBody(x, isNew),
        mount: loanFormMount,
        onOk(sheetBody) {
            const loan = {
                type: fieldValue(sheetBody, '#lt'),
                name: fieldValue(sheetBody, '#ln') || fieldValue(sheetBody, '#lt'),
                lender: fieldValue(sheetBody, '#ll'),
                P: +fieldValue(sheetBody, '#lp'),
                rate: +fieldValue(sheetBody, '#lr'),
                n: +fieldValue(sheetBody, '#lnn'),
                first: fieldValue(sheetBody, '#lf'),
                acct: defaultAccountId(),
            };
            if (!loan.lender) return showFormError(sheetBody, 'Enter the lender.');
            if (!(loan.P > 0)) return showFormError(sheetBody, 'Enter the loan amount.');
            if (!(loan.n > 0 && loan.n <= 360))
                return showFormError(sheetBody, 'Tenure must be 1–360 months.');
            if (!(loan.rate >= 0 && loan.rate < 40))
                return showFormError(sheetBody, 'Enter a valid interest rate.');
            loan.disb = fieldValue(sheetBody, '#ld') || loan.first;
            loan.emi = computeEmi(loan.P, loan.rate, loan.n);
            if (isNew) {
                const nl = { id: generateId('l'), ...loan };
                appState.loans.push(nl);
                if (sheetBody.querySelector('#lbk') && sheetBody.querySelector('#lbk').checked)
                    backfillPastEmis(nl);
            }
            if (!isNew) Object.assign(findById(appState.loans, x.id), loan);
            logAudit(isNew ? 'Added loan' : 'Edited loan', loan.name);
            saveState();
            rerender();
            toast('Loan saved · EMI ' + formatMoney(loan.emi, { show: true }));
        },
    });
}

actions.addLoan = () => {
    if (openSheets.length) closeSheet();
    loanForm();
};

actions.editLoan = (dataset) => loanForm(findById(appState.loans, dataset.id));

actions.delLoan = async (dataset) => {
    if (
        !(await confirmDialog(
            'Delete loan?',
            'Its EMI transactions stay in your history.',
            'Delete',
            true,
        ))
    )
        return;
    appState.loans = appState.loans.filter((loan) => loan.id != dataset.id);
    saveState();
    closeSheet();
    goBack();
    toast('Loan deleted');
};
