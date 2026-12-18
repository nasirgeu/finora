// smoke-screens.js — opens every screen with demo data and after "Delete all data"; fails on any error
const { chromium } = require('playwright');
const screens = ['home', 'txns', 'inv', 'an', 'more']
    .map((t) => [t, t])
    .concat(
        [
            'networth',
            'given',
            'accounts',
            'cards',
            'salary',
            'loans',
            'budgets',
            'goals',
            'calendar',
            'reminders',
            'recurring',
            'insurance',
            'cfo',
            'health',
            'inbox',
            'update',
            'import',
            'reconcile',
            'rules',
            'detect',
            'reports',
            'backup',
            'audit',
            'settings',
            'privacy',
            'search',
        ].map((s) => ['more', s]),
        ['mf', 'gold', 'fd', 'ppf', 'epf', 'stocks', 'capgains', 'allocation'].map((s) => [
            'inv',
            s,
        ]),
    );
(async () => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() == 'error' && errs.push(m.text()));
    await p.goto('file://' + process.cwd() + '/index.html#demo');
    await p.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await p.click('#obn');
        await p.waitForTimeout(100);
    }
    const run = async (l) => {
        for (const [t, s] of screens) {
            await p.evaluate(([t, s]) => FIN.goToTab(t, s, {}), [t, s]);
            await p.waitForTimeout(30);
            const e = await p.evaluate(
                () =>
                    [...document.querySelectorAll('.note')]
                        .map((n) => n.textContent)
                        .find((x) => x.includes('hit an error')) || '',
            );
            if (e) errs.push(l + ' ' + s + ': ' + e);
        }
    };
    await run('demo');
    await p.evaluate(() => {
        FIN.state().txns = [];
    });
    await run('no-txns');
    console.log(errs.length ? errs.join('\n') : 'ALL SCREENS OK');
    await b.close();
    process.exit(errs.length ? 1 : 0);
})();
