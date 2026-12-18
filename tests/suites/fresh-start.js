// fresh-start.js — a first launch is empty and clean: no demo data, no sample names, no demo buttons.
// Prints ALL FRESH-START CHECKS PASSED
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
    await p.goto('file://' + process.cwd() + '/index.html');
    await p.waitForTimeout(600);
    let t = await p.evaluate(() => document.body.innerText);
    ok(/Welcome to Finora/.test(t), 'first launch shows the welcome pages');
    ok(
        !/demo|sample data/i.test(t),
        'the welcome pages do not mention demo data (' +
            (t.match(/demo|sample data/i) || [''])[0] +
            ')',
    );
    for (let i = 0; i < 3; i++) {
        await p.click('#obn').catch(() => {});
        await p.waitForTimeout(100);
    }
    const s = await p.evaluate(() => {
        const S = FIN.state();
        return {
            tx: S.txns.length,
            acc: S.accounts.length,
            sal: S.sal.length,
            loans: S.loans.length,
            funds: S.cfunds ? S.cfunds.length : 0,
            fds: S.fds.length,
            cards: S.cards.length,
            name: S.set.name,
        };
    });
    ok(
        s.tx == 0 && s.sal == 0 && s.loans == 0 && s.fds == 0 && s.cards == 0,
        'no transactions, salary, loans, FDs or cards (' + JSON.stringify(s) + ')',
    );
    ok(s.acc == 1, 'only a cash wallet exists');
    for (const [tab, scr] of [
        ['home', 'home'],
        ['txns', 'txns'],
        ['inv', 'inv'],
        ['an', 'an'],
        ['more', 'more'],
        ['more', 'settings'],
        ['inv', 'gold'],
        ['inv', 'mf'],
        ['more', 'given'],
        ['more', 'networth'],
    ]) {
        await p.evaluate(
            ([a, b]) => {
                FIN.goToTab(a, b, {});
                return 1;
            },
            [tab, scr],
        );
        await p.waitForTimeout(200);
        const x = await p.evaluate(() => document.querySelector('.phone').innerText);
        ok(
            !/demo data|Load demo|Reset to demo|Mohd|Nasir|Groww · Direct/i.test(x),
            'no demo wording or personal names on ' + scr,
        );
    }
    ok(errs.length == 0, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'FRESH CHECKS FAILED' : 'ALL FRESH-START CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
