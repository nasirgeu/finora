// savings-view.js — Actual savings, Overall progress and Net worth stay separate. Prints ALL
// SAVINGS-VIEW CHECKS PASSED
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
    const setup = () =>
        p.evaluate(() => {
            const S = FIN.state();
            Object.assign(S, {
                empty: true,
                start: '2026-01',
                txns: [],
                sal: [],
                sips: [],
                fds: [],
                gold: [],
                stocks: [],
                loans: [],
                cards: [],
                otherAssets: [],
                recurring: [],
                given: [],
                cfunds: [],
                accounts: [
                    {
                        id: 'a',
                        name: 'A',
                        kind: 'Bank',
                        type: 'Savings account',
                        provider: 'A',
                        sub: '',
                        last: '',
                        open: 0,
                    },
                ],
            });
            S.ppf.bal0 = 0;
            S.ppf.manual = null;
            S.epf.bal0 = 0;
            S.epf.manual = null;
            FIN.saveState();
        });
    await setup();
    // loan of 6,00,000 received, all of it put into an FD
    await p.evaluate(() => {
        const S = FIN.state();
        const T = (o) => ({
            id: 't' + Math.random(),
            time: '10:00',
            cat: 'Transfer',
            mer: 'x',
            method: 'Bank transfer',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
            ...o,
        });
        S.loans = [
            {
                id: 'l1',
                name: 'L',
                lender: 'X',
                type: 'Personal',
                P: 600000,
                rate: 12,
                n: 24,
                emi: 28245,
                first: '2026-12-05',
                disb: '2026-11-01',
                acct: 'a',
            },
        ];
        S.txns.push(
            T({ date: '2026-11-01', amt: 600000, type: 'transfer', acct: 'loan:l1', to: 'a' }),
        );
        S.fds = [
            {
                id: 'f1',
                bank: 'B',
                P: 600000,
                rate: 7,
                start: '2026-11-02',
                months: 12,
                comp: 4,
                type: 'Cumulative',
                acct: 'a',
            },
        ];
        S.txns.push(
            T({ date: '2026-11-02', amt: 600000, type: 'transfer', acct: 'a', to: 'fd:f1' }),
        );
        FIN.saveState();
    });
    let r = await p.evaluate(() => {
        const c = FIN.calc,
            v = c.savingsInfo(),
            n = c.netWorth();
        return {
            v,
            A: n.A,
            L: n.L,
            net: n.net,
            inc: c.monthlyAggregates().by['2026-11']?.inc || 0,
        };
    });
    ok(r.inc == 0, 'the loan is not income');
    ok(Math.abs(r.net - (r.A - r.L)) < 1, 'net worth = assets − liabilities');
    ok(
        r.v.inv >= 600000 && r.L >= 600000,
        'the loan-funded FD still counts as an asset (' +
            Math.round(r.v.inv) +
            ') and the loan as a liability (' +
            Math.round(r.L) +
            ')',
    );
    const acc = await p.evaluate(() => FIN.calc.fdValue(FIN.state().fds[0]) - 600000);
    ok(
        Math.abs(r.net - acc) < 2,
        'its net worth contribution is only the FD interest earned so far (' +
            Math.round(r.net) +
            ' vs ' +
            Math.round(acc) +
            '), the principal nets to 0',
    );
    // own money vs borrowed money: only the part of investments beyond the loan money counts as your saving
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.push({
            id: 'x1',
            date: '2026-11-05',
            time: '11:00',
            amt: 100000,
            type: 'transfer',
            cat: 'Investment',
            mer: 'SIP',
            acct: 'a',
            to: 'mf:x',
            method: 'Bank transfer',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
        });
        FIN.saveState();
    });
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.push({
            id: 'in1',
            date: '2026-11-03',
            time: '09:00',
            amt: 150000,
            type: 'income',
            cat: 'Salary',
            mer: 'Salary',
            acct: 'a',
            to: '',
            method: 'Bank transfer',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
        });
        FIN.saveState();
    });
    const sv = await p.evaluate(() => FIN.calc.monthlyAggregates().by['2026-11'].inv);
    ok(
        sv == 100000,
        'the 6,00,000 FD bought with loan money is not your saving; only the extra 1,00,000 you invested counts (' +
            sv +
            ')',
    );
    // moving older savings into an FD is not new saving: a month can't save more than it earned and did not spend
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.push({
            id: 'old',
            date: '2026-11-20',
            time: '11:00',
            amt: 500000,
            type: 'transfer',
            cat: 'Investment',
            mer: 'FD from old savings',
            acct: 'a',
            to: 'mf:y',
            method: 'Bank transfer',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
        });
        FIN.saveState();
    });
    const cp = await p.evaluate(() => FIN.calc.monthlyAggregates().by['2026-11'].sav);
    ok(
        cp == 150000,
        'investing 5,00,000 of older money in a month with 1,50,000 income and no spending counts only 1,50,000 (' +
            cp +
            ')',
    );
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns = S.txns.filter((t) => t.id != 'old' && t.id != 'in1');
        FIN.saveState();
    });
    // repay principal: net worth rises by exactly that principal, actual savings does not double count it
    const before = await p.evaluate(() => {
        const c = FIN.calc;
        return { v: c.savingsInfo(), net: c.netWorth().net };
    });
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.push({
            id: 'e1',
            date: '2026-12-05',
            time: '07:30',
            amt: 28245,
            type: 'transfer',
            cat: 'EMI',
            mer: 'EMI',
            acct: 'a',
            to: 'loan:l1',
            loan: 'l1',
            method: 'Bank transfer',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
        });
        FIN.saveState();
    });
    r = await p.evaluate(() => {
        const c = FIN.calc,
            v = c.savingsInfo(),
            n = c.netWorth(),
            h = c.loanInfo(FIN.state().loans[0]).hist[0];
        return { v, net: n.net, prin: h.prin, intr: h.int };
    });
    ok(
        Math.abs(r.v.debt - Math.round(r.prin)) <= 1,
        'debt reduction = the principal part only (' + r.v.debt + ')',
    );
    ok(
        Math.abs(r.net - before.net - (r.prin - 28245)) < 2,
        'net worth moves by principal − EMI paid from the bank; interest is a cost, not a gain',
    );
    ok(
        Math.abs(r.v.progress - (r.v.actual + r.v.fam + r.v.debt)) < 1,
        'overall progress = actual savings + family savings + debt reduction',
    );
    ok(
        r.v.actual == before.v.actual - 28245 + 0,
        'actual savings falls by the cash paid (no extra added) (' +
            Math.round(r.v.actual - before.v.actual) +
            ')',
    );
    // family: saving counts in progress only; expense counts nowhere in it
    await p.evaluate(() => {
        const S = FIN.state();
        S.given = [
            {
                id: 'g1',
                who: 'Father',
                amt: 100000,
                date: '2026-12-01',
                acct: 'a',
                note: '',
                kind: 'saving',
            },
            {
                id: 'g2',
                who: 'Brother',
                amt: 5000,
                date: '2026-12-02',
                acct: '',
                note: '',
                kind: 'expense',
            },
        ];
        FIN.saveState();
    });
    const f = await p.evaluate(() => {
        const c = FIN.calc,
            v = c.savingsInfo();
        return { fam: v.fam, net: c.netWorth().net, actual: v.actual, prog: v.progress };
    });
    ok(f.fam == 100000, 'only the family entry marked Savings counts (' + f.fam + ')');
    ok(
        Math.abs(f.prog - (f.actual + 100000 + r.v.debt)) < 1,
        'it adds to overall progress but not to actual savings',
    );
    // one-time purchase through the form: out of spending, in as an asset
    await p.evaluate(() => FIN.goToTab('txns', 'txns', {}));
    await p.waitForTimeout(150);
    const nb = await p.evaluate(() => FIN.calc.netWorth().net),
        ne = await p.evaluate(() => FIN.calc.monthlyAggregates().by['2026-12'].exp);
    await p.evaluate(() => FIN.actions.add());
    await p.waitForTimeout(250);
    const hasForm = await p.evaluate(() => !!document.querySelector('#fot'));
    if (hasForm) {
        await p.fill('#fa', '50000');
        await p.fill('#fm', 'New phone');
        await p.fill('#fd', '2026-12-08');
        await p.check('#fot');
        await p.click('.sheet button:has-text("Save")');
        await p.waitForTimeout(300);
        const q = await p.evaluate(() => {
            const c = FIN.calc;
            return {
                exp: c.monthlyAggregates().by['2026-12'].exp,
                asset: FIN.state().otherAssets.some((o) => o.name == 'New phone' && o.val == 50000),
            };
        });
        ok(
            q.exp == ne && q.asset,
            'a one-time purchase stays out of monthly spending and becomes an asset',
        );
    } else ok(false, 'the add form has the one-time purchase option');
    // an entry with no known date counts in overall progress but in no month
    await p.evaluate(() => {
        const S = FIN.state();
        S.given.push({
            id: 'g3',
            who: 'Sister',
            amt: 7000,
            date: '2024-01-01',
            acct: '',
            note: '',
            kind: 'saving',
            nodate: true,
        });
        FIN.saveState();
    });
    const nd = await p.evaluate(() => {
        const c = FIN.calc;
        return {
            fam: c.savingsInfo().fam,
            m: Object.values(c.monthlyAggregates().by).some((b) => b.inv >= 107000),
        };
    });
    ok(
        nd.fam == 107000 && !nd.m,
        'an entry with no known date is in overall progress but in no month (' + nd.fam + ')',
    );
    // UI switch
    await p.evaluate(() => FIN.goToTab('home', 'home', {}));
    await p.waitForTimeout(200);
    let t = await p.evaluate(() => document.querySelector('.phone').innerText);
    ok(
        /Actual savings/i.test(t) && /Overall progress/i.test(t) && /Net worth/.test(t),
        'Home shows the switch and Net worth separately',
    );
    await p.click('button[data-act="svView"][data-v="progress"]');
    await p.waitForTimeout(200);
    t = await p.evaluate(() => document.querySelector('.phone').innerText);
    ok(
        /Family savings/i.test(t) && /Debt reduction/i.test(t),
        'the switch shows family savings and debt reduction',
    );
    ok(errs.length == 0, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'SAVINGS CHECKS FAILED' : 'ALL SAVINGS-VIEW CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
