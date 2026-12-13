/**
 * Reports and export
 *
 * CSV, Excel and JSON exports.
 */

/** Monthly expense report: every transaction of last month. */
function reportMonthly() {
  const k = addM(CURM, -1);
  return [
    ['Date', 'Merchant', 'Category', 'Type', 'Method', 'Account', 'Amount'],
    ...S.txns
      .filter(t => mkOf(t.date) == k)
      .map(t => [t.date, t.mer, mainOfTx(t), t.type, t.method, acctName(t.acct), t.amt]),
  ];
}

/** Annual report: income, expenses, savings and savings rate for each month of this year. */
function reportAnnual() {
  const c = agg();
  const y = +CURM.slice(0, 4);
  return [
    ['Month', 'Income', 'Expenses', 'Savings', 'Savings rate %'],
    ...c.keys
      .filter(x => +x.slice(0, 4) == y)
      .map(x => [x, c.by[x].inc, c.by[x].exp, c.by[x].sav, Math.round(c.by[x].rate)]),
  ];
}

/** Lifetime report: income, expenses and savings for each calendar year. */
function reportLifetime() {
  const c = agg();
  return [
    ['Year', 'Income', 'Expenses', 'Savings'],
    ...[...new Set(c.keys.map(x => x.slice(0, 4)))].map(yy => {
      const b = c.keys.filter(x => x.startsWith(yy)).map(x => c.by[x]);
      return [yy, sum(b, z => z.inc), sum(b, z => z.exp), sum(b, z => z.sav)];
    }),
  ];
}

/** Salary credited and number of credits per month, used when there are no payslips. */
function reportSalaryCredits() {
  const byMonth = S.txns.filter(isSalTx).reduce((o, t) => {
    const k = mkOf(t.date);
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
    ...S.sal.map(s => [
      s.m,
      s.basic,
      s.hra,
      s.special,
      s.other,
      salGross(s),
      s.pf,
      s.tds,
      s.pt,
      salNet(s),
      s.ctc,
    ]),
  ];
}

/** Salary report: payslips when there are any, otherwise the salary credits found in transactions. */
function reportSalary() {
  return !S.sal.length ? reportSalaryCredits() : reportPayslips();
}

/** Cash flow report: money in, money out and net for the last 12 months. */
function reportCashflow() {
  const c = agg();
  return [
    ['Month', 'Money in', 'Money out', 'Net'],
    ...c.keys.slice(-12).map(x => [x, c.by[x].inc, c.by[x].exp, c.by[x].sav]),
  ];
}

/** Net worth report: net worth at the end of each month. */
function reportNetworth() {
  return [['Month end', 'Net worth'], ...nwHist().map(h => [h.k, Math.round(h.v)])];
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
    ...mfAll().fs.map(reportFundRow),
    ...goldAll().h.map(reportGoldRow),
    ...fdAll().h.map(reportFdRow),
    ['PPF', 'PPF', '', Math.round(ppfBal()), '', 'Calculated'],
    ['EPF', 'EPF', '', Math.round(epfBal()), '', 'Calculated'],
  ];
}

/** Budget report: limit, carried over, spent, left and percentage used for each budget. */
function reportBudget() {
  return [
    ['Category', 'Limit', 'Carried over', 'Spent', 'Left', '% used'],
    ...S.budgets.map(b => {
      const i = budInfo(b);
      return [b.cat, b.limit, i.carry, i.spent, i.left, Math.round(i.pct)];
    }),
  ];
}

/** Loan report: terms, outstanding balance and what has been paid for each loan. */
function reportLoan() {
  return [
    ['Loan', 'Lender', 'Principal', 'Rate', 'EMI', 'Outstanding', 'EMIs paid', 'Interest paid'],
    ...S.loans.map(l => {
      const i = loanInfo(l);
      return [
        l.name,
        l.lender,
        l.P,
        l.rate,
        l.emi,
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
    ...S.txns.map(t => [
      t.date,
      t.time,
      t.mer,
      mainOfTx(t),
      t.type,
      t.method,
      acctName(t.acct),
      t.to ? acctName(t.to) : '',
      t.amt,
      t.ref,
      (t.tags || []).join(' '),
      t.note,
      t.src,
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
  ['monthly', 'Monthly expense report', 'calendar-days', () => mlong(addM(CURM, -1))],
  ['annual', 'Annual financial report', 'calendar-range', () => CURM.slice(0, 4)],
  ['lifetime', 'Lifetime financial report', 'infinity', () => 'Since ' + mlab(S.start)],
  ['salary', 'Salary report', 'briefcase', () => S.sal.length + ' months'],
  ['cashflow', 'Cash flow report', 'arrow-left-right', () => 'Last 12 months'],
  ['networth', 'Net worth report', 'scale', () => 'Month by month'],
  ['investment', 'Investment report', 'chart-line', () => 'All holdings'],
  ['budget', 'Budget report', 'gauge', () => 'This period'],
  ['loan', 'Loan report', 'landmark', () => S.loans.length + ' loans'],
  ['all', 'All transactions', 'list', () => S.txns.length.toLocaleString('en-IN') + ' rows'],
];

/** One row of the reports list: icon, name, what it covers, and a link to the report. */
function reportListRow([k, n, i, s]) {
  return li({ icon: ibx(i, '#635BFF'), t1: n, t2: s(), go: 'report', p: { k } });
}

SC.reports = () => ({
  title: 'Reports',
  body: [
    `<div class="list">${REPORTS.map(reportListRow).join('')}</div>`,
    note('Open a report to view it, then export CSV or JSON.', 'info'),
  ].join(''),
});

/** Report title, a line saying what it covers, and the CSV / Excel / JSON export buttons. */
function reportHeader(r, rows, k) {
  return [
    `<div style="padding:6px 2px 10px"><div style="font-weight:700;font-size:20px">${r[1]}</div>`,
    [
      `<div class="small sub">`,
      `${esc(r[3]())} · ${rows.length - 1} rows · generated ${dlab(TD)}`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="g3" style="margin-bottom:12px">`,
      `<button class="btn sec" data-act="expCSV" data-k="${k}">`,
      `${ic('file-text')}CSV</button>`,
    ].join(''),
    `<button class="btn sec" data-act="expXLS" data-k="${k}">${ic('file-spreadsheet')}Excel</button>`,
    `<button class="btn sec" data-act="expJSON" data-k="${k}">${ic('file-json')}JSON</button></div>`,
  ].join('');
}

/** For each column, whether every data row holds a number (or nothing): such columns are right-aligned. */
function reportNumericColumns(rows) {
  return rows[0].map((_, j) => rows.slice(1).every(x => x[j] === '' || typeof x[j] == 'number'));
}

/** One table cell: numbers use Indian grouping (or dots when balances are hidden), text is escaped. */
function reportCell(c, j, numCols) {
  const text = typeof c == 'number' && numCols[j] ? (S.set.hide ? '••••' : fmtN(c)) : esc(c);
  return `<td style="text-align:${numCols[j] ? 'right' : 'left'}">${text}</td>`;
}

/** One data row of the report table. */
function reportTableRow(x, numCols) {
  return `<tr>${x.map((c, j) => reportCell(c, j, numCols)).join('')}</tr>`;
}

/** The report table: header and at most 60 data rows, with a note when the rest is cut off. */
function reportTable(rows, numCols) {
  const head = rows[0].map(h => `<th style="text-align:left">${esc(h)}</th>`).join('');
  const body = rows
    .slice(0, 61)
    .slice(1)
    .map(x => reportTableRow(x, numCols))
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

SC.report = p => {
  const r = REPORTS.find(x => x[0] == p.k);
  const rows = reportRows(p.k);
  const numCols = reportNumericColumns(rows);
  return {
    title: r[1],
    large: false,
    // The header and the table are joined with a newline and a space, exactly as the old template did.
    body: [reportHeader(r, rows, p.k), reportTable(rows, numCols)].join('\n '),
  };
};

A.expCSV = d => saveFile('finora-' + d.k + '-' + TD + '.csv', toCSV(reportRows(d.k)), 'text/csv');

A.expXLS = async d => {
  try {
    const X = await loadXLSX();
    const wb = X.utils.book_new();
    const ks = d.k == 'everything' ? REPORTS.map(r => r[0]) : [d.k];
    ks.forEach(k =>
      X.utils.book_append_sheet(
        wb,
        X.utils.aoa_to_sheet(reportRows(k)),
        (REPORTS.find(r => r[0] == k) || [0, k])[1].slice(0, 31)
      )
    );
    const out = X.write(wb, { type: 'array', bookType: 'xlsx' });
    await saveFile(
      'finora-' + d.k + '-' + TD + '.xlsx',
      new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    );
  } catch (e) {
    ask(
      'Excel export unavailable',
      'The Excel library couldn’t load here. Use CSV instead — it opens in Excel.',
      'OK',
      false,
      ''
    );
  }
};

A.expJSON = d => {
  const r = reportRows(d.k);
  const o = r.slice(1).map(x => Object.fromEntries(r[0].map((h, i) => [h, x[i]])));
  saveFile('finora-' + d.k + '-' + TD + '.json', JSON.stringify(o, null, 1), 'application/json');
};
