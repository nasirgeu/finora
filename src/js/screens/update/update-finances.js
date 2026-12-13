/**
 * Update finances
 *
 * One hub for adding data: manual entry, import, SMS, PDF.
 */

// UPDATE FINANCES — one place for manual entry and statement import
SC.update = () => {
  const hist = S.audit
    .filter(a =>
      /^(Added|Edited|Deleted|Imported|Approved|Recorded|Restored|Updated|Paid|Added to)/i.test(a.a)
    )
    .slice(0, 10);
  return {
    title: 'Update finances',
    body: [
      `<p class="hint"`,
      ` style="margin:0 0 12px">Enter things yourself, import a statement, or mix both. Everything goes into the same ledger and is checked against what you already have, so nothing is counted twice.</p>\n <div`,
      ` class="g2">`,
      `<button class="btn" data-act="updAdd">`,
      `${ic('plus')} Add manually</button>`,
      `<button class="btn sec" ${gp('import')}>`,
      `${ic('file-up')} Import statement</button>`,
      `</div>\n `,
      note(
        '<b>Statements:</b> CSV, Excel and text PDFs (bank, Paytm, credit card) can be imported. Always check the preview. Scanned PDFs and fund or broker statements aren’t supported yet.',
        'info'
      ),
      `\n <div class="sh">Recent updates</div>`,
      `<div class="list">`,
      hist
        .map(a =>
          li({ icon: ibx('history', '#8E8E93'), t1: esc(a.a), t2: esc(a.d) + ' · ' + esc(a.at) })
        )
        .join('') ||
        empty(
          'history',
          'No updates yet',
          'Add a transaction or import a statement to see it here.'
        ),
      `</div>`,
      S.audit.length
        ? `<button class="btn sec" style="margin-top:6px" ${gp('audit')}>Full history</button>`
        : '',
    ].join(''),
  };
};

const UPD = [
  [
    'Everyday',
    [
      ['exp', 'Expense (cash, UPI, card)', 'wallet'],
      ['inc', 'Income', 'coins'],
      ['sal', 'Salary and payslip', 'briefcase'],
      ['tr', 'Transfer between accounts', 'arrow-left-right'],
    ],
  ],
  [
    'Investments',
    [
      ['sip', 'Mutual fund SIP', 'chart-line'],
      ['stk', 'Stock or ETF', 'trending-up'],
      ['gld', 'Gold', 'gem'],
      ['fd', 'Fixed deposit', 'piggy-bank'],
      ['ppf', 'PPF deposit', 'landmark'],
      ['bal', 'PPF or EPF balance', 'scale'],
    ],
  ],
  [
    'Loans, cards and balances',
    [
      ['emi', 'Loan EMI or prepayment', 'hand-coins'],
      ['cc', 'Credit card spend', 'credit-card'],
      ['ccp', 'Pay a credit card bill', 'receipt-indian-rupee'],
      ['acc', 'Account balance', 'landmark'],
      ['oth', 'Other asset or debt', 'box'],
    ],
  ],
];

A.updAdd = () =>
  sheet({
    title: 'Add manually',
    body: UPD.map(([g, it]) =>
      [
        `<div class="sh" style="margin-left:4px">${g}</div>`,
        `<div class="list">`,
        it
          .map(([k, t, i]) =>
            li({ icon: ibx(i), t1: t, act: 'updGo', ds: 'data-k="' + k + '"', chev: 1 })
          )
          .join(''),
        `</div>`,
      ].join('')
    ).join(''),
  });

A.updGo = d => {
  closeSheet();
  const k = d.k;
  const ccd = S.cards[0];
  const m = {
    exp: () => A.add(),
    inc: () => A.addIncome(),
    sal: () => A.addSal(),
    tr: () =>
      txForm(
        {
          type: 'transfer',
          amt: '',
          mer: 'Transfer',
          cat: 'Transfer',
          acct: defAcct(),
          to: '',
          method: 'Bank transfer',
          date: TD,
          time: new Date().toTimeString().slice(0, 5),
          tags: [],
          note: '',
        },
        'Transfer between accounts'
      ),
    sip: () => A.addSip(),
    stk: () => A.addStock(),
    gld: () => A.addGold(),
    fd: () => A.addFd(),
    ppf: () => A.ppfAdd(),
    bal: () =>
      sheet({
        title: 'Update balance',
        body: [
          `<div class="list">`,
          li({ icon: ibx('landmark'), t1: 'PPF balance', act: 'ppfBal', chev: 1 }),
          li({ icon: ibx('building-2'), t1: 'EPF balance', act: 'epfBal', chev: 1 }),
          `</div>`,
        ].join(''),
      }),
    emi: () => go('loans'),
    cc: () =>
      ccd
        ? txForm(
            {
              type: 'expense',
              amt: '',
              mer: '',
              cat: 'Shopping',
              acct: ccd.id,
              method: 'Credit card',
              date: TD,
              time: new Date().toTimeString().slice(0, 5),
              tags: [],
              note: '',
              to: '',
            },
            'Credit card spend'
          )
        : toast('Add a credit card first', null, 'info'),
    ccp: () => go('cards'),
    acc: () => go('accounts'),
    oth: () => A.addNW(),
  };
  (m[k] || (() => {}))();
};
