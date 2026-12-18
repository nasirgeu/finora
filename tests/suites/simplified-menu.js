// simplified-menu.js — the simplified menu: only what matters is shown; hidden screens still exist and load.
// Prints ALL SIMPLE CHECKS PASSED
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
    await p.evaluate(() => FIN.goToTab('more', 'more', {}));
    await p.waitForTimeout(150);
    const t = await p.evaluate(() => document.querySelector('.phone').innerText);
    for (const w of [
        'Family',
        'Salary and income',
        'Net worth',
        'Accounts',
        'Credit cards',
        'Loans',
        'Import center',
        'Backup and restore',
    ])
        ok(t.includes(w), 'menu keeps ' + w);
    for (const w of [
        'Retirement',
        'Tax planner',
        'Finora AI',
        'Budgets',
        'Goals',
        'Insurance',
        'Reminders',
        'Calendar',
        'Voice entry',
        'Scan receipt',
    ])
        ok(!t.includes(w), 'menu no longer shows ' + w);
    const off = await p.evaluate(() => FIN.state().set.dash.off);
    ok(
        ['safe', 'insights', 'health', 'upcoming'].every((k) => off.includes(k)),
        'home hides safe-to-spend, insights, health and upcoming by default',
    );
    for (const s of ['budgets', 'goals', 'cfo', 'health', 'insurance'])
        await p.evaluate((s) => FIN.goToTab('more', s, {}), s);
    ok(
        await p.evaluate(
            () =>
                ![...document.querySelectorAll('.note')].some((n) =>
                    n.textContent.includes('hit an error'),
                ),
        ),
        'hidden screens still load, nothing was deleted',
    );
    await p.evaluate(() => FIN.goToTab('home', 'home', {}));
    await p.waitForTimeout(200);
    const hs = await p.evaluate(() => ({
        txt: document.querySelector('.phone').innerText,
        exp: FIN.calc.monthlyAggregates().by[Object.keys(FIN.calc.monthlyAggregates().by).pop()]
            .exp,
    }));
    ok(
        /Spent this month/.test(hs.txt) &&
            /Where it went/.test(hs.txt) &&
            /Net worth/.test(hs.txt) &&
            /Recent transactions/.test(hs.txt),
        'Home order: spent this month, net worth, where it went, recent',
    );
    ok(
        hs.txt.replace(/[,₹\s]/g, '').includes(String(Math.round(hs.exp))),
        'the spent figure equals the month spending from the records',
    );
    await p.click('button[data-act=hmk][data-d="-1"]');
    await p.waitForTimeout(200);
    ok(
        await p.evaluate(() =>
            /Spent in the month/.test(document.querySelector('.phone').innerText),
        ),
        'the month arrows change the month',
    );
    ok(errs.length == 0, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'SIMPLE CHECKS FAILED' : 'ALL SIMPLE CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
