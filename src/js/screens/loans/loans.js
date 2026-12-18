/**
 * Loans list
 *
 * The Loans screen: totals and one card per loan.
 */

screens.loans = () => {
    const L = appState.loans.map((loan) => ({ ...loan, ...loanInfo(loan) }));
    return {
        title: 'Loans',
        right: `<button class="nbtn" data-act="addLoan" aria-label="Add loan">${iconSvg('plus')}</button>`,
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [loanTotals(L), loanListRows(L)].join('\n '),
    };
};

/** Total outstanding and monthly EMIs across all loans, followed by a spacer. */
function loanTotals(L) {
    const monthly = sumBy(
        L.filter((l) => l.out > 0),
        (l) => l.emi,
    );
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Total outstanding</div>`,
            `<div class="v ${sumBy(L, (l) => l.out) > 0 ? 'neg' : ''}">`,
            `${formatMoney(sumBy(L, (l) => l.out))}`,
            `</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Monthly EMIs</div>`,
            `<div class="v">${formatMoney(monthly)}</div>`,
            `</div>`,
            `</div>`,
            `<div style="height:12px">`,
            `</div>`,
        ].join(''),
    ].join('');
}

function loanListRows(L) {
    const emptyState = L.length
        ? ''
        : emptyView('landmark', 'No loans', 'Add a loan to track EMIs and interest.');
    return emptyState + L.map(loanCard).join('');
}

function loanIcon(l) {
    if (l.type.startsWith('Car')) return 'car';
    if (l.type.startsWith('Home')) return 'house';
    if (l.type.startsWith('Bike')) return 'bike';
    return 'landmark';
}

/** One loan in the list: name, lender and rate, balance left, EMIs paid and the next EMI date. */
function loanCard(loan) {
    const nextEmi = loan.next
        ? loan.overdue
            ? '<span class="neg">EMI overdue since ' + dateLabel(loan.next.date) + '</span>'
            : 'Next EMI ' + dateLabel(loan.next.date)
        : 'Closed';
    return [
        [
            `<div class="card tap" ${navAttrs('loan', { id: loan.id })}>`,
            `<div class="flex">`,
            `<span class="ib" style="--c:var(--acc)">${iconSvg(loanIcon(loan))}</span>`,
        ].join(''),
        [
            `<div class="grow">`,
            `<b>${escapeHtml(loan.name)}</b>`,
            `<div class="small sub">`,
            `${escapeHtml(loan.lender)} · ${loan.rate}% · EMI ${formatMoney(loan.emi)}`,
            `</div>`,
            `</div>`,
            iconSvg('chevron-right', 'chev'),
            `</div>`,
        ].join(''),
        [
            `<div class="flex small" style="justify-content:space-between;margin:12px 0 5px">`,
            `<span>`,
            `${formatMoneyShort(loan.out)} left</span>`,
            `<span class="sub">`,
            `${loan.paid}/${loan.sc.length} EMIs paid</span>`,
            `</div>`,
            progressBar(loan.pct, '#8C6A3B'),
        ].join(''),
        [
            `<div class="tiny sub" style="margin-top:5px">`,
            `${nextEmi} · ${loan.left} months to go · ends ${monthLabel(monthKeyOf(loan.end))}`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}
