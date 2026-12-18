// large-data.js — big synthetic dataset shaped like a real user's (28 months, ~2,600 expenses, salary, 4
// banks,
// 3 cards, 5 custom funds, FDs, gold, a loan). Checks that every total reconciles. No real data.
// Prints ALL LARGE-DATA CHECKS PASSED
const { chromium } = require('playwright');
let bad = 0;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};
(async () => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() == 'error' && errs.push(m.text()));
    await p.goto('file://' + process.cwd() + '/index.html#demo');
    await p.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await p.click('#obn').catch(() => {});
        await p.waitForTimeout(80);
    }
    const info = await p.evaluate(() => {
        let seed = 7;
        const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const S = FIN.state();
        const mk = (id, name) => ({
            id,
            name,
            kind: 'Bank',
            type: 'Savings account',
            provider: '',
            sub: '',
            last: '',
            open: Math.round(R() * 900),
        });
        Object.assign(S, {
            txns: [],
            empty: true,
            start: '2024-09',
            sal: [],
            files: [],
            inbox: [],
            goals: [],
            budgets: [],
            recurring: [],
            insurance: [],
            reminders: [],
            otherLiabs: [],
            stocks: [],
            gold: [],
            sips: [],
            otherAssets: [],
            accounts: [
                mk('a1', 'Bank 1'),
                mk('a2', 'Bank 2'),
                mk('a3', 'Bank 3'),
                mk('a4', 'Salary bank'),
            ],
            cards: [1, 2, 3].map((i) => ({
                id: 'c' + i,
                name: 'Card ' + i,
                bank: 'X',
                last: '',
                limit: 100000,
                bill: 1,
                due: 20,
                fee: 0,
                waive: 0,
                rate: 42,
                benefits: '',
                color: '#3A7BD5',
                open: 0,
            })),
            cfunds: [1, 2, 3, 4, 5].map((i) => ({
                id: 'cf' + i,
                name: 'Fund ' + i,
                cat: 'Other',
                units: 100 * i,
                inv: 9000 * i,
                since: '2025-01-01',
                col: '#635BFF',
            })),
            fds: [
                {
                    id: 'f1',
                    bank: 'X',
                    P: 600000,
                    rate: 6.25,
                    start: '2026-10-20',
                    months: 12,
                    comp: 4,
                    type: 'Cumulative',
                    acct: 'a1',
                    remind: true,
                },
            ],
            loans: [
                {
                    id: 'l1',
                    name: 'Loan',
                    lender: 'X',
                    type: 'Personal',
                    P: 595000,
                    rate: 11.4,
                    n: 24,
                    emi: 27842,
                    first: '2026-11-22',
                    disb: '2026-10-14',
                    acct: 'a1',
                },
            ],
        });
        S.mf.nav = {};
        [1, 2, 3, 4, 5].forEach((i) => (S.mf.nav['cf' + i] = 100 + i * 7));
        FIN.buildNav();
        S.gold = [
            {
                id: 'g1',
                type: 'Digital',
                karat: 24,
                g: 7,
                price: 80000,
                date: '2026-01-01',
                note: '',
            },
        ];
        let n = 0;
        const T = (o) => ({
            id: 't' + n++,
            time: '12:00',
            sub: '',
            method: 'UPI',
            to: '',
            note: '',
            tags: [],
            ref: '',
            src: 'import',
            acct: 'a1',
            ...o,
        });
        const cats = [
            'Food & Dining',
            'Shopping',
            'Transport',
            'Bills',
            'Housing',
            'Health',
            'Other',
        ];
        let exp = 0,
            inc = 0;
        for (let m = 0; m < 28; m++) {
            const y = 2024 + Math.floor((8 + m) / 12),
                mo = ((8 + m) % 12) + 1;
            const k = y + '-' + String(mo).padStart(2, '0');
            const sal = 70000 + Math.round(R() * 30000);
            S.txns.push(
                T({
                    date: k + '-28',
                    amt: sal,
                    type: 'income',
                    cat: 'Salary',
                    mer: 'Salary',
                    acct: 'a4',
                }),
            );
            inc += sal;
            S.txns.push(
                T({
                    date: k + '-28',
                    time: '13:00',
                    amt: sal,
                    type: 'transfer',
                    cat: 'Transfer',
                    mer: 'Sweep',
                    acct: 'a4',
                    to: 'a1',
                }),
            );
            for (let i = 0; i < 93; i++) {
                const a = Math.round(20 + R() * R() * 900);
                const acct = ['a1', 'a2', 'a3', 'c1', 'c2', 'c3'][Math.floor(R() * 6)];
                S.txns.push(
                    T({
                        date: k + '-' + String(1 + Math.floor(R() * 27)).padStart(2, '0'),
                        amt: a,
                        type: 'expense',
                        cat: cats[Math.floor(R() * 7)],
                        mer: 'Item ' + i,
                        acct,
                    }),
                );
                exp += a;
            }
        }
        S.txns.push(
            T({
                date: '2026-10-20',
                amt: 600000,
                type: 'transfer',
                cat: 'Investment',
                mer: 'FD',
                acct: 'a1',
                to: 'fd:f1',
            }),
        );
        S.txns.push(
            T({
                date: '2026-11-22',
                amt: 27842,
                type: 'expense',
                cat: 'EMI',
                mer: 'EMI 1',
                loan: 'l1',
                acct: 'a1',
            }),
        );
        exp += 27842;
        FIN.saveState();
        const c = FIN.calc;
        const nw = c.netWorth();
        const bank = S.accounts.reduce((s, a) => s + c.accountBalance(a.id), 0);
        const opens = S.accounts.reduce((s, a) => s + a.open, 0);
        const outInv = 600000;
        const cardOut = S.cards.reduce((s, x) => s + c.cardOutstanding(x.id), 0);
        const cardSpend = S.txns
            .filter((t) => t.acct[0] == 'c' && t.type == 'expense')
            .reduce((s, t) => s + t.amt, 0);
        const li = c.loanInfo(S.loans[0]);
        const mf = c.mutualFundSummary();
        return {
            n: S.txns.length,
            exp,
            inc,
            bank,
            opens,
            outInv,
            cardOut,
            cardSpend,
            nwA: nw.A,
            nwL: nw.L,
            nwNet: nw.net,
            partsA: nw.parts.reduce((s, x) => s + x.val, 0),
            partsL: nw.lp.reduce((s, x) => s + x.val, 0),
            mfVal: mf.val,
            mfInv: mf.inv,
            mfPart: nw.parts.find((x) => x.k == 'mf').val,
            loanOut: li.out,
            loanPrin: li.prinPaid,
            P: 595000,
            life: (() => {
                const a = c.monthlyAggregates();
                let e = 0;
                a.keys.forEach((k) => (e += a.by[k] ? a.by[k].exp : 0));
                return e;
            })(),
            fd: nw.parts.find((x) => x.k == 'fd').val,
        };
    });
    console.log(JSON.stringify(info));
    ok(info.n > 2600, 'dataset has ' + info.n + ' transactions');
    ok(
        Math.abs(info.bank - (info.opens + info.inc - (info.exp - info.cardSpend) - info.outInv)) <
            1,
        'bank balances = openings + income − bank spending − money moved to FD',
    );
    ok(info.cardOut == info.cardSpend, 'card dues = card spending');
    ok(
        Math.abs(info.nwA - info.partsA) < 1 &&
            Math.abs(info.nwL - info.partsL) < 1 &&
            Math.abs(info.nwNet - (info.nwA - info.nwL)) < 1,
        'net worth = assets − liabilities, parts add up',
    );
    ok(
        Math.abs(info.mfVal - info.mfPart) < 1,
        'mutual fund value in net worth equals the fund screen',
    );
    ok(
        Math.abs(info.loanOut + info.loanPrin - info.P) < 1,
        'loan outstanding + principal repaid = loan amount',
    );
    ok(
        info.fd > 600000 && info.fd < 610000,
        'FD value is principal plus a little accrued interest (' + Math.round(info.fd) + ')',
    );
    ok(
        Math.abs(info.life - info.exp) < 1,
        'lifetime expense total equals the sum of every expense (' + Math.round(info.life) + ')',
    );
    for (const s of [
        'home',
        'networth',
        'accounts',
        'cards',
        'loans',
        'mf',
        'fd',
        'gold',
        'budgets',
        'health',
        'cfo',
    ])
        await p.evaluate(
            (s) => FIN.goToTab(['mf', 'fd', 'gold'].includes(s) ? 'inv' : 'more', s, {}),
            s,
        );
    await p.waitForTimeout(100);
    ok(
        await p.evaluate(
            () =>
                ![...document.querySelectorAll('.note')].some((n) =>
                    n.textContent.includes('hit an error'),
                ),
        ),
        'screens render with the large dataset',
    );
    // recent transactions must be the newest ones even when records arrive in any order (e.g. imports, restores)
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.sort(() => Math.random() - 0.5);
        FIN.saveState();
    });
    await p.reload();
    await p.waitForTimeout(700);
    const top = await p.evaluate(() => {
        const t = FIN.state().txns;
        return { first: t[0].date, max: t.reduce((m, x) => (x.date > m ? x.date : m), '') };
    });
    ok(
        top.first == top.max,
        'after a reload the newest transaction is first, so Recent shows the latest (' +
            top.first +
            ')',
    );
    ok(errs.length == 0, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'LARGE-DATA CHECKS FAILED' : 'ALL LARGE-DATA CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
