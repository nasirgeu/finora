// real-data-mode.js — real-data mode (not the #demo sample): nothing is invented. No sample funds, no random
// "refresh" buttons,
// no fake SMS / statements / receipts, no fake notification toggles; manual NAV and price updates
// are exact;
// the passcode lockout survives closing the app; overspending is shown honestly. Prints ALL
// REAL-DATA CHECKS PASSED
const { chromium } = require('playwright');
const fs = require('fs');
let bad = 0;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};
(async () => {
    const b = await chromium.launch();
    const ctx = await b.newContext({
        viewport: { width: 393, height: 852 },
        isMobile: true,
        hasTouch: true,
    });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const url = 'file://' + process.cwd() + '/index.html';
    await p.goto(url);
    await p.waitForTimeout(800);
    for (let i = 0; i < 4; i++) {
        await p.click('#obn').catch(() => {});
        await p.waitForTimeout(90);
    }
    const go = async (t, s, pr) => {
        await p.evaluate(([t, s, pr]) => FIN.goToTab(t, s, pr || {}), [t, s, pr]);
        await p.waitForTimeout(140);
    };
    const txt = () =>
        p.evaluate(() => {
            const r = [...document.querySelectorAll('.scr')].pop() || document.body;
            return r.innerText;
        });
    const has = (sel) => p.evaluate((s) => !!document.querySelector(s), sel);
    // 1) no demo / simulated wording on any screen
    const screens = [
        ['home', 'home'],
        ['txns', 'txns'],
        ['inv', 'inv'],
        ['an', 'an'],
        ['more', 'more'],
        ['more', 'networth'],
        ['more', 'accounts'],
        ['more', 'cards'],
        ['more', 'salary'],
        ['more', 'loans'],
        ['more', 'budgets'],
        ['more', 'goals'],
        ['more', 'calendar'],
        ['more', 'reminders'],
        ['more', 'recurring'],
        ['more', 'insurance'],
        ['more', 'cfo'],
        ['more', 'health'],
        ['more', 'inbox'],
        ['more', 'import'],
        ['more', 'reports'],
        ['more', 'backup'],
        ['more', 'settings'],
        ['more', 'privacy'],
        ['inv', 'mf'],
        ['inv', 'gold'],
        ['inv', 'fd'],
        ['inv', 'ppf'],
        ['inv', 'epf'],
        ['inv', 'stocks'],
    ];
    let words = [];
    for (const [t, s] of screens) {
        await go(t, s);
        const x = await txt();
        const m = x.match(/simulat\w*|sample|demo\b|fake/gi);
        if (m) words.push(s + ': ' + [...new Set(m)].join(','));
    }
    ok(
        !words.length,
        'no "simulated / sample / demo" wording on any screen' +
            (words.length ? ' → ' + words.join(' | ') : ''),
    );
    // 2) funds: no sample funds; only the user's own
    await p.evaluate(() => {
        FIN.state().cfunds = [
            {
                id: 'cfa',
                name: 'My Flexi Fund',
                cat: 'Flexi Cap',
                units: 100,
                inv: 10000,
                since: '2025-01-01',
                col: '#635BFF',
            },
        ];
        FIN.state().mf.nav.cfa = 150;
        FIN.buildNav();
        FIN.saveState();
    });
    await p.evaluate(() => FIN.actions.addSip());
    await p.waitForTimeout(350);
    const opts = await p.evaluate(() =>
        [...document.querySelectorAll('#sf option')].map((o) => o.textContent),
    );
    ok(
        opts.length == 1 && opts[0] == 'My Flexi Fund',
        'the SIP form offers only your own fund: ' + JSON.stringify(opts),
    );
    await p.evaluate(() => document.querySelector('.sheet [data-x=cancel]').click());
    await p.waitForTimeout(350);
    // 3) mutual funds: manual NAV, exact and repeatable
    await go('inv', 'mf');
    ok(
        (await has('[data-act=navUpdate]')) &&
            !(await has('[data-act=navRefresh]')) &&
            (await p.evaluate(() => {
                const e = document.querySelector('[data-act=casImport]');
                return !e || getComputedStyle(e.closest('.list')).display == 'none';
            })),
        'MF header has "Update NAVs" (no random refresh, no sample CAS)',
    );
    const v0 = await p.evaluate(() => FIN.calc.mutualFundSummary().val);
    await p.evaluate(() => document.querySelector('[data-act=navUpdate]').click());
    await p.waitForTimeout(350);
    ok(
        (await p.evaluate(() => document.querySelectorAll('.sheet [data-nv]').length)) == 1,
        'the sheet lists your fund',
    );
    await p.evaluate(() => {
        const i = document.querySelector('.sheet [data-nv]');
        i.value = '160.25';
        i.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.click('.sheet [data-x=ok]');
    await p.waitForTimeout(450);
    const v1 = await p.evaluate(() => FIN.calc.mutualFundSummary().val);
    ok(Math.abs(v1 - 100 * 160.25) < 1, 'value = units × the NAV you typed (' + v1 + ')');
    ok(await p.evaluate(() => !!FIN.state().mf.navDate), 'the NAV date is saved');
    ok(
        /NAVs as of/.test(await txt()) && /entered by you/.test(await txt()),
        'screen says the NAVs are as of a date and entered by you',
    );
    await p.evaluate(() => document.querySelector('[data-act=navUpdate]').click());
    await p.waitForTimeout(300);
    await p.click('.sheet [data-x=ok]');
    await p.waitForTimeout(400);
    ok(
        (await p.evaluate(() => FIN.calc.mutualFundSummary().val)) == v1,
        'saving again changes nothing (no randomness)',
    );
    // 4) stocks: manual prices
    await p.evaluate(() => {
        FIN.state().stocks = [
            {
                id: 'z1',
                type: 'Stock',
                name: 'Acme Ltd',
                qty: 10,
                avg: 100,
                price: 120,
                date: '2025-01-01',
            },
        ];
        FIN.saveState();
    });
    await go('inv', 'stocks');
    ok(
        (await has('[data-act=stkUpdate]')) && !(await has('[data-act=stkRefresh]')),
        'stocks header has "Update prices" (no random refresh)',
    );
    await p.evaluate(() => document.querySelector('[data-act=stkUpdate]').click());
    await p.waitForTimeout(350);
    await p.evaluate(() => {
        const i = document.querySelector('.sheet [data-sp]');
        i.value = '135.5';
        i.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.click('.sheet [data-x=ok]');
    await p.waitForTimeout(400);
    ok(
        (await p.evaluate(() => FIN.state().stocks[0].price)) == 135.5,
        'the price you typed is stored exactly',
    );
    // 5) gold: manual rate only, and a nudge until you set one
    await p.evaluate(() => {
        FIN.state().gold = [
            {
                id: 'g1',
                type: '24K gold',
                karat: 24,
                g: 5,
                price: 30000,
                date: '2025-01-01',
                note: '',
            },
        ];
        FIN.saveState();
    });
    await go('inv', 'gold');
    ok(
        /Not set · Enter today.s rate/i.test(await txt()) && !/12,850/.test(await txt()),
        'gold asks you to enter today’s rate until you do, and shows no made-up rate',
    );
    await p.evaluate(() => document.querySelector('[data-act=goldRate]').click());
    await p.waitForTimeout(300);
    ok(!(await has('.sheet [data-act=goldSim]')), 'no "simulate a rate update" button');
    await p.evaluate(() => document.querySelector('.sheet [data-x=cancel]').click());
    await p.waitForTimeout(350);
    // 6) inbox, import, accounts, reminders, receipts, settings
    await go('more', 'inbox');
    ok(!(await has('[data-act=smsSim]')), 'inbox has no "Simulate a bank SMS" button');
    await go('more', 'import');
    ok(
        !(await has('[data-act=impPick]')) && (await has('[data-ch=impFile]')),
        'import offers only "upload your file" (no sample statements)',
    );
    await go('more', 'account', { id: 'cash' });
    ok(
        /Match to my real balance/.test(await txt()) && !/Reconcile/.test(await txt()),
        'account page keeps "Match to my real balance" and has no sample "Reconcile"',
    );
    await go('more', 'reminders');
    ok(
        !(await has('[data-act=setNt]')) && !/Automatic reminders/.test(await txt()),
        'reminders has no fake notification switches',
    );
    await go('more', 'settings');
    const st = await txt();
    ok(
        !/Budget alerts|SIP reminders|9 PM|Simulated|notification/i.test(st) &&
            !(await has('[data-act=setNt]')),
        'settings: no notification section or switch at all',
    );
    ok(
        await has('select[data-k=trackFrom]'),
        'settings: you can choose the month Overall Progress starts from',
    );
    await p.evaluate(() => {
        const s = document.querySelector('select[data-k=trackFrom]');
        s.value = s.options[3].value;
        s.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!FIN.state().set.trackFrom), 'the chosen start month is saved');
    // 7) overspending is shown honestly
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.unshift({
            id: 'x1',
            date: FIN.calc ? new Date().toISOString().slice(0, 10) : '',
            time: '10:00',
            amt: 5000,
            type: 'expense',
            cat: 'Shopping',
            mer: 'Big buy',
            method: 'UPI',
            acct: FIN.defaultAccountId(),
            tags: [],
            src: 'manual',
        });
        FIN.saveState();
    });
    await go('home', 'home');
    ok(
        /ahead of income/.test(await txt()),
        'Home "Saved" says spending is ahead of income instead of a bare ₹0',
    );
    // 7b) imported salary credits (no payslips) still show on the Income screen
    await p.evaluate(() => {
        const S = FIN.state();
        S.sal = [];
        const ac = FIN.defaultAccountId();
        [
            ['2026-10-28', 98973],
            ['2026-11-28', 99027],
        ].forEach(([d, a], i) =>
            S.txns.unshift({
                id: 'sl' + i,
                date: d,
                time: '09:00',
                amt: a,
                type: 'income',
                cat: 'Salary',
                mer: 'Net salary',
                method: 'UPI',
                acct: ac,
                tags: [],
                src: 'import',
            }),
        );
        FIN.saveState();
    });
    await go('more', 'salary');
    const sx = await txt();
    ok(
        /Latest salary credit/.test(sx) && /99,027/.test(sx) && !/No salary recorded/.test(sx),
        'Income screen shows salary credits from imported transactions when there is no payslip',
    );
    ok(
        /Monthly salary credits/.test(sx) && /Net salary/.test(sx) && /98,973/.test(sx),
        'it lists each month’s credit',
    );
    ok(await p.evaluate(() => FIN.calc.safeToSpend !== undefined && true), 'engine still loads');
    // 7c) a restored backup is never treated as demo; old sample holdings are removed once, real ones stay
    await p.evaluate(() => {
        const S = FIN.state();
        S.empty = false;
        S.migSeed = 0;
        S.stocks = [
            {
                id: 'k1',
                type: 'Stock',
                name: 'HDFC Bank Ltd',
                qty: 20,
                avg: 1510,
                price: 1795,
                date: '2022-11-02',
            },
            {
                id: 'mine',
                type: 'Stock',
                name: 'My Co',
                qty: 5,
                avg: 100,
                price: 120,
                date: '2025-01-01',
            },
        ];
        S.otherAssets = [
            {
                id: 'nps',
                type: 'NPS',
                name: 'NPS Tier I',
                val: 186400,
                cost: 150000,
                inv: true,
                date: '2023-04-01',
            },
            {
                id: 'home',
                type: 'Property',
                name: 'Plot',
                val: 500000,
                cost: 400000,
                inv: false,
                date: '2020-01-01',
            },
        ];
        S.reminders = [
            {
                id: 'x1',
                name: 'Car PUC renewal',
                amt: 150,
                date: '2027-01-01',
                repeat: 'Yearly',
                on: true,
            },
        ];
        FIN.saveState();
    });
    await p.waitForTimeout(500);
    await p.reload();
    await p.waitForTimeout(900);
    const cl = await p.evaluate(() => {
        const S = FIN.state();
        return {
            mig: S.migSeed,
            st: S.stocks.map((x) => x.id),
            oa: S.otherAssets.map((x) => x.id),
            rm: S.reminders.length,
            demo: FIN.isDemo(),
        };
    });
    ok(
        cl.st.join() == 'mine' && cl.oa.join() == 'home' && cl.rm == 0 && cl.demo === false,
        'untouched sample holdings are removed; the owner’s own stay ' + JSON.stringify(cl),
    );
    const hd = await p.evaluate(() =>
        document.querySelector('.demo')
            ? document.querySelector('.demo').offsetParent !== null
            : false,
    );
    ok(
        !hd,
        'no Demo data label in the installed app even when the saved state is not flagged empty',
    );
    // 8) service worker always revalidates
    ok(
        /cache:\s*'no-cache'/.test(fs.readFileSync('sw.js', 'utf8')),
        'the service worker revalidates the app files on every open',
    );
    ok(!errs.length, 'no JS errors ' + errs.join('|'));
    // 9) passcode lockout survives closing the app
    await p.evaluate(() => {
        const s = FIN.state();
        s.set.pin = '482916';
        s.set.pinLen = 6;
        s.set.pinSet = true;
        s.set.lock = true;
        FIN.saveState();
    });
    await p.waitForTimeout(500);
    await p.reload();
    await p.waitForTimeout(1000);
    const type = async (c) => {
        for (const d of c) await p.click('#lock [data-k="' + d + '"]');
        await p.waitForTimeout(250);
    };
    for (let i = 0; i < 5; i++) {
        await type('111111');
        await p.waitForTimeout(800);
    }
    ok(
        /Too many attempts/.test(
            await p.evaluate(() => document.querySelector('#pke').textContent),
        ),
        'five wrong codes lock the keypad for a while',
    );
    await p.reload();
    await p.waitForTimeout(1000);
    await type('482916');
    ok(
        /Too many attempts/.test(
            await p.evaluate(() => document.querySelector('#pke').textContent),
        ) && (await has('#lock')),
        'closing and reopening the app does not reset the lockout (even the right code waits)',
    );
    await p.evaluate(() => localStorage.removeItem('finora.lk'));
    await p.reload();
    await p.waitForTimeout(1000);
    await type('482916');
    await p.waitForTimeout(500);
    ok(!(await has('#lock')), 'once the lockout is gone the right code unlocks');
    // 10) the sample tools are still there in demo mode (tests and screenshots rely on them)
    const ctx2 = await b.newContext({
        viewport: { width: 393, height: 852 },
        isMobile: true,
        hasTouch: true,
    });
    const q = await ctx2.newPage();
    await q.goto(url + '#demo');
    await q.waitForTimeout(800);
    for (let i = 0; i < 3; i++) {
        await q.click('#obn').catch(() => {});
        await q.waitForTimeout(80);
    }
    await q.evaluate(() => FIN.goToTab('inv', 'mf', {}));
    await q.waitForTimeout(200);
    ok(
        await q.evaluate(() => !!document.querySelector('[data-act=navRefresh]')),
        'demo mode keeps its sample refresh',
    );
    // spacing: a note never touches the button row above it
    await go('more', 'update');
    ok(
        await p.evaluate(() => {
            const n = document.querySelector('.scr .g2+.note');
            if (!n) return true;
            const a = n.previousElementSibling.getBoundingClientRect(),
                r = n.getBoundingClientRect();
            return r.top - a.bottom >= 10;
        }),
        'Update finances: the note sits clear of the buttons',
    );
    await go('more', 'import');
    ok(
        await p.evaluate(() => {
            const n = document.querySelector('.scr .drop+.note');
            if (!n) return true;
            const a = n.previousElementSibling.getBoundingClientRect(),
                r = n.getBoundingClientRect();
            return r.top - a.bottom >= 10;
        }),
        'Import: the note sits clear of the upload box',
    );
    await b.close();
    console.log(bad ? 'REAL-DATA CHECKS FAILED' : 'ALL REAL-DATA CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
