/**
 * Demo data generator
 *
 * Deterministic sample data. Only reachable from the #demo URL (see core/demo-mode.js).
 * The fixed records are in demo-fixtures.js; this file adds the generated transactions.
 *
 * Order matters: everything below draws from one seeded random generator (ctx.R), so the steps
 * must run in this order to give the same data every time.
 */

function gen() {
  const ctx = demoContext();
  const { START } = ctx;
  const S = demoBaseState(START);
  addDemoFixtures(S, START);
  for (let k = START; k <= CURM; k = addM(k, 1)) addDemoMonth(ctx, S, k);
  addDemoOneOffTransactions(ctx, S);
  addDemoCardBillPayments(ctx, S);
  settleDemoLedger(ctx, S);
  S.navSeed = 1357;
  addDemoSmsInbox(S, ctx.T);
  S.audit = demoAuditLog(START, ctx.T);
  return S;
}

// Random helpers, the transaction list T and add(), which appends one demo transaction.
function demoContext() {
  const R = rng(97531);
  const ri = (a, b) => Math.round(a + R() * (b - a));
  const pick = a => a[Math.floor(R() * a.length)];
  const refn = () => String(Math.floor(5e11 + R() * 4.9e11));
  const fy0 = TODAY.getMonth() >= 3 ? TODAY.getFullYear() : TODAY.getFullYear() - 1;
  const START = fy0 - 5 + '-04';
  const T = [];
  let n = 0;
  const rt = () => pad(ri(8, 22)) + ':' + pad(ri(0, 59));
  const add = (d, amt, type, cat, mer, method, acct, x = {}) => {
    if (d > TD || amt <= 0) return;
    T.push({
      id: 'd' + ++n,
      date: d,
      time: x.time || rt(),
      amt: Math.round(amt),
      type,
      cat,
      mer,
      method,
      acct,
      to: x.to || '',
      note: x.note || '',
      tags: x.tags || [],
      ref: x.ref !== undefined ? x.ref : method == 'UPI' || method == 'Paytm' ? refn() : '',
      src: 'demo',
      loan: x.loan || '',
      rec: x.rec || '',
      sal: x.sal || '',
    });
  };
  return { R, ri, pick, fy0, START, T, add };
}

// The empty state object that the steps below fill in.
function demoBaseState(START) {
  const S = {
    v: 1,
    start: START,
    txns: [],
    sal: [],
    audit: [],
    files: [],
    dismissed: [],
    notifs: [],
    set: {
      theme: 'system',
      fmt: 'in',
      fyStart: 4,
      budDay: 1,
      lock: false,
      auto: 1,
      hide: false,
      saveRate: 20,
      notif: { sip: true, emi: true, bills: true, cash: true, budget: true, fd: true, card: true },
      onboarded: false,
      dash: {
        order: ['nw', 'month', 'safe', 'ive', 'recent', 'upcoming', 'insights', 'health'],
        off: [],
      },
    },
  };
  return S;
}

// The fixed records (accounts, cards, loans, FDs, SIPs ...).
function addDemoFixtures(S, START) {
  S.accounts = demoAccounts();
  S.cards = demoCards();
  S.loans = demoLoans();
  S.loans.forEach(l => (l.emi = emiOf(l.P, l.rate, l.n)));
  S.fds = demoFixedDeposits();
  S.gold = demoGold();
  S.goldRate = { k24: 12850, at: TD, src: 'Sample rate (not live)' };
  S.ppf = demoPpf(START);
  S.epf = demoEpf(START);
  S.mf = { nav: {}, navAt: TD + ' 09:02', lastCas: addM(CURM, -3) + '-12' };
  S.sips = demoSips(START);
  S.stocks = [];
  S.otherAssets = [];
  S.otherLiabs = [];
  S.budgets = demoBudgets();
  S.recurring = demoRecurring();
  S.rules = demoRules();
  S.insurance = demoInsurance();
  S.goals = demoGoals();
}

// One month of activity: salary, rent, groceries, bills, EMIs, SIP debits and so on.
function addDemoMonth({ R, ri, pick, fy0, START, add }, S, k) {
  const m = +k.slice(5);
  const fi = fyOf(k) - fy0 + 5;
  const yrs = mdiff(START, k) / 12;
  const inf = 1.06 ** yrs;
  const gross = Math.round((80000 * 1.1 ** fi) / 100) * 100;
  const basic = Math.round(gross * 0.4);
  const hra = Math.round(gross * 0.2);
  const other = Math.round(gross * 0.05);
  const special = gross - basic - hra - other;
  const pf = Math.round(basic * 0.12);
  const tds = Math.round(taxNew(gross * 12) / 12);
  const sr = {
    id: 'sal' + k,
    m: k,
    basic,
    hra,
    special,
    other,
    pf,
    tds,
    pt: 200,
    od: 0,
    ctc: Math.round((gross + pf + basic * 0.0481) * 12),
  };
  if (dayK(k, 1) <= TD) {
    S.sal.push(sr);
    add(
      dayK(k, 1),
      gross - pf - tds - 200,
      'income',
      'Salary',
      'Northwind Technologies · Salary',
      'Bank transfer',
      'hdfc',
      { ref: '', time: '09:12', sal: k }
    );
  }
  if (m == 3 && k > START)
    add(
      dayK(k, 15),
      Math.round(gross * 0.9),
      'income',
      'Bonus',
      'Northwind Technologies · Annual bonus',
      'Bank transfer',
      'hdfc',
      { ref: '' }
    );
  const rent = k < '2023-04' ? 15000 : k < '2025-04' ? 18000 : 22000;
  add(dayK(k, 1), rent, 'expense', 'Rent', 'House rent · Mr. Rao', 'Bank transfer', 'hdfc', {
    ref: '',
    time: '10:05',
    rec: 'rent',
  });
  for (let i = 0, c = ri(2, 3); i < c; i++) {
    const cc = R() < 0.35;
    add(
      dayK(k, ri(2, 28)),
      ri(1400, 4000) * inf,
      'expense',
      'Groceries',
      pick(['BigBasket', 'Blinkit', 'DMart', 'Zepto']),
      cc ? 'Credit card' : 'UPI',
      cc ? 'hdfccc' : 'hdfc'
    );
  }
  for (let i = 0, c = ri(4, 7); i < c; i++) {
    const p = R() < 0.3;
    add(
      dayK(k, ri(1, 28)),
      ri(160, 900) * inf ** 0.5,
      'expense',
      'Food',
      pick(['Swiggy', 'Zomato', 'Chai Point', 'Third Wave Coffee', "Domino's", 'Meghana Foods']),
      p ? 'Paytm' : 'UPI',
      'hdfc'
    );
  }
  const car = k >= '2024-07';
  for (let i = 0; i < 2; i++)
    add(
      dayK(k, ri(3, 27)),
      car ? ri(1900, 2900) : ri(500, 900),
      'expense',
      'Fuel',
      pick(['Indian Oil', 'HP Petrol', 'Shell']),
      'Credit card',
      'hdfccc'
    );
  for (let i = 0, c = ri(1, 3); i < c; i++)
    add(
      dayK(k, ri(1, 28)),
      ri(90, 650),
      'expense',
      'Travel',
      pick(['Uber', 'Ola', 'Rapido', 'Namma Metro']),
      'UPI',
      'hdfc'
    );
  if (R() < 0.22)
    add(
      dayK(k, ri(5, 25)),
      ri(2500, 9500),
      'expense',
      'Travel',
      pick(['IRCTC', 'IndiGo', 'MakeMyTrip']),
      'Credit card',
      'icicicc'
    );
  add(
    dayK(k, 8),
    (m >= 3 && m <= 6 ? ri(2000, 2900) : ri(900, 1700)) * inf ** 0.4,
    'expense',
    'Electricity',
    'BESCOM',
    'UPI',
    'hdfc'
  );
  add(dayK(k, 6), 1179, 'expense', 'Internet', 'ACT Fibernet', 'Credit card', 'icicicc', {
    rec: 'act',
  });
  add(
    dayK(k, 12),
    k < '2024-07' ? 299 : 349,
    'expense',
    'Mobile recharge',
    'Airtel Prepaid',
    'Paytm',
    'hdfc',
    { rec: 'airtel' }
  );
  add(dayK(k, 5), 649, 'expense', 'Subscriptions', 'Netflix', 'Credit card', 'icicicc', {
    rec: 'netflix',
  });
  add(dayK(k, 14), 119, 'expense', 'Subscriptions', 'Spotify', 'Credit card', 'icicicc');
  if (k >= '2023-01')
    add(dayK(k, 20), 149, 'expense', 'Subscriptions', 'YouTube Premium', 'Credit card', 'icicicc');
  if (m == 8)
    add(dayK(k, 18), 1499, 'expense', 'Subscriptions', 'Amazon Prime', 'Credit card', 'icicicc');
  if (k >= '2022-07')
    add(dayK(k, 3), k >= '2025-01' ? 1800 : 1500, 'expense', 'Gym', 'cult.fit', 'UPI', 'hdfc', {
      rec: 'gym',
    });
  for (let i = 0, c = ri(1, 2) + (m == 10 || m == 11 ? 1 : 0); i < c; i++) {
    const ic = R() < 0.7;
    add(
      dayK(k, ri(1, 28)),
      ri(600, 4200) * inf * (m == 10 || m == 11 ? 1.5 : 1),
      'expense',
      'Shopping',
      pick(['Amazon', 'Myntra', 'Flipkart', 'Decathlon', 'Croma']),
      'Credit card',
      ic ? 'icicicc' : 'hdfccc'
    );
  }
  for (let i = 0, c = ri(0, 2); i < c; i++)
    add(
      dayK(k, ri(1, 28)),
      ri(300, 1300),
      'expense',
      'Entertainment',
      pick(['PVR INOX', 'BookMyShow']),
      'UPI',
      'hdfc'
    );
  if (R() < 0.3)
    add(
      dayK(k, ri(1, 28)),
      ri(250, 1800),
      'expense',
      'Healthcare',
      'Apollo Pharmacy',
      'UPI',
      'hdfc'
    );
  if (R() < 0.1)
    add(dayK(k, ri(1, 28)), 600, 'expense', 'Healthcare', 'Practo consultation', 'UPI', 'hdfc');
  if (R() < 0.45)
    add(
      dayK(k, ri(1, 28)),
      ri(350, 1500),
      'expense',
      'Personal care',
      pick(['Urban Company', 'Naturals Salon']),
      'UPI',
      'hdfc'
    );
  if (R() < 0.3)
    add(
      dayK(k, ri(1, 28)),
      ri(500, 3200),
      'expense',
      'Household',
      pick(['IKEA', 'Urban Company cleaning', 'Pepperfry']),
      'Debit card',
      'hdfc'
    );
  if (R() < 0.07)
    add(
      dayK(k, ri(1, 28)),
      ri(499, 3499),
      'expense',
      'Education',
      pick(['Udemy', 'Coursera']),
      'Credit card',
      'hdfccc'
    );
  for (let i = 0, c = ri(2, 4); i < c; i++) {
    const p = pick([
      ['Auto rickshaw', 'Travel'],
      ['Tea stall', 'Food'],
      ['Parking', 'Miscellaneous'],
      ['Vegetable vendor', 'Groceries'],
      ['Tips', 'Miscellaneous'],
    ]);
    add(dayK(k, ri(1, 28)), ri(30, 400), 'expense', p[1], p[0], 'Cash', 'cash', { ref: '' });
  }
  add(
    dayK(k, ri(1, 9)),
    700,
    'transfer',
    'Transfer',
    'ATM withdrawal · HDFC',
    'Debit card',
    'hdfc',
    { to: 'cash', ref: '' }
  );
  add(
    dayK(k, 4),
    Math.round((10000 * 1.05 ** Math.floor(yrs)) / 500) * 500,
    'expense',
    'Miscellaneous',
    'Sent to Ammi · family support',
    'UPI',
    'hdfc',
    { tags: ['family'] }
  );
  add(
    dayK(k, 2),
    5000,
    'transfer',
    'Transfer',
    'Transfer to ICICI · emergency',
    'Bank transfer',
    'hdfc',
    { to: 'icici', ref: '' }
  );
  add(dayK(k, 2), 7500, 'transfer', 'Transfer', 'Transfer to SBI', 'Bank transfer', 'hdfc', {
    to: 'sbi',
    ref: '',
  });
  if (m == 4)
    add(
      dayK(k, 10),
      Math.round(16800 * 1.06 ** Math.floor(yrs)),
      'expense',
      'Insurance',
      'Star Health premium',
      'UPI',
      'hdfc'
    );
  if (m == 7) add(dayK(k, 2), 12000, 'expense', 'Insurance', 'HDFC Life premium', 'UPI', 'hdfc');
  if (m == 6 && k >= '2025-06')
    add(
      dayK(k, 5),
      14500,
      'expense',
      'Insurance',
      'ICICI Lombard car insurance',
      'Credit card',
      'icicicc'
    );
  if (k >= S.sips[0].start.slice(0, 7))
    add(
      dayK(k, 5),
      8000,
      'transfer',
      'Investment',
      'SIP · Parag Parikh Flexi Cap',
      'Bank transfer',
      'hdfc',
      { to: 'mf:ppfas', ref: '' }
    );
  if (k >= '2023-01')
    add(
      dayK(k, 10),
      7000,
      'transfer',
      'Investment',
      'SIP · UTI Nifty 50 Index',
      'Bank transfer',
      'hdfc',
      { to: 'mf:uti', ref: '' }
    );
  if (m == 3 && k > START)
    add(dayK(k, 25), 50000, 'transfer', 'Investment', 'PPF deposit', 'Bank transfer', 'sbi', {
      to: 'ppf',
      ref: '',
    });
  if ([3, 6, 9, 12].includes(m)) {
    const d = dayK(k, 31);
    add(d, ri(500, 1300), 'income', 'Interest', 'HDFC savings interest', 'Bank transfer', 'hdfc', {
      ref: '',
    });
    add(d, ri(300, 800), 'income', 'Interest', 'SBI savings interest', 'Bank transfer', 'sbi', {
      ref: '',
    });
    add(
      d,
      ri(1200, 2400),
      'income',
      'Interest',
      'ICICI savings interest',
      'Bank transfer',
      'icici',
      { ref: '' }
    );
  }
  add(
    dayK(k, 20),
    ri(80, 350),
    'income',
    'Cashback',
    'HDFC Millennia cashback',
    'Other',
    'hdfccc',
    { ref: '' }
  );
  if (R() < 0.15)
    add(
      dayK(k, ri(1, 28)),
      ri(300, 2200),
      'income',
      'Refunds',
      'Amazon refund',
      'Credit card',
      'icicicc',
      { ref: '' }
    );
}

// One-off events with fixed dates: gold purchases, FD funding, loan disbursals.
function addDemoOneOffTransactions({ add }, S) {
  [
    ['2023-06-18', 25000],
    ['2024-02-22', 40000],
    ['2025-09-12', 35000],
  ].forEach(([d, a]) =>
    add(d, a, 'income', 'Freelance', 'Freelance design project', 'Bank transfer', 'icici', {
      ref: '',
    })
  );
  add(
    '2023-08-14',
    50000,
    'transfer',
    'Investment',
    'Lump sum · Motilal Oswal Midcap',
    'Bank transfer',
    'icici',
    { to: 'mf:mosl', ref: '' }
  );
  add(
    '2024-11-20',
    25000,
    'transfer',
    'Investment',
    'Lump sum · Motilal Oswal Midcap',
    'Bank transfer',
    'icici',
    { to: 'mf:mosl', ref: '' }
  );
  add(
    '2022-10-24',
    96000,
    'transfer',
    'Investment',
    'Tanishq · gold necklace',
    'Debit card',
    'hdfc',
    { to: 'gold:g1', ref: '' }
  );
  add('2023-11-10', 59500, 'transfer', 'Investment', 'SBI gold coin', 'Bank transfer', 'sbi', {
    to: 'gold:g2',
    ref: '',
  });
  add('2025-01-15', 47600, 'transfer', 'Investment', 'Paytm Gold · digital gold', 'Paytm', 'hdfc', {
    to: 'gold:g3',
  });
  S.fds.forEach(f =>
    add(
      f.start,
      f.P,
      'transfer',
      'Investment',
      'Fixed deposit · ' + f.bank,
      'Bank transfer',
      f.acct,
      { to: 'fd:' + f.id, ref: '' }
    )
  );
  add(
    '2024-06-20',
    200000,
    'transfer',
    'Transfer',
    'Maruti Suzuki · car down payment',
    'Bank transfer',
    'icici',
    { to: 'asset:car', ref: '', note: 'Vehicle is not counted in net worth' }
  );
  add(
    '2026-01-07',
    200000,
    'transfer',
    'Transfer',
    'Personal loan disbursal · ICICI',
    'Bank transfer',
    'loan:pl',
    { to: 'hdfc', ref: '' }
  );
  add(
    '2026-01-15',
    185000,
    'expense',
    'Household',
    'Home renovation · Livspace',
    'Bank transfer',
    'hdfc',
    { ref: '', note: 'Paid using the personal loan' }
  );
  S.loans.forEach(l =>
    sched(l).forEach(s =>
      add(s.date, s.emi, 'expense', 'EMI', l.name + ' EMI · ' + l.lender, 'Bank transfer', l.acct, {
        ref: '',
        loan: l.id,
        time: '07:30',
      })
    )
  );
}

// Credit card bills: month k spends are paid on the due date of the next month.
function addDemoCardBillPayments({ T, add }, S) {
  S.cards.forEach(c => {
    const bym = {};
    T.filter(t => t.acct == c.id).forEach(t => {
      const k = mkOf(t.date);
      bym[k] = (bym[k] || 0) + (t.type == 'expense' ? t.amt : -t.amt);
    });
    Object.entries(bym).forEach(([k, v]) => {
      if (v > 0)
        add(
          dayK(addM(k, 1), c.due),
          v,
          'transfer',
          'Card payment',
          c.name + ' bill payment',
          'Bank transfer',
          'hdfc',
          { to: c.id, ref: '' }
        );
    });
  });
}

// Sorts the ledger, fingerprints it, and sets opening balances so today's balances hit the targets.
function settleDemoLedger({ T }, S) {
  T.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  T.forEach(t => (t.fp = fpOf(t)));
  S.txns = T;
  // opening balances so today's balance matches the target
  S.accounts.forEach(a => {
    let f = 0;
    T.forEach(t => {
      if (t.acct == a.id) f += t.type == 'income' ? t.amt : -t.amt;
      if (t.to == a.id) f += t.amt;
    });
    a.open = a.target - f;
    delete a.target;
  });
  S.cards.forEach(c => (c.open = 0));
}

// Sample bank SMS messages (simulated; shown only in demo mode).
function addDemoSmsInbox(S, T) {
  // SMS inbox (simulated)
  const hd = T.find(t => t.acct == 'hdfc' && t.method == 'UPI' && t.ref && t.type == 'expense');
  const y1 = addD(TD, -1);
  const y2 = addD(TD, -2);
  const f = s => {
    const d = pd(s);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2);
  };
  const f2 = s => {
    const d = pd(s);
    return pad(d.getDate()) + MN[d.getMonth()] + String(d.getFullYear()).slice(2);
  };
  const f3 = s => {
    const d = pd(s);
    return pad(d.getDate()) + '-' + MN[d.getMonth()] + '-' + String(d.getFullYear()).slice(2);
  };
  S.inbox = [
    {
      id: 'm1',
      from: 'HDFCBK',
      at: TD + ' 13:42',
      text: `Sent Rs.486.00 From HDFC Bank A/C *4821 To SWIGGY On ${f(TD)} Ref 634512987654 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808`,
      st: 'new',
    },
    {
      id: 'm2',
      from: 'SBIUPI',
      at: y1 + ' 19:05',
      text: `Dear UPI user A/C X1093 debited by 1240.0 on date ${f2(y1)} trf to BIGBASKET Refno 634498712345. If not u? call 1800111109. -SBI`,
      st: 'new',
    },
    {
      id: 'm3',
      from: 'ICICIB',
      at: y1 + ' 21:17',
      text: `INR 2,499.00 spent using ICICI Bank Card XX0934 on ${f3(y1)} on AMAZON PAY IN. Avl Limit: INR 1,12,340.00. If not you, call 1800 2662/SMS BLOCK 0934 to 9215676766`,
      st: 'new',
    },
    {
      id: 'm4',
      from: 'HDFCBK',
      at: y2 + ' 18:30',
      text: `Rs.1500.00 credited to HDFC Bank A/c XX4821 on ${f(y2).replace(/\//g, '-')} from VPA rahul.k@okaxis (UPI 634411223344)`,
      st: 'new',
    },
    {
      id: 'm5',
      from: 'PAYTM',
      at: y2 + ' 08:10',
      text: `Paid Rs.120 to Third Wave Coffee from Paytm UPI. UPI Ref: 634377889911`,
      st: 'new',
    },
  ];
  if (hd)
    S.inbox.push({
      id: 'm6',
      from: 'HDFCBK',
      at: hd.date + ' ' + hd.time,
      text: `Sent Rs.${hd.amt}.00 From HDFC Bank A/C *4821 To ${hd.mer.toUpperCase()} On ${f(hd.date)} Ref ${hd.ref} Not You? Call 18002586161`,
      st: 'new',
    });
}

function demoAuditLog(START, T) {
  return [
    {
      at: TD + ' 09:00',
      a: 'Demo data created',
      d: T.length + ' transactions across ' + (mdiff(START, CURM) + 1) + ' months',
    },
  ];
}
