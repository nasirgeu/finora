// dynamic-accounts.js — nothing may depend on a particular account name or sample data. Uses accounts called
// Alpha/Beta (no "hdfc").
// Prints ALL DYNAMIC CHECKS PASSED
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
    await p.evaluate(() => {
        const S = FIN.state();
        Object.assign(S, {
            txns: [],
            empty: true,
            sal: [],
            sips: [],
            fds: [],
            gold: [],
            stocks: [],
            loans: [],
            cards: [],
            otherAssets: [],
            recurring: [],
            accounts: [
                {
                    id: 'al',
                    name: 'Alpha',
                    kind: 'Bank',
                    type: 'Salary account',
                    provider: '',
                    sub: '',
                    last: '',
                    open: 50000,
                },
                {
                    id: 'be',
                    name: 'Beta',
                    kind: 'Bank',
                    type: 'Savings account',
                    provider: '',
                    sub: '',
                    last: '',
                    open: 0,
                },
            ],
        });
        FIN.saveState();
    });
    // FD from the second account, money recorded as leaving it
    await p.evaluate(() => FIN.actions.addFd());
    await p.waitForTimeout(150);
    await p.fill('#fb', 'Test Bank');
    await p.fill('#fp', '20000');
    await p.selectOption('#fac', 'be');
    await p.evaluate(() => {});
    await p.click('.sheet button:has-text("Save")');
    await p.waitForTimeout(200);
    const r = await p.evaluate(() => {
        const S = FIN.state(),
            f = S.fds[0];
        return {
            acct: f && f.acct,
            beta: FIN.calc.accountBalance('be'),
            tx: S.txns.filter((t) => t.to == 'fd:' + (f && f.id)).length,
            fd: Math.round(FIN.calc.fdSummary ? FIN.calc.fdSummary().val : 0),
        };
    });
    ok(
        r.acct == 'be',
        'FD is linked to the account chosen in the form, not a fixed one (' + r.acct + ')',
    );
    ok(
        r.tx == 1 && r.beta == -20000,
        'the deposit shows as money leaving that account (Beta = ' + r.beta + ')',
    );
    // default accounts in forms point at accounts that exist
    const d = await p.evaluate(() => {
        FIN.state().cfunds = [
            {
                id: 'cfx',
                name: 'Test Fund',
                cat: 'Other',
                units: 5,
                inv: 500,
                since: '2025-01-01',
                col: '#635BFF',
            },
        ];
        FIN.state().mf.nav.cfx = 100;
        FIN.buildNav();
        FIN.actions.addSip();
        const sip = document.querySelector('#sac')?.value;
        document.querySelector('.sheet') && FIN.actions.addFd;
        return { sip, ids: FIN.state().accounts.map((a) => a.id) };
    });
    ok(d.ids.includes(d.sip), 'new SIP defaults to an account that exists (' + d.sip + ')');
    // savings rate with no income shows a dash, not -100%
    await p.evaluate(() => {
        document
            .querySelectorAll('.sheet button')
            .forEach((x) => x.textContent == 'Cancel' && x.click());
        FIN.goToTab('home', 'home', {});
    });
    await p.waitForTimeout(150);
    const txt = await p.evaluate(() => document.body.innerText);
    ok(!/Savings rate\s*-?100%/.test(txt), 'no fake −100% savings rate when there is no income');
    // everything recalculates after a change: add income and an expense through the engine
    const calc = await p.evaluate(() => {
        const S = FIN.state();
        const before = FIN.calc.netWorth().net;
        S.txns.push({
            id: 'x1',
            date: FIN.state().start + '-02',
            time: '09:00',
            amt: 100000,
            type: 'income',
            cat: 'Salary',
            mer: 'Pay',
            acct: 'al',
            to: '',
            method: 'Bank transfer',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
            sub: '',
        });
        S.txns.push({
            id: 'x2',
            date: FIN.state().start + '-03',
            time: '09:00',
            amt: 4000,
            type: 'expense',
            cat: 'Food',
            mer: 'Dinner',
            acct: 'al',
            to: '',
            method: 'UPI',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
            sub: '',
        });
        FIN.saveState();
        const n = FIN.calc.netWorth();
        return { d: Math.round(n.net - before) };
    });
    ok(calc.d == 96000, 'net worth moves by exactly income − expense (' + calc.d + ')');
    // money lent or given is an asset, not an investment
    const lend = await p.evaluate(() => {
        const S = FIN.state();
        S.ppf.bal0 = 0;
        S.ppf.manual = null;
        S.epf.bal0 = 0;
        S.epf.manual = null;
        S.fds = [];
        S.otherAssets = [
            {
                id: 'o1',
                type: 'Other',
                name: 'Lent',
                val: 50000,
                cost: 50000,
                inv: false,
                date: '2020-01-01',
            },
            {
                id: 'o2',
                type: 'Other',
                name: 'NPS',
                val: 30000,
                cost: 30000,
                inv: true,
                date: '2020-01-01',
            },
        ];
        FIN.saveState();
        const h = FIN.calc.netWorth ? null : null;
        return document.body ? 1 : 0;
    });
    const invv = await p.evaluate(() => {
        FIN.goToTab('home', 'home', {});
        if (!document.querySelector('.svt button[data-v=actual][aria-selected=true]'))
            document.querySelector('.svt button[data-v=actual]').click();
        const t = [...document.querySelectorAll('.svp .cols > div')].find(
            (x) => x.querySelector('.k')?.textContent.trim() == 'Investments',
        );
        return t ? t.querySelector('b').textContent : '';
    });
    ok(
        /30,000|30K|0\.30 L|₹30/.test(invv),
        'home Investments counts only investments, not money lent (' + invv + ')',
    );
    ok(errs.length == 0, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'DYNAMIC CHECKS FAILED' : 'ALL DYNAMIC CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
