/**
 * Salary and income screen
 *
 * Salary history, payslip details, increments, annual table, recurring and other income, and
 * salary credits found in transactions.
 */

/** Income screen for someone with no payslips: everything is worked out from salary transactions. */
function salaryFromTx() {
    const cr = appState.txns.filter(isSalaryTransaction);
    if (!cr.length)
        return (
            emptyView(
                'briefcase',
                'No salary recorded',
                'Add a payslip, or record your salary as income.',
            ) + `<button class="btn" data-act="addSal">${iconSvg('plus')} Add a payslip</button>`
        );
    const by = {};
    cr.forEach((t) => {
        const k = monthKeyOf(t.date);
        by[k] = (by[k] || 0) + t.amt;
    });
    const ks = Object.keys(by).sort();
    const last = ks[ks.length - 1];
    const k12 = ks.slice(-12);
    const c = monthlyAggregates();
    const life = sumBy(
        appState.txns.filter((transaction) => transaction.type === 'income'),
        (t) => t.amt,
    );
    const other = {};
    appState.txns
        .filter((transaction) => transaction.type === 'income' && !isSalaryTransaction(transaction))
        .forEach((t) => (other[t.cat] = (other[t.cat] || 0) + t.amt));
    // The sections are joined with a newline and a space, exactly as the old single template did.
    return [
        salaryLatestCredit(cr.length, last, by[last]),
        incomeStatTiles(life, 'Months with salary', ks.length),
        salaryVsExpenses(
            k12.map((x) => MONTH_SHORT_NAMES[+x.slice(5) - 1]),
            { name: 'Salary credited', vals: k12.map((x) => by[x]) },
            k12.map((x) => c.by[x]?.exp || 0),
        ),
        recurringIncomeList(),
        otherIncomeList(other, emptyView('wallet', 'No other income yet')),
        salaryCreditsList(cr, ks, by),
    ].join('\n ');
}

/** Card with the latest month's salary credit and a prompt to add payslip details. */
function salaryLatestCredit(count, month, amount) {
    return [
        [
            `<div class="card">`,
            `<div class="tiny sub">Latest salary credit · ${monthLabelLong(month)}`,
            `</div>`,
            `<div class="big num pos">${formatMoney(amount)}</div>`,
        ].join(''),
        [
            `<div class="small sub" style="margin-top:4px">Worked out from your ${count} salary transaction${count == 1 ? '' : 's'}. Add a payslip if you also want gross pay, deductions and CTC here.</div>`,
        ].join(''),
        [
            `<button class="btn sm sec" style="margin-top:10px" data-act="addSal">`,
            `${iconSvg('plus')} Add payslip details</button>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Two tiles: lifetime income and how many salary months there are. */
function incomeStatTiles(life, monthsLabel, months) {
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Lifetime income</div>`,
            `<div class="v">${formatMoneyShort(life)}</div>`,
            `</div>`,
        ].join(''),
        `<div class="stat"><div class="l">${monthsLabel}</div><div class="v">${months}</div></div></div>`,
    ].join('');
}

/** Twelve-month bars of salary against expenses. */
function salaryVsExpenses(labels, salarySeries, expenseVals) {
    const chart = barChart({
        labels,
        series: [
            { name: salarySeries.name, col: 'var(--pos)', vals: salarySeries.vals },
            { name: 'Expenses', col: 'var(--acc)', vals: expenseVals },
        ],
        h: 140,
    });
    return `<div class="sh">Salary vs expenses · 12 months</div><div class="card">${chart}</div>`;
}

/** Recurring income rules with an Add link, or a hint when there are none. */
function recurringIncomeList() {
    const rows =
        appState.recurring
            .filter((recurringItem) => recurringItem.type === 'income')
            .map((r) =>
                listItem({
                    icon: categoryChip(r.cat),
                    t1: escapeHtml(r.name),
                    t2: r.freq + ' on the ' + r.day + ordinalSuffix(r.day),
                    rt: formatMoney(r.amt),
                    act: 'editRec',
                    ds: `data-id="${r.id}"`,
                }),
            )
            .join('') ||
        emptyView(
            'repeat',
            'No recurring income besides salary',
            'Add rent received, variable pay or interest payouts.',
        );
    return [
        `<div class="sh">`,
        `<span>Recurring income</span>`,
        `<a data-act="addRecInc">Add</a>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

/** Lifetime income by category (not salary); `whenEmpty` is shown if there is none. */
function otherIncomeList(other, whenEmpty) {
    const rows =
        Object.entries(other)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) =>
                listItem({
                    icon: categoryChip(k),
                    t1: k,
                    rt: formatMoney(v),
                    act: 'catGo',
                    ds: `data-c="${k}"`,
                    chev: 1,
                }),
            )
            .join('') || whenEmpty;
    return [
        `<div class="sh">`,
        `<span>Other income · lifetime</span>`,
        `<a data-act="addIncome">Add income</a>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

/** The last 24 months of salary credits, each linking to its transaction. */
function salaryCreditsList(cr, ks, by) {
    const rows = ks
        .slice()
        .reverse()
        .slice(0, 24)
        .map((k) => {
            const t0 = cr.find((t) => monthKeyOf(t.date) == k);
            return listItem({
                icon: categoryChip('Salary'),
                t1: monthLabelLong(k),
                t2:
                    cr.filter((t) => monthKeyOf(t.date) == k).length > 1
                        ? cr.filter((t) => monthKeyOf(t.date) == k).length + ' credits'
                        : escapeHtml(t0.mer || 'Salary'),
                rt: formatMoney(by[k]),
                go: 'txn',
                p: { id: t0.id },
            });
        })
        .join('');
    return `<div class="sh">Monthly salary credits</div><div class="list">${rows}</div>`;
}

screens.salary = () => {
    const s = appState.sal[appState.sal.length - 1];
    return {
        title: 'Income',
        right: `<button class="nbtn" data-act="addSal" aria-label="Record salary">${iconSvg('plus')}</button>`,
        body: s ? salaryBody(s) : salaryFromTx(),
    };
};

/** Income screen when payslips exist: latest payslip, totals, chart, increments, tax years, history. */
function salaryBody(s) {
    const ks = appState.sal.slice(-12);
    const c = monthlyAggregates();
    const other = {};
    appState.txns
        .filter((transaction) => transaction.type === 'income' && transaction.cat !== 'Salary')
        .forEach((t) => (other[t.cat] = (other[t.cat] || 0) + t.amt));
    const life = sumBy(
        appState.txns.filter((transaction) => transaction.type === 'income'),
        (t) => t.amt,
    );
    // The sections are joined with a newline and a space, exactly as the old single template did.
    return [
        salaryPayslipHead(s),
        salaryPayslipRows(s),
        incomeStatTiles(life, 'Salary months recorded', appState.sal.length),
        salaryVsExpenses(
            ks.map((x) => MONTH_SHORT_NAMES[+x.m.slice(5) - 1]),
            { name: 'Net salary', vals: ks.map(salaryNet) },
            ks.map((x) => c.by[x.m]?.exp || 0),
        ),
        salaryIncrementsList(),
        salaryAnnualTable(),
        recurringIncomeList(),
        otherIncomeList(other, ''),
        salaryHistoryList(),
    ].join('\n ');
}

/** Opens the payslip card: net salary for the latest month and an Edit button. */
function salaryPayslipHead(s) {
    return [
        [
            `<div class="card">`,
            `<div class="flex" style="justify-content:space-between">`,
            `<div>`,
            `<div class="tiny sub">Net salary · ${monthLabelLong(s.m)}`,
            `</div>`,
        ].join(''),
        [
            `<div class="big num pos">${formatMoney(salaryNet(s))}</div>`,
            `</div>`,
            `<button class="btn sm sec" data-act="editSal" data-id="${s.id}">Edit</button>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Earnings, gross, deductions, net and CTC rows; the trailing divs close the rows box and the card. */
function salaryPayslipRows(payslip) {
    const earnings = [
        ['Basic', payslip.basic],
        ['HRA', payslip.hra],
        ['Special allowance', payslip.special],
        ['Other allowances', payslip.other],
    ]
        .map(
            ([a, b]) =>
                `<div class="row small"><span>${a}</span><span class="num">${formatMoney(b)}</span></div>`,
        )
        .join('');
    const deductions = [
        ['Employee PF', payslip.pf],
        ['TDS (income tax)', payslip.tds],
        ['Professional tax', payslip.pt],
        ['Other deductions', payslip.od || 0],
    ]
        .map(
            ([a, b]) =>
                `<div class="row small"><span class="sub">− ${a}</span><span class="num neg">${formatMoney(b)}</span></div>`,
        )
        .join('');
    return [
        [
            `<div style="margin-top:10px">`,
            `${earnings}`,
            `<div class="row small">`,
            `<b>Gross salary</b>`,
            `<b class="num">${formatMoney(salaryGross(payslip))}</b>`,
            `</div>`,
            `${deductions}`,
        ].join(''),
        `<div class="row small"><b>Net salary</b><b class="num pos">${formatMoney(salaryNet(payslip))}</b></div>`,
        [
            `<div class="row small">`,
            `<span class="sub">CTC (annual)</span>`,
            `<span class="num">${formatMoney(payslip.ctc)}</span>`,
            `</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Months where gross pay changed, newest first, with the percentage rise. */
function salaryIncrementsList() {
    const incs = [];
    appState.sal.forEach((payslip, i) => {
        if (i && salaryGross(payslip) != salaryGross(appState.sal[i - 1]))
            incs.push({
                m: payslip.m,
                from: salaryGross(appState.sal[i - 1]),
                to: salaryGross(payslip),
            });
    });
    const rows =
        incs
            .slice()
            .reverse()
            .map((x) =>
                listItem({
                    icon: actionChip('trending-up', '#16803f'),
                    t1: monthLabelLong(x.m),
                    t2: 'Gross ' + formatMoney(x.from) + ' → ' + formatMoney(x.to),
                    rt: `<span class="pos">${formatPercentSigned(((x.to - x.from) / x.from) * 100)}</span>`,
                }),
            )
            .join('') || emptyView('trending-up', 'No increments yet');
    return `<div class="sh">Increments</div><div class="list">${rows}</div>`;
}

/** Months, gross, TDS and net for each financial year, newest first. */
function salaryAnnualTable() {
    const yrs = {};
    appState.sal.forEach((payslip) => {
        const fy = financialYearOf(payslip.m);
        yrs[fy] = yrs[fy] || { n: 0, net: 0, gross: 0, tds: 0 };
        yrs[fy].n++;
        yrs[fy].net += salaryNet(payslip);
        yrs[fy].gross += salaryGross(payslip);
        yrs[fy].tds += payslip.tds;
    });
    const rows = Object.entries(yrs)
        .reverse()
        .map(([fy, y]) =>
            [
                `<tr>`,
                `<td>${financialYearLabel(+fy).replace('FY ', '')}</td>`,
                `<td>${y.n}</td>`,
                `<td>${formatMoneyShort(y.gross)}</td>`,
                `<td>${formatMoneyShort(y.tds)}</td>`,
                `<td>${formatMoneyShort(y.net)}</td>`,
                `</tr>`,
            ].join(''),
        )
        .join('');
    return [
        `<div class="sh">Annual salary</div><div class="card" style="padding:8px 12px"><table class="tb">`,
        [
            `<thead>`,
            `<tr>`,
            `<th>Year</th>`,
            `<th>Months</th>`,
            `<th>Gross</th>`,
            `<th>TDS</th>`,
            `<th>Net</th>`,
            `</tr>`,
            `</thead>`,
            `<tbody>${rows}</tbody>`,
            `</table>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** The last 24 payslips, each opening its edit sheet. */
function salaryHistoryList() {
    const rows = appState.sal
        .slice()
        .reverse()
        .slice(0, 24)
        .map((x) =>
            listItem({
                icon: categoryChip('Salary'),
                t1: monthLabelLong(x.m),
                t2: 'Gross ' + formatMoney(salaryGross(x)) + ' · TDS ' + formatMoney(x.tds),
                rt: formatMoney(salaryNet(x)),
                act: 'editSal',
                ds: `data-id="${x.id}"`,
            }),
        )
        .join('');
    return `<div class="sh">Monthly salary history</div><div class="list">${rows}</div>`;
}
