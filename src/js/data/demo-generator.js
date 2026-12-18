/**
 * Demo data generator
 *
 * Deterministic sample data, only reachable from the #demo URL (see core/demo-mode.js).
 * generateDemoState() builds the base state from demo-fixtures.js, runs the monthly steps
 * (demo-months.js), then adds one-off transactions, card bill payments and the closing
 * balances. Everything draws from one seeded random generator (ctx.R), so the steps must run
 * in this order to give the same data every time.
 */

function generateDemoState() {
    const ctx = demoContext();
    const { START } = ctx;
    const S = demoBaseState(START);
    addDemoFixtures(S, START);
    for (let k = START; k <= CURRENT_MONTH_KEY; k = addMonths(k, 1)) addDemoMonth(ctx, S, k);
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
    const R = seededRandom(97531);
    const ri = (a, b) => Math.round(a + R() * (b - a));
    const pick = (a) => a[Math.floor(R() * a.length)];
    const refn = () => String(Math.floor(5e11 + R() * 4.9e11));
    const fy0 = TODAY.getMonth() >= 3 ? TODAY.getFullYear() : TODAY.getFullYear() - 1;
    const START = fy0 - 5 + '-04';
    const T = [];
    let n = 0;
    const rt = () => padTwoDigits(ri(8, 22)) + ':' + padTwoDigits(ri(0, 59));
    const add = (d, amt, type, cat, mer, method, acct, x = {}) => {
        if (d > TODAY_KEY || amt <= 0) return;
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
            ref: x.ref !== undefined ? x.ref : method === 'UPI' || method === 'Paytm' ? refn() : '',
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
            notif: {
                sip: true,
                emi: true,
                bills: true,
                cash: true,
                budget: true,
                fd: true,
                card: true,
            },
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
    S.loans.forEach((l) => (l.emi = computeEmi(l.P, l.rate, l.n)));
    S.fds = demoFixedDeposits();
    S.gold = demoGold();
    S.goldRate = { k24: 12850, at: TODAY_KEY, src: 'Sample rate (not live)' };
    S.ppf = demoPpf(START);
    S.epf = demoEpf(START);
    S.mf = {
        nav: {},
        navAt: TODAY_KEY + ' 09:02',
        lastCas: addMonths(CURRENT_MONTH_KEY, -3) + '-12',
    };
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

// One-off events with fixed dates: gold purchases, FD funding, loan disbursals.
function addDemoOneOffTransactions({ add }, S) {
    [
        ['2023-06-18', 25000],
        ['2024-02-22', 40000],
        ['2025-09-12', 35000],
    ].forEach(([d, a]) =>
        add(d, a, 'income', 'Freelance', 'Freelance design project', 'Bank transfer', 'icici', {
            ref: '',
        }),
    );
    add(
        '2023-08-14',
        50000,
        'transfer',
        'Investment',
        'Lump sum · Motilal Oswal Midcap',
        'Bank transfer',
        'icici',
        { to: 'mf:mosl', ref: '' },
    );
    add(
        '2024-11-20',
        25000,
        'transfer',
        'Investment',
        'Lump sum · Motilal Oswal Midcap',
        'Bank transfer',
        'icici',
        { to: 'mf:mosl', ref: '' },
    );
    add(
        '2022-10-24',
        96000,
        'transfer',
        'Investment',
        'Tanishq · gold necklace',
        'Debit card',
        'hdfc',
        { to: 'gold:g1', ref: '' },
    );
    add('2023-11-10', 59500, 'transfer', 'Investment', 'SBI gold coin', 'Bank transfer', 'sbi', {
        to: 'gold:g2',
        ref: '',
    });
    add(
        '2025-01-15',
        47600,
        'transfer',
        'Investment',
        'Paytm Gold · digital gold',
        'Paytm',
        'hdfc',
        {
            to: 'gold:g3',
        },
    );
    S.fds.forEach((f) =>
        add(
            f.start,
            f.P,
            'transfer',
            'Investment',
            'Fixed deposit · ' + f.bank,
            'Bank transfer',
            f.acct,
            { to: 'fd:' + f.id, ref: '' },
        ),
    );
    add(
        '2024-06-20',
        200000,
        'transfer',
        'Transfer',
        'Maruti Suzuki · car down payment',
        'Bank transfer',
        'icici',
        { to: 'asset:car', ref: '', note: 'Vehicle is not counted in net worth' },
    );
    add(
        '2026-01-07',
        200000,
        'transfer',
        'Transfer',
        'Personal loan disbursal · ICICI',
        'Bank transfer',
        'loan:pl',
        { to: 'hdfc', ref: '' },
    );
    add(
        '2026-01-15',
        185000,
        'expense',
        'Household',
        'Home renovation · Livspace',
        'Bank transfer',
        'hdfc',
        { ref: '', note: 'Paid using the personal loan' },
    );
    S.loans.forEach((loan) =>
        amortisationSchedule(loan).forEach((s) =>
            add(
                s.date,
                s.emi,
                'expense',
                'EMI',
                loan.name + ' EMI · ' + loan.lender,
                'Bank transfer',
                loan.acct,
                {
                    ref: '',
                    loan: loan.id,
                    time: '07:30',
                },
            ),
        ),
    );
}

// Credit card bills: month k spends are paid on the due date of the next month.
function addDemoCardBillPayments({ T, add }, S) {
    S.cards.forEach((c) => {
        const bym = {};
        T.filter((t) => t.acct == c.id).forEach((t) => {
            const k = monthKeyOf(t.date);
            bym[k] = (bym[k] || 0) + (t.type === 'expense' ? t.amt : -t.amt);
        });
        Object.entries(bym).forEach(([k, v]) => {
            if (v > 0)
                add(
                    dateInMonth(addMonths(k, 1), c.due),
                    v,
                    'transfer',
                    'Card payment',
                    c.name + ' bill payment',
                    'Bank transfer',
                    'hdfc',
                    { to: c.id, ref: '' },
                );
        });
    });
}

// Sorts the ledger, fingerprints it, and sets opening balances so today's balances hit the targets.
function settleDemoLedger({ T }, S) {
    T.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    T.forEach((t) => (t.fp = fingerprintOf(t)));
    S.txns = T;
    // opening balances so today's balance matches the target
    S.accounts.forEach((a) => {
        let f = 0;
        T.forEach((t) => {
            if (t.acct == a.id) f += t.type === 'income' ? t.amt : -t.amt;
            if (t.to == a.id) f += t.amt;
        });
        a.open = a.target - f;
        delete a.target;
    });
    S.cards.forEach((c) => (c.open = 0));
}
