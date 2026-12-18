/**
 * Reports and export
 *
 * CSV, Excel and JSON exports.
 */

/** Monthly expense report: every transaction of last month. */
function reportMonthly() {
    const k = addMonths(CURRENT_MONTH_KEY, -1);
    return [
        ['Date', 'Merchant', 'Category', 'Type', 'Method', 'Account', 'Amount'],
        ...appState.txns
            .filter((transaction) => monthKeyOf(transaction.date) == k)
            .map((transaction) => [
                transaction.date,
                transaction.mer,
                mainCategoryOfTx(transaction),
                transaction.type,
                transaction.method,
                accountName(transaction.acct),
                transaction.amt,
            ]),
    ];
}

/** Annual report: income, expenses, savings and savings rate for each month of this year. */
function reportAnnual() {
    const c = monthlyAggregates();
    const y = +CURRENT_MONTH_KEY.slice(0, 4);
    return [
        ['Month', 'Income', 'Expenses', 'Savings', 'Savings rate %'],
        ...c.keys
            .filter((x) => +x.slice(0, 4) == y)
            .map((x) => [x, c.by[x].inc, c.by[x].exp, c.by[x].sav, Math.round(c.by[x].rate)]),
    ];
}

/** Lifetime report: income, expenses and savings for each calendar year. */
function reportLifetime() {
    const c = monthlyAggregates();
    return [
        ['Year', 'Income', 'Expenses', 'Savings'],
        ...[...new Set(c.keys.map((x) => x.slice(0, 4)))].map((yy) => {
            const b = c.keys.filter((x) => x.startsWith(yy)).map((x) => c.by[x]);
            return [yy, sumBy(b, (z) => z.inc), sumBy(b, (z) => z.exp), sumBy(b, (z) => z.sav)];
        }),
    ];
}

/** Salary credited and number of credits per month, used when there are no payslips. */
function reportSalaryCredits() {
    const byMonth = appState.txns.filter(isSalaryTransaction).reduce((o, t) => {
        const k = monthKeyOf(t.date);
        o[k] = o[k] || [0, 0];
        o[k][0] += t.amt;
        o[k][1]++;
        return o;
    }, {});
    return [
        ['Month', 'Salary credited', 'Credits'],
        ...Object.entries(byMonth)
            .sort()
            .map(([k, v]) => [k, v[0], v[1]]),
    ];
}

/** One line per payslip: the parts of the pay, gross, deductions, net and CTC. */
function reportPayslips() {
    return [
        ['Month', 'Basic', 'HRA', 'Special', 'Other', 'Gross', 'PF', 'TDS', 'PT', 'Net', 'CTC'],
        ...appState.sal.map((payslip) => [
            payslip.m,
            payslip.basic,
            payslip.hra,
            payslip.special,
            payslip.other,
            salaryGross(payslip),
            payslip.pf,
            payslip.tds,
            payslip.pt,
            salaryNet(payslip),
            payslip.ctc,
        ]),
    ];
}

/** Salary report: payslips when there are any, otherwise the salary credits found in transactions. */
function reportSalary() {
    return !appState.sal.length ? reportSalaryCredits() : reportPayslips();
}

/** Cash flow report: money in, money out and net for the last 12 months. */
function reportCashflow() {
    const c = monthlyAggregates();
    return [
        ['Month', 'Money in', 'Money out', 'Net'],
        ...c.keys.slice(-12).map((x) => [x, c.by[x].inc, c.by[x].exp, c.by[x].sav]),
    ];
}

/** Net worth report: net worth at the end of each month. */
function reportNetworth() {
    return [['Month end', 'Net worth'], ...netWorthHistory().map((h) => [h.k, Math.round(h.v)])];
}

/** Investment report row for a mutual fund. */
function reportFundRow(f) {
    return [
        f.name,
        'Mutual fund',
        Math.round(f.inv),
        Math.round(f.val),
        f.ret.toFixed(2),
        isDemo() ? 'Simulated NAV' : 'NAV entered by you',
    ];
}

/** Investment report row for a gold holding. */
function reportGoldRow(g) {
    return [
        g.type + ' ' + g.g + 'g',
        'Gold',
        g.price,
        Math.round(g.val),
        g.ret.toFixed(2),
        isDemo() ? 'Estimated (demo rate)' : 'Estimated at your gold rate',
    ];
}

/** Investment report row for a fixed deposit. */
function reportFdRow(f) {
    return [
        f.bank + ' FD',
        'Fixed deposit',
        f.P,
        Math.round(f.val),
        (((f.val - f.P) / f.P) * 100).toFixed(2),
        'Calculated',
    ];
}

/** Investment report: funds, gold, fixed deposits, PPF and EPF with their values. */
function reportInvestment() {
    return [
        ['Holding', 'Type', 'Invested', 'Current value', 'Return %', 'Value basis'],
        ...mutualFundSummary().fs.map(reportFundRow),
        ...goldSummary().h.map(reportGoldRow),
        ...fdSummary().h.map(reportFdRow),
        ['PPF', 'PPF', '', Math.round(ppfBalance()), '', 'Calculated'],
        ['EPF', 'EPF', '', Math.round(epfBalance()), '', 'Calculated'],
    ];
}

/** Budget report: limit, carried over, spent, left and percentage used for each budget. */
function reportBudget() {
    return [
        ['Category', 'Limit', 'Carried over', 'Spent', 'Left', '% used'],
        ...appState.budgets.map((budget) => {
            const i = budgetInfo(budget);
            return [budget.cat, budget.limit, i.carry, i.spent, i.left, Math.round(i.pct)];
        }),
    ];
}

/** Loan report: terms, outstanding balance and what has been paid for each loan. */
function reportLoan() {
    return [
        ['Loan', 'Lender', 'Principal', 'Rate', 'EMI', 'Outstanding', 'EMIs paid', 'Interest paid'],
        ...appState.loans.map((loan) => {
            const i = loanInfo(loan);
            return [
                loan.name,
                loan.lender,
                loan.P,
                loan.rate,
                loan.emi,
                Math.round(i.out),
                i.paid,
                Math.round(i.intPaid),
            ];
        }),
    ];
}

/** All transactions, one row each. */
function reportAll() {
    return [
        [
            'Date',
            'Time',
            'Merchant',
            'Category',
            'Type',
            'Method',
            'Account',
            'To',
            'Amount',
            'Reference',
            'Tags',
            'Note',
            'Source',
        ],
        ...appState.txns.map((transaction) => [
            transaction.date,
            transaction.time,
            transaction.mer,
            mainCategoryOfTx(transaction),
            transaction.type,
            transaction.method,
            accountName(transaction.acct),
            transaction.to ? accountName(transaction.to) : '',
            transaction.amt,
            transaction.ref,
            (transaction.tags || []).join(' '),
            transaction.note,
            transaction.src,
        ]),
    ];
}

// The row builder for each kind of report (a header row first, then the data rows).
const REPORT_BUILDERS = {
    monthly: reportMonthly,
    annual: reportAnnual,
    lifetime: reportLifetime,
    salary: reportSalary,
    cashflow: reportCashflow,
    networth: reportNetworth,
    investment: reportInvestment,
    budget: reportBudget,
    loan: reportLoan,
    all: reportAll,
};

/** The rows of a report as an array of arrays: a header row, then one row per record. */
function reportRows(kind) {
    return REPORT_BUILDERS[kind]();
}

const REPORTS = [
    [
        'monthly',
        'Monthly expense report',
        'calendar-days',
        () => monthLabelLong(addMonths(CURRENT_MONTH_KEY, -1)),
    ],
    ['annual', 'Annual financial report', 'calendar-range', () => CURRENT_MONTH_KEY.slice(0, 4)],
    [
        'lifetime',
        'Lifetime financial report',
        'infinity',
        () => 'Since ' + monthLabel(appState.start),
    ],
    ['salary', 'Salary report', 'briefcase', () => appState.sal.length + ' months'],
    ['cashflow', 'Cash flow report', 'arrow-left-right', () => 'Last 12 months'],
    ['networth', 'Net worth report', 'scale', () => 'Month by month'],
    ['investment', 'Investment report', 'chart-line', () => 'All holdings'],
    ['budget', 'Budget report', 'gauge', () => 'This period'],
    ['loan', 'Loan report', 'landmark', () => appState.loans.length + ' loans'],
    [
        'all',
        'All transactions',
        'list',
        () => appState.txns.length.toLocaleString('en-IN') + ' rows',
    ],
];

/** One row of the reports list: icon, name, what it covers, and a link to the report. */
function reportListRow([k, n, i, s]) {
    return listItem({ icon: actionChip(i, '#635BFF'), t1: n, t2: s(), go: 'report', p: { k } });
}

screens.reports = () => ({
    title: 'Reports',
    body: [
        `<div class="list">${REPORTS.map(reportListRow).join('')}</div>`,
        noteBox('Open a report to view it, then export CSV or JSON.', 'info'),
    ].join(''),
});

/** Report title, a line saying what it covers, and the CSV / Excel / JSON export buttons. */
function reportHeader(r, rows, k) {
    return [
        `<div style="padding:6px 2px 10px"><div style="font-weight:700;font-size:20px">${r[1]}</div>`,
        [
            `<div class="small sub">`,
            `${escapeHtml(r[3]())} · ${rows.length - 1} rows · generated ${dateLabel(TODAY_KEY)}`,
            `</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="g3" style="margin-bottom:12px">`,
            `<button class="btn sec" data-act="expCSV" data-k="${k}">`,
            `${iconSvg('file-text')}CSV</button>`,
        ].join(''),
        `<button class="btn sec" data-act="expXLS" data-k="${k}">${iconSvg('file-spreadsheet')}Excel</button>`,
        `<button class="btn sec" data-act="expJSON" data-k="${k}">${iconSvg('file-json')}JSON</button></div>`,
    ].join('');
}

/** For each column, whether every data row holds a number (or nothing): such columns are right-aligned. */
function reportNumericColumns(rows) {
    return rows[0].map((_, j) =>
        rows.slice(1).every((x) => x[j] === '' || typeof x[j] === 'number'),
    );
}

/** One table cell: numbers use Indian grouping (or dots when balances are hidden), text is escaped. */
function reportCell(c, j, numCols) {
    const text =
        typeof c === 'number' && numCols[j]
            ? appState.set.hide
                ? '••••'
                : formatNumber(c)
            : escapeHtml(c);
    return `<td style="text-align:${numCols[j] ? 'right' : 'left'}">${text}</td>`;
}

/** One data row of the report table. */
function reportTableRow(x, numCols) {
    return `<tr>${x.map((c, j) => reportCell(c, j, numCols)).join('')}</tr>`;
}

/** The report table: header and at most 60 data rows, with a note when the rest is cut off. */
function reportTable(rows, numCols) {
    const head = rows[0].map((h) => `<th style="text-align:left">${escapeHtml(h)}</th>`).join('');
    const body = rows
        .slice(0, 61)
        .slice(1)
        .map((x) => reportTableRow(x, numCols))
        .join('');
    const more =
        rows.length > 61
            ? [
                  `<div class="tiny sub" style="padding:6px 0">Showing 60 of ${rows.length - 1} rows — export for everything.</div>`,
              ].join('')
            : '';
    return [
        [
            `<div class="card" style="padding:6px 10px;overflow-x:auto">`,
            `<table class="tb">`,
            `<thead>`,
            `<tr>${head}</tr>`,
            `</thead>`,
        ].join(''),
        `<tbody>${body}</tbody></table>${more}</div>`,
    ].join('');
}

screens.report = (params) => {
    const r = REPORTS.find((x) => x[0] == params.k);
    const rows = reportRows(params.k);
    const numCols = reportNumericColumns(rows);
    return {
        title: r[1],
        large: false,
        // The header and the table are joined with a newline and a space, exactly as the old template did.
        body: [reportHeader(r, rows, params.k), reportTable(rows, numCols)].join('\n '),
    };
};

actions.expCSV = (dataset) =>
    saveFile(
        'finora-' + dataset.k + '-' + TODAY_KEY + '.csv',
        toCsv(reportRows(dataset.k)),
        'text/csv',
    );

actions.expXLS = async (dataset) => {
    try {
        const X = await loadXlsx();
        const wb = X.utils.book_new();
        const ks = dataset.k === 'everything' ? REPORTS.map((r) => r[0]) : [dataset.k];
        ks.forEach((k) =>
            X.utils.book_append_sheet(
                wb,
                X.utils.aoa_to_sheet(reportRows(k)),
                (REPORTS.find((r) => r[0] == k) || [0, k])[1].slice(0, 31),
            ),
        );
        const out = X.write(wb, { type: 'array', bookType: 'xlsx' });
        await saveFile(
            'finora-' + dataset.k + '-' + TODAY_KEY + '.xlsx',
            new Blob([out], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            }),
        );
    } catch (error) {
        confirmDialog(
            'Excel export unavailable',
            'The Excel library couldn’t load here. Use CSV instead — it opens in Excel.',
            'OK',
            false,
            '',
        );
    }
};

actions.expJSON = (dataset) => {
    const r = reportRows(dataset.k);
    const o = r.slice(1).map((x) => Object.fromEntries(r[0].map((h, i) => [h, x[i]])));
    saveFile(
        'finora-' + dataset.k + '-' + TODAY_KEY + '.json',
        JSON.stringify(o, null, 1),
        'application/json',
    );
};
