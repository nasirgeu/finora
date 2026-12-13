/**
 * Reports and export
 *
 * CSV, Excel and JSON exports.
 */

function monthlyReport() {
  const tx = S.txns;
  const k = addM(CURM, -1);
  return [
    ['Date', 'Merchant', 'Category', 'Type', 'Method', 'Account', 'Amount'],
    ...tx
      .filter(t => mkOf(t.date) == k)
      .map(t => [t.date, t.mer, mainOfTx(t), t.type, t.method, acctName(t.acct), t.amt]),
  ];
}

function annualReport() {
  const c = agg();
  const y = +CURM.slice(0, 4);
  return [
    ['Month', 'Income', 'Expenses', 'Savings', 'Savings rate %'],
    ...c.keys
      .filter(x => +x.slice(0, 4) == y)
      .map(x => [x, c.by[x].inc, c.by[x].exp, c.by[x].sav, Math.round(c.by[x].rate)]),
  ];
}

function lifetimeReport() {
  const c = agg();
  return [
    ['Year', 'Income', 'Expenses', 'Savings'],
    ...[...new Set(c.keys.map(x => x.slice(0, 4)))].map(yy => {
      const b = c.keys.filter(x => x.startsWith(yy)).map(x => c.by[x]);
      return [yy, sum(b, z => z.inc), sum(b, z => z.exp), sum(b, z => z.sav)];
    }),
  ];
}

function salaryReport() {
  return !S.sal.length
    ? [
        ['Month', 'Salary credited', 'Credits'],
        ...Object.entries(
          S.txns.filter(isSalTx).reduce((o, t) => {
            const k = mkOf(t.date);
            o[k] = o[k] || [0, 0];
            o[k][0] += t.amt;
            o[k][1]++;
            return o;
          }, {})
        )
          .sort()
          .map(([k, v]) => [k, v[0], v[1]]),
      ]
    : [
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

function cashFlowReport() {
  const c = agg();
  return [
    ['Month', 'Money in', 'Money out', 'Net'],
    ...c.keys.slice(-12).map(x => [x, c.by[x].inc, c.by[x].exp, c.by[x].sav]),
  ];
}

function netWorthReport() {
  return [['Month end', 'Net worth'], ...nwHist().map(h => [h.k, Math.round(h.v)])];
}

function investmentReport() {
  return [
    ['Holding', 'Type', 'Invested', 'Current value', 'Return %', 'Value basis'],
    ...mfAll().fs.map(f => [
      f.name,
      'Mutual fund',
      Math.round(f.inv),
      Math.round(f.val),
      f.ret.toFixed(2),
      isDemo() ? 'Simulated NAV' : 'NAV entered by you',
    ]),
    ...goldAll().h.map(g => [
      g.type + ' ' + g.g + 'g',
      'Gold',
      g.price,
      Math.round(g.val),
      g.ret.toFixed(2),
      isDemo() ? 'Estimated (demo rate)' : 'Estimated at your gold rate',
    ]),
    ...fdAll().h.map(f => [
      f.bank + ' FD',
      'Fixed deposit',
      f.P,
      Math.round(f.val),
      (((f.val - f.P) / f.P) * 100).toFixed(2),
      'Calculated',
    ]),
    ['PPF', 'PPF', '', Math.round(ppfBal()), '', 'Calculated'],
    ['EPF', 'EPF', '', Math.round(epfBal()), '', 'Calculated'],
  ];
}

function budgetReport() {
  return [
    ['Category', 'Limit', 'Carried over', 'Spent', 'Left', '% used'],
    ...S.budgets.map(b => {
      const i = budInfo(b);
      return [b.cat, b.limit, i.carry, i.spent, i.left, Math.round(i.pct)];
    }),
  ];
}

function loanReport() {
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

function allTransactionsReport() {
  const tx = S.txns;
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
    ...tx.map(t => [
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

// kind -> function returning the rows (first row is the header). Add a report here and in REPORTS.
const REPORT_BUILDERS = {
  monthly: monthlyReport,
  annual: annualReport,
  lifetime: lifetimeReport,
  salary: salaryReport,
  cashflow: cashFlowReport,
  networth: netWorthReport,
  investment: investmentReport,
  budget: budgetReport,
  loan: loanReport,
  all: allTransactionsReport,
};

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

SC.reports = () => ({
  title: 'Reports',
  body: [
    `<div class="list">`,
    REPORTS.map(([k, n, i, s]) =>
      li({ icon: ibx(i, '#635BFF'), t1: n, t2: s(), go: 'report', p: { k } })
    ).join(''),
    `</div>`,
    note('Open a report to view it, then export CSV or JSON.', 'info'),
  ].join(''),
});

SC.report = p => {
  const r = REPORTS.find(x => x[0] == p.k);
  const rows = reportRows(p.k);
  const show = rows.slice(0, 61);
  const numCols = rows[0].map((_, j) =>
    rows.slice(1).every(x => x[j] === '' || typeof x[j] == 'number')
  );
  return {
    title: r[1],
    large: false,
    body: [
      `<div style="padding:6px 2px 10px">`,
      `<div style="font-weight:700;font-size:20px">${r[1]}</div>`,
      `<div class="small sub">`,
      `${esc(r[3]())} · ${rows.length - 1} rows · generated ${dlab(TD)}`,
      `</div>`,
      `</div>`,
      `<div class="g3" style="margin-bottom:12px">`,
      `<button class="btn sec" data-act="expCSV" data-k="${p.k}">`,
      `${ic('file-text')}CSV</button>`,
      `<button class="btn sec" data-act="expXLS" data-k="${p.k}">`,
      `${ic('file-spreadsheet')}Excel</button>`,
      `<button class="btn sec" data-act="expJSON" data-k="${p.k}">`,
      `${ic('file-json')}JSON</button>`,
      `</div>\n <div class="card" style="padding:6px 10px;overflow-x:auto">`,
      `<table class="tb">`,
      `<thead>`,
      `<tr>`,
      rows[0].map(h => `<th style="text-align:${'left'}">${esc(h)}</th>`).join(''),
      `</tr>`,
      `</thead>`,
      `<tbody>`,
      show
        .slice(1)
        .map(x =>
          [
            `<tr>`,
            x
              .map((c, j) =>
                [
                  `<td style="text-align:${numCols[j] ? 'right' : 'left'}">`,
                  typeof c == 'number' && numCols[j] ? (S.set.hide ? '••••' : fmtN(c)) : esc(c),
                  `</td>`,
                ].join('')
              )
              .join(''),
            `</tr>`,
          ].join('')
        )
        .join(''),
      `</tbody>`,
      `</table>`,
      rows.length > 61
        ? [
            `<div class="tiny sub" style="padding:6px 0">Showing 60 of ${rows.length - 1} rows — export for everything.</div>`,
          ].join('')
        : '',
      `</div>`,
    ].join(''),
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
