/**
 * Loan payments
 *
 * Record EMIs, charges and prepayments as transactions.
 */

const LOAN_CHARGE_KINDS = [
    'Processing fee (with GST)',
    'Stamp duty',
    'GST on interest',
    'Interest for the initial period',
    'Other loan charge',
];

/** Sheet body for recording a fee or charge on a loan: what it was, amount, date and the account it left. */
function loanChargeFormBody(loan) {
    return [
        `<div class="err" style="display:none">`,
        `</div>`,
        `<div class="form">`,
        `<div class="fl">`,
        `<label>`,
        `<span>Charge</span>`,
        `<select id="lcn">`,
        LOAN_CHARGE_KINDS.map((kind) => `<option>${kind}</option>`).join(''),
        `</select>`,
        `</label>`,
        `<label>`,
        `<span>Amount ₹</span>`,
        `<input id="lca" type="number" inputmode="decimal">`,
        `</label>`,
        `<label>`,
        `<span>Date</span>`,
        `<input id="lcd" type="date" value="${TODAY_KEY}">`,
        `</label>`,
        `<label>`,
        `<span>Paid from</span>`,
        `<select id="lcc">`,
        accountOptions(loan.acct),
        `</select>`,
        `</label>`,
        `</div>`,
        `</div>`,
        `<p class="hint">Loan fees, GST and interest leave your bank but are not counted as spending or as saving. The EMI itself is recorded separately.</p>`,
    ].join('');
}

/** Validates the charge sheet and saves the charge as a transfer out of the chosen account. */
function saveLoanCharge(sheetBody, loan) {
    const amount = Math.round(+fieldValue(sheetBody, '#lca'));
    const date = fieldValue(sheetBody, '#lcd');
    if (!(amount > 0)) return showFormError(sheetBody, 'Enter the amount.');
    if (!isValidDate(date)) return showFormError(sheetBody, 'Enter a valid date.');
    const chargeKind = fieldValue(sheetBody, '#lcn');
    const charge = {
        id: generateId('t'),
        type: 'transfer',
        amt: amount,
        mer: loan.name + ' · ' + chargeKind,
        cat: 'Loan charges',
        sub: '',
        acct: fieldValue(sheetBody, '#lcc'),
        to: 'loanfee',
        method: 'Bank transfer',
        date,
        time: '12:00',
        tags: [],
        note: '',
        ref: '',
        src: 'manual',
    };
    charge.fp = fingerprintOf(charge);
    appState.txns.push(charge);
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    logAudit('Added loan charge', loan.name + ' ' + chargeKind + ' ' + amount);
    saveState();
    rerender();
    toast('Loan charge saved');
}

actions.loanCharge = (dataset) => {
    const loan = findById(appState.loans, dataset.id);
    if (!loan) return;
    sheet({
        title: 'Loan charge',
        ok: 'Save',
        body: loanChargeFormBody(loan),
        onOk: (sheetBody) => saveLoanCharge(sheetBody, loan),
    });
};

actions.payEmi = async (dataset) => {
    const loan = findById(appState.loans, dataset.id);
    const info = loanInfo(loan);
    if (!info.next) {
        toast('This loan is closed');
        return;
    }
    const date = info.next.date > TODAY_KEY ? TODAY_KEY : info.next.date;
    if (
        !(await confirmDialog(
            'Record EMI?',
            `${formatMoney(info.next.emi, { show: true })} for ${escapeHtml(loan.name)} on ${dateLabel(date)} from ${escapeHtml(accountName(loan.acct))}. Interest ${formatMoney(info.next.int, { show: true })}, principal ${formatMoney(info.next.prin, { show: true })}.`,
            'Record',
        ))
    )
        return;
    const emiPayment = {
        id: generateId('t'),
        type: 'transfer',
        amt: info.next.emi,
        mer: loan.name + ' EMI · ' + loan.lender,
        cat: 'EMI',
        sub: '',
        acct: loan.acct || defaultAccountId(),
        to: 'loan:' + loan.id,
        method: 'Bank transfer',
        date,
        time: '07:30',
        tags: [],
        note: '',
        ref: '',
        src: 'manual',
        loan: loan.id,
    };
    emiPayment.fp = fingerprintOf(emiPayment) + '#' + loan.id + info.paid;
    appState.txns.unshift(emiPayment);
    sortTransactions(appState);
    logAudit('Recorded EMI', loan.name + ' ' + emiPayment.amt);
    saveState();
    rerender();
    toast(
        'EMI paid · outstanding now ' + formatMoneyShort(loanInfo(loan).out, { show: true }),
        () => {
            appState.txns = appState.txns.filter((transaction) => transaction != emiPayment);
            saveState();
            rerender();
        },
    );
};

/** Sheet body for a prepayment: amount, date and the account it comes from. */
function prepaymentFormBody(loan, info) {
    return [
        `<div class="err" style="display:none">`,
        `</div>`,
        `<div style="text-align:center">`,
        `<input class="amtin" id="ppa" type="number" inputmode="numeric" placeholder="₹0" autofocus aria-label="Amount">`,
        `</div>`,
        `<div class="form">`,
        `<div class="fl">`,
        `<label>`,
        `<span>Date</span>`,
        `<input id="ppd" type="date" value="${TODAY_KEY}" max="${TODAY_KEY}">`,
        `</label>`,
        `<label>`,
        `<span>From</span>`,
        `<select id="ppf">`,
        accountOptions(loan.acct),
        `</select>`,
        `</label>`,
        `</div>`,
        `</div>`,
        `<p class="hint">Goes straight to principal (${formatMoney(info.out, { show: true })} outstanding). It’s a transfer, so it doesn’t count as spending, and your net worth doesn’t change.</p>`,
    ].join('');
}

/** Validates the prepayment sheet and records it as a transfer that reduces the principal. */
function savePrepayment(sheetBody, loan, info) {
    const amount = Math.round(+fieldValue(sheetBody, '#ppa'));
    if (!(amount > 0)) return showFormError(sheetBody, 'Enter an amount.');
    if (amount > info.out) {
        return showFormError(
            sheetBody,
            'That’s more than the outstanding ' + formatMoney(info.out, { show: true }) + '.',
        );
    }
    const prepayment = {
        id: generateId('t'),
        type: 'transfer',
        amt: amount,
        mer: loan.name + ' prepayment · ' + loan.lender,
        cat: 'Loan prepayment',
        sub: '',
        acct: fieldValue(sheetBody, '#ppf'),
        to: 'loan:' + loan.id,
        method: 'Bank transfer',
        date: fieldValue(sheetBody, '#ppd') || TODAY_KEY,
        time: '12:00',
        tags: [],
        note: '',
        ref: '',
        src: 'manual',
        loan: loan.id,
    };
    prepayment.fp = fingerprintOf(prepayment);
    appState.txns.unshift(prepayment);
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    logAudit('Loan prepayment', loan.name + ' ' + amount);
    saveState();
    rerender();
    toast(`Prepayment recorded · ${loanInfo(loan).left} EMIs left`);
}

actions.prepayRec = (dataset) => {
    const loan = findById(appState.loans, dataset.id);
    const info = loanInfo(loan);
    sheet({
        title: 'Record prepayment',
        ok: 'Record',
        body: prepaymentFormBody(loan, info),
        onOk: (sheetBody) => savePrepayment(sheetBody, loan, info),
    });
};
