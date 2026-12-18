/**
 * Loan schedule and prepayment
 *
 * The prepayment calculator, the yearly repayment schedule and the months-paid sheet.
 */

/** Amount box and mode picker; the result is filled in by fieldHandlers.prepay. */
function loanPrepayCalculator() {
    return [
        [
            `<div class="sh">Early repayment calculator</div>`,
            `<div class="card">`,
            `<div class="flex">`,
            `<input class="inp box grow" id="pre" type="number" inputmode="numeric" value="50000"`,
            ` data-in="prepay" aria-label="Prepayment amount">`,
        ].join(''),
        [
            `<select class="inp box" id="prm" data-ch="prepay" style="width:140px;text-align:left">`,
            `<option value="t">Reduce tenure</option>`,
            `<option value="e">Reduce EMI</option>`,
            `</select>`,
            `</div>`,
        ].join(''),
        `<div id="preo" style="margin-top:10px"></div></div>`,
    ].join('');
}

/** Principal, interest and balance for each year of the loan; future years are greyed. */
function loanYearlySchedule(li2) {
    const rows = Object.values(loanYearTotals(li2))
        .map((y) =>
            [
                `<tr style="${y.past ? '' : 'color:var(--sub)'}">`,
                `<td>${y.y}</td>`,
                `<td>${y.n}</td>`,
                `<td>${formatMoneyShort(y.prin)}</td>`,
                `<td>${formatMoneyShort(y.int)}</td>`,
                `<td>${formatMoneyShort(y.bal)}</td>`,
                `</tr>`,
            ].join(''),
        )
        .join('');
    return [
        [
            `<div class="sh">Amortization schedule · paid and projected</div>`,
            `<div class="card" style="padding:8px 12px">`,
            `<table class="tb">`,
        ].join(''),
        [
            `<thead>`,
            `<tr>`,
            `<th>Year</th>`,
            `<th>EMIs</th>`,
            `<th>Principal</th>`,
            `<th>Interest</th>`,
            `<th>Balance</th>`,
            `</tr>`,
            `</thead>`,
            `<tbody>${rows}</tbody>`,
            `</table>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Groups the EMI schedule by calendar year. */
function loanYearTotals(li2) {
    const yrs = {};
    li2.sc.forEach((s) => {
        const y = s.date.slice(0, 4);
        yrs[y] = yrs[y] || { y, prin: 0, int: 0, bal: 0, n: 0, past: s.date <= TODAY_KEY };
        yrs[y].prin += s.prin;
        yrs[y].int += s.int;
        yrs[y].bal = s.bal;
        yrs[y].n++;
    });
    return yrs;
}

/** Result rows when a prepayment shortens the tenure: months left, interest saved, closing month. */
function prepayTenureResult(months, monthsLeft, interestSaved) {
    return [
        [
            `<div class="row">`,
            `<span>New tenure</span>`,
            `<b>`,
            `${months} months (${monthsLeft - months} fewer)</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row">`,
            `<span>Interest saved</span>`,
            `<b class="pos num">${formatMoney(interestSaved, { show: true })}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><span>Loan closes</span><b>${monthLabelLong(addMonths(CURRENT_MONTH_KEY, months))}</b></div>`,
    ].join('');
}

/** Result rows when a prepayment lowers the EMI: new EMI and interest saved. */
function prepayEmiResult(newEmi, oldEmi, interestSaved) {
    return [
        [
            `<div class="row">`,
            `<span>New EMI</span>`,
            `<b class="num">`,
            `${formatMoney(newEmi, { show: true })} (−${formatMoney(oldEmi - newEmi, { show: true })})</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row">`,
            `<span>Interest saved</span>`,
            `<b class="pos num">${formatMoney(interestSaved, { show: true })}</b>`,
            `</div>`,
        ].join(''),
    ].join('');
}

fieldHandlers.prepay = () => {
    const p = topOfStack().p;
    const loan = findById(appState.loans, p.id);
    const li2 = loanInfo(loan);
    const x = +document.getElementById('pre').value || 0;
    const mode = document.getElementById('prm').value;
    const o = document.getElementById('preo');
    if (x <= 0 || x >= li2.out) {
        o.innerHTML = `<div class="err">Enter an amount between ₹1 and ${formatMoney(li2.out, { show: true })}.</div>`;
        return;
    }
    const r = loan.rate / 1200;
    const B = li2.out - x;
    const remInt = sumBy(li2.proj, (s) => s.int);
    if (mode === 't') {
        let n = 0;
        let b = B;
        let it = 0;
        while (b > 0.5 && n < 600) {
            const i = b * r;
            it += i;
            b -= Math.min(b, loan.emi - i);
            n++;
        }
        o.innerHTML = prepayTenureResult(n, li2.left, remInt - it);
    } else {
        const e = (B * r * (1 + r) ** li2.left) / ((1 + r) ** li2.left - 1);
        const it = e * li2.left - B;
        o.innerHTML = prepayEmiResult(e, loan.emi, remInt - it);
    }
    o.innerHTML += [
        `<p class="tiny sub"`,
        ` style="margin:6px 0 0">Check your lender’s prepayment charges. Floating-rate loans to individuals usually have none.</p>`,
    ].join('');
};

/** Table of every EMI: number, date, principal, interest and balance; future EMIs are greyed. */
function loanMonthsBody(sc) {
    const rows = sc
        .map((s) =>
            [
                `<tr style="${s.date <= TODAY_KEY ? '' : 'color:var(--sub)'}">`,
                `<td>${s.i}</td>`,
                `<td>`,
                `${dateLabelShort(s.date)} ${s.date.slice(2, 4)}`,
                `</td>`,
                `<td>${formatNumber(s.prin)}</td>`,
                `<td>${formatNumber(s.int)}</td>`,
                `<td>${formatNumber(s.bal)}</td>`,
                `</tr>`,
            ].join(''),
        )
        .join('');
    return [
        `<table class="tb">`,
        `<thead>`,
        `<tr>`,
        `<th>#</th>`,
        `<th>Date</th>`,
        `<th>Principal</th>`,
        `<th>Interest</th>`,
        `<th>Balance</th>`,
        `</tr>`,
        `</thead>`,
        `<tbody>${rows}</tbody>`,
        `</table>`,
    ].join('');
}

actions.loanMonths = (dataset) => {
    const loan = findById(appState.loans, dataset.id);
    const sc = loanInfo(loan).sc;
    sheet({
        title: 'EMI schedule',
        body: loanMonthsBody(sc),
    });
};
