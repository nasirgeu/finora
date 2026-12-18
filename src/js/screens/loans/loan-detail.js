/**
 * Loan detail
 *
 * One loan: summary, overdue note, statistics, action buttons, interest split and balance
 * chart.
 */

screens.loan = (params) => {
    if (!findById(appState.loans, params.id))
        return { title: 'Loan', body: emptyView('landmark', 'This loan no longer exists') };
    const loan = findById(appState.loans, params.id);
    const li2 = loanInfo(loan);
    return {
        title: loan.name,
        right: [
            `<button class="lnk" style="font-size:17px;padding:8px" data-act="editLoan" data-id="${loan.id}">Edit</button>`,
        ].join(''),
        sub: escapeHtml(loan.lender) + ' · ' + loan.type,
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            loanSummaryCard(loan, li2),
            loanOverdueNote(loan, li2),
            loanStats(loan, li2),
            loanActionButtons(loan, li2),
            [
                `<button class="btn sec" style="margin-top:8px" data-act="loanCharge" data-id="${loan.id}">`,
                `${iconSvg('receipt')}Fees, stamp duty or GST</button>`,
            ].join(''),
            '<p class="hint" style="margin-top:8px">The outstanding balance comes from the EMIs and prepayments you record — each one reduces it, splitting interest and principal.</p>',
            loanInterestSplit(li2),
            loanBalanceChart(li2),
            loanPrepayCalculator(),
            loanYearlySchedule(li2),
            `<button class="btn plain" data-act="loanMonths" data-id="${loan.id}">Show every EMI</button>`,
        ].join('\n '),
        mount() {
            fieldHandlers.prepay();
        },
    };
};

/** Progress ring with the outstanding principal and EMIs left. */
function loanSummaryCard(l, li2) {
    return [
        [
            `<div class="card flex" style="gap:14px">`,
            progressRing(li2.pct, 84, '#8C6A3B', 9),
            `<div class="grow">`,
            `<div class="tiny sub">Outstanding principal</div>`,
        ].join(''),
        [
            `<div class="mid2 num neg">${formatMoney(li2.out)}</div>`,
            `<div class="small sub">of ${formatMoney(l.P)} · ${li2.left} EMIs left</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

function loanOverdueNote(l, li2) {
    if (!li2.overdue) return '';
    return noteBox(
        'EMI of ' +
            formatMoney(l.emi, { show: true }) +
            ' due on ' +
            dateLabel(li2.next.date) +
            ' isn’t recorded yet. Record it once it’s paid so the balance stays right.',
        'triangle-alert',
    );
}

/** Six small stat tiles: EMI, rate, next EMI, tenure, start and end. */
function loanStats(loan, li2) {
    const day = +loan.first.slice(8);
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">EMI · on the ${day}${ordinalSuffix(day)}`,
            `</div>`,
            `<div class="v">${formatMoney(loan.emi)}</div>`,
            `</div>`,
        ].join(''),
        `<div class="stat"><div class="l">Interest rate</div><div class="v">${loan.rate}%</div></div>`,
        [
            `<div class="stat">`,
            `<div class="l">Next EMI</div>`,
            `<div class="v">${li2.next ? dateLabelShort(li2.next.date) : '—'}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Tenure</div>`,
            `<div class="v">`,
            `${loan.n} months · ${li2.left} left</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Started</div>`,
            `<div class="v">${dateLabel(loan.disb || loan.first)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Ends</div>`,
            `<div class="v">${monthLabel(monthKeyOf(li2.end))}</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Record EMI and Prepayment buttons, disabled once the loan is closed. */
function loanActionButtons(l, li2) {
    const off = li2.out <= 0 ? 'disabled style="opacity:.4"' : '';
    return [
        [
            `<div class="g2" style="margin-top:12px">`,
            `<button class="btn" data-act="payEmi" data-id="${l.id}" ${off}>`,
            `${iconSvg('check')}Record EMI</button>`,
        ].join(''),
        [
            `<button class="btn sec" data-act="prepayRec" data-id="${l.id}" ${off}>`,
            `${iconSvg('hand-coins')}Prepayment</button>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Stacked bar of principal paid, interest paid and principal left, with the interest totals. */
function loanInterestSplit(li2) {
    const bars = stackBar([
        { label: 'Principal paid', val: li2.prinPaid, col: '#635BFF' },
        { label: 'Interest paid', val: li2.intPaid, col: '#E0673A' },
        { label: 'Principal left', val: li2.out, col: 'var(--fill)' },
    ]);
    return [
        `<div class="sh">Principal vs interest paid</div><div class="card">${bars}`,
        [
            `<div class="row small" style="margin-top:8px">`,
            `<span>Total interest over the loan</span>`,
            `<b class="num">${formatMoney(li2.totInt)}</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row small">`,
            `<span>Interest paid so far</span>`,
            `<b class="num">${formatMoney(li2.intPaid)}</b>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

function loanBalanceChart(li2) {
    const chart = lineChart({
        labels: li2.sc.map((s) => monthLabel(monthKeyOf(s.date))),
        series: [{ name: 'Balance', col: '#8C6A3B', vals: li2.sc.map((s) => s.bal), area: true }],
        h: 120,
    });
    return `<div class="sh">Outstanding balance</div><div class="card">${chart}</div>`;
}
