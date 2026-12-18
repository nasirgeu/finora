// money-given.js — Money given: kept out of spending, counted in overall progress (not net worth), lowers
// the chosen bank balance, survives reload.
// Prints ALL MONEY-GIVEN CHECKS PASSED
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
        S.ppf.bal0 = 0;
        S.ppf.manual = null;
        S.epf.bal0 = 0;
        S.epf.manual = null;
        Object.assign(S, {
            txns: [],
            empty: true,
            given: [],
            sal: [],
            sips: [],
            fds: [],
            gold: [],
            stocks: [],
            loans: [],
            cards: [],
            otherAssets: [],
            recurring: [],
            start: '2026-01',
            accounts: [
                {
                    id: 'bk',
                    name: 'Bank',
                    kind: 'Bank',
                    type: 'Savings account',
                    provider: '',
                    sub: '',
                    last: '',
                    open: 100000,
                },
            ],
        });
        FIN.saveState();
        FIN.goToTab('more', 'given', {});
    });
    await p.waitForTimeout(150);
    const before = await p.evaluate(() => ({
        nw: FIN.calc.netWorth().net,
        exp: FIN.calc.monthlyAggregates().by[FIN.state().start] ? 1 : 0,
    }));
    await p.click('[data-act=addGiven]');
    await p.waitForTimeout(150);
    await p.click('.sheet button:has-text("Save")');
    ok(
        /who/i.test(await p.evaluate(() => document.querySelector('.err')?.textContent || '')),
        'empty form shows an error',
    );
    await p.fill('#gw', 'Father');
    await p.fill('#ga', '-5');
    await p.click('.sheet button:has-text("Save")');
    ok(
        await p.evaluate(() => document.querySelector('.err')?.style.display != 'none'),
        'negative amount is refused',
    );
    await p.fill('#ga', '50000');
    await p.fill('#gd', '2026-06-10');
    await p.selectOption('#gc', 'bk');
    await p.click('.sheet button:has-text("Save")');
    await p.waitForTimeout(200);
    await p.evaluate(() => FIN.actions.addGiven());
    await p.waitForTimeout(150);
    await p.fill('#gw', 'Sister');
    await p.fill('#ga', '25000');
    await p.fill('#gd', '2026-07-01');
    await p.click('.sheet button:has-text("Save")');
    await p.waitForTimeout(200);
    const r = await p.evaluate(() => {
        const S = FIN.state(),
            c = FIN.calc;
        const n = c.netWorth();
        return {
            n: S.given.length,
            given: FIN.calc.savingsInfo().fam,
            prog: FIN.calc.savingsInfo().progress,
            actual: FIN.calc.savingsInfo().actual,
            bank: c.accountBalance('bk'),
            net: n.net,
            spend: S.txns.filter((t) => t.type == 'expense').length,
        };
    });
    ok(r.n == 2 && r.given == 75000, 'both entries counted: ₹75,000 given');
    ok(r.bank == 50000, 'the ₹50,000 taken from Bank lowers it to 50,000 (' + r.bank + ')');
    ok(
        r.net == 50000,
        'net worth is only what you hold: 50,000 in the bank, family money is not added (' +
            r.net +
            ')',
    );
    ok(
        r.actual == 50000 && r.prog == 125000,
        'actual savings 50,000; overall progress 1,25,000 (adds the 75,000 family savings) (' +
            r.actual +
            ' / ' +
            r.prog +
            ')',
    );
    ok(r.spend == 0, 'nothing counted as spending');
    const txt = await p.evaluate(() => document.querySelector('.phone').innerText);
    ok(
        /Father/.test(txt) && /Sister/.test(txt) && /By person/.test(txt),
        'screen lists each person',
    );
    // an entry marked as an expense becomes real spending
    await p.evaluate(() => FIN.actions.addGiven());
    await p.waitForTimeout(150);
    await p.fill('#gw', 'Father');
    await p.selectOption('#gk', 'expense');
    await p.fill('#ga', '3000');
    await p.fill('#gd', '2026-07-05');
    await p.selectOption('#gc', 'bk');
    await p.fill('#gn', 'Suit');
    await p.click('.sheet button:has-text("Save")');
    await p.waitForTimeout(200);
    const e = await p.evaluate(() => {
        const S = FIN.state(),
            c = FIN.calc;
        const a = c.monthlyAggregates().by['2026-07'];
        return {
            exp: a.exp,
            bank: c.accountBalance('bk'),
            given: c.savingsInfo().fam,
            tx: S.txns.filter((t) => t.fam).length,
        };
    });
    ok(e.exp == 3000 && e.tx == 1, 'an expense entry counts as 3,000 of spending in its month');
    ok(e.bank == 47000, 'and lowers the bank once (50,000 − 3,000 = ' + e.bank + ')');
    ok(e.given == 75000, 'saving total is unchanged by the expense entry (' + e.given + ')');
    await p.evaluate(() => {
        const S = FIN.state();
        const g = S.given.find((x) => x.kind == 'expense');
        g.kind = 'saving';
        S.txns = S.txns.filter((t) => t.fam != g.id);
        FIN.saveState();
    });
    await p.reload();
    await p.waitForTimeout(600);
    ok((await p.evaluate(() => FIN.state().given.length)) == 3, 'entries survive a reload');
    await p.evaluate(() => FIN.actions.delGiven && 0);
    await p.evaluate(() => {
        const S = FIN.state();
        S.given = S.given.filter((g) => g.who != 'Father');
        FIN.saveState();
    });
    ok(
        (await p.evaluate(() => FIN.calc.accountBalance('bk'))) == 100000,
        'removing the Father entries gives all their money back to the account',
    );
    ok(errs.length == 0, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'MONEY-GIVEN CHECKS FAILED' : 'ALL MONEY-GIVEN CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
