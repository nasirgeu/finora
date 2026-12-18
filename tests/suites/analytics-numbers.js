// analytics-numbers.js — every Analytics number must equal an independent calculation from the
// transactions.
// Prints ALL ANALYTICS CHECKS PASSED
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
    const tx = (id, date, amt, type, cat, extra = {}) => ({
        id,
        date,
        time: '10:00',
        amt,
        type,
        cat,
        mer: id,
        acct: 'a',
        to: '',
        method: 'UPI',
        tags: [],
        note: '',
        ref: '',
        src: 'manual',
        sub: '',
        ...extra,
    });
    const setup = () =>
        p.evaluate(
            ([T]) => {
                const S = FIN.state();
                Object.assign(S, {
                    empty: true,
                    start: '2026-01',
                    txns: T,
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
                            id: 'a',
                            name: 'A',
                            kind: 'Bank',
                            type: 'Savings account',
                            provider: '',
                            sub: '',
                            last: '',
                            open: 0,
                        },
                        {
                            id: 'b',
                            name: 'B',
                            kind: 'Bank',
                            type: 'Savings account',
                            provider: '',
                            sub: '',
                            last: '',
                            open: 0,
                        },
                    ],
                });
                FIN.sortTransactions(S);
                FIN.saveState();
            },
            [
                [
                    tx('i1', '2026-10-28', 100000, 'income', 'Salary'),
                    tx('e1', '2026-10-05', 4000, 'expense', 'Food'),
                    tx('e2', '2026-10-12', 6000, 'expense', 'Shopping'),
                    tx('t1', '2026-10-15', 50000, 'transfer', 'Transfer', { to: 'b' }),
                    tx('i2', '2026-11-28', 110000, 'income', 'Salary'),
                    tx('e3', '2026-11-03', 9000, 'expense', 'Food'),
                    tx('e4', '2026-11-20', 1000, 'expense', 'Transport'),
                    tx('c1', '2026-11-25', 3000, 'transfer', 'Card payment', { to: 'b' }),
                ],
            ],
        );
    const read = async (label) =>
        p.evaluate((l) => {
            const s = [...document.querySelectorAll('.stat')]
                .filter(
                    (x) =>
                        x.offsetParent && x.querySelector('.l')?.textContent.trim().startsWith(l),
                )
                .sort(
                    (a, b) =>
                        a.querySelector('.l').textContent.length -
                        b.querySelector('.l').textContent.length,
                )[0];
            return s ? s.querySelector('.v').textContent.trim() : null;
        }, label);
    const num = (t) => (t == null ? null : t == '—' ? '—' : +t.replace(/[^\d.]/g, ''));
    const open = (k) =>
        p.evaluate((k) => {
            const A = FIN.analytics();
            A.mode = 'month';
            A.k = k;
            A.cats = [];
            FIN.goToTab('an', 'an', {});
            FIN.rerender();
        }, k);
    await setup();
    await p.waitForTimeout(400);
    await open('2026-11');
    await p.waitForTimeout(400);
    await open('2026-11');
    await p.waitForTimeout(300);
    ok(
        num(await read('Income')) == 110000,
        'income = 1,10,000 (transfers and card payments ignored)',
    );
    ok(num(await read('Spending')) == 10000, 'spending = 10,000 (9,000 + 1,000)');
    ok(
        num(await read('Savings')) == 100000,
        'savings = 1,00,000 (income 1,10,000 − spending 10,000)',
    );
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.push({
            id: 'sv1',
            date: '2026-11-10',
            time: '10:00',
            amt: 40000,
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
        FIN.rerender();
    });
    await open('2026-11');
    await p.waitForTimeout(300);
    ok(
        num(await read('Savings')) == 100000,
        'a SIP does not change the saving, it only shows where it went',
    );
    ok(num(await read('Savings rate')) == 91, 'savings rate = 91%');
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns = S.txns.filter((t) => t.id != 'sv1');
        FIN.saveState();
        FIN.rerender();
    });
    await open('2026-11');
    await p.waitForTimeout(300);
    ok(
        num(await read('Transactions')) == 4,
        '4 transactions counted in the month (' + (await read('Transactions')) + ')',
    );
    ok(
        num(await read('Avg daily')) == Math.round(10000 / 30),
        'average daily spending = 10,000 / 30 days',
    );
    // change month
    await p.evaluate(() => FIN.actions.anK({ d: '-1' }));
    await p.waitForTimeout(150);
    ok(
        num(await read('Spending')) == 10000 && num(await read('Income')) == 100000,
        'previous month shows its own numbers (income 1,00,000, spending 10,000)',
    );
    // add an expense through the real data and reopen
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.push({
            id: 'n1',
            date: '2026-11-10',
            time: '10:00',
            amt: 2500,
            type: 'expense',
            cat: 'Food',
            mer: 'new',
            acct: 'a',
            to: '',
            method: 'UPI',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
            sub: '',
        });
        FIN.sortTransactions(S);
        FIN.saveState();
    });
    await open('2026-11');
    await p.waitForTimeout(150);
    ok(
        num(await read('Spending')) == 12500 && num(await read('Transactions')) == 5,
        'adding an expense updates spending to 12,500 and count to 5',
    );
    // edit and delete
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.find((t) => t.id == 'n1').amt = 500;
        FIN.saveState();
    });
    await open('2026-11');
    await p.waitForTimeout(100);
    ok(num(await read('Spending')) == 10500, 'editing it to 500 gives 10,500');
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns = S.txns.filter((t) => t.id != 'n1');
        FIN.saveState();
    });
    await open('2026-11');
    await p.waitForTimeout(100);
    ok(
        num(await read('Spending')) == 10000 && num(await read('Transactions')) == 4,
        'deleting it returns to 10,000 and 4',
    );
    // category filter
    await p.evaluate(() => FIN.actions.anCat && FIN.actions.anCat({ v: 'Food & Dining' }));
    await p.waitForTimeout(150);
    ok(num(await read('Spending')) == 9000, 'category filter Food & Dining shows 9,000');
    await p.evaluate(() => FIN.actions.anCatClr && FIN.actions.anCatClr({}));
    // tapping a card opens the actual transactions behind it
    await setup();
    await open('2026-11');
    await p.waitForTimeout(200);
    await p.evaluate(() => {
        [...document.querySelectorAll('.stat')]
            .filter(
                (x) => x.offsetParent && x.querySelector('.l').textContent.trim() == 'Spending',
            )[0]
            .click();
    });
    await p.waitForTimeout(300);
    const lst = await p.evaluate(() => document.querySelector('.phone').innerText);
    ok(
        /e3/.test(lst) && /e4/.test(lst) && !/e1/.test(lst) && !/i2/.test(lst),
        'tapping Spending opens only November expenses (e3, e4)',
    );
    await p.evaluate(() => {
        FIN.goToTab('an', 'an', {});
        FIN.rerender();
    });
    await open('2026-11');
    await p.waitForTimeout(200);
    await p.evaluate(() => {
        [...document.querySelectorAll('.stat')]
            .filter(
                (x) => x.offsetParent && x.querySelector('.l').textContent.trim() == 'Income',
            )[0]
            .click();
    });
    await p.waitForTimeout(300);
    const l2 = await p.evaluate(() => document.querySelector('.phone').innerText);
    ok(
        /i2/.test(l2) && !/e3/.test(l2) && !/i1/.test(l2),
        'tapping Income opens only November income (i2)',
    );
    await p.evaluate(() => {
        FIN.goToTab('an', 'an', {});
    });
    // zero income and zero expense months
    await setup();
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns = S.txns.filter((t) => t.type != 'income');
        FIN.saveState();
    });
    await open('2026-11');
    await p.waitForTimeout(100);
    ok(num(await read('Savings')) == 0, 'savings never shows negative');
    ok(
        (await read('Savings rate')) == '—',
        'zero income shows a dash for savings rate, not 0% or NaN',
    );
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns = [];
        FIN.saveState();
    });
    await open('2026-11');
    await p.waitForTimeout(100);
    const t = await p.evaluate(() => document.body.innerText);
    ok(!/NaN|Infinity|undefined/.test(t), 'no NaN, Infinity or undefined with no transactions');
    ok(num(await read('Transactions')) == 0, 'transaction count is 0 only because there are none');
    // lifetime & year views render with numbers
    await setup();
    for (const mode of ['year', 'life']) {
        await p.evaluate((m) => {
            FIN.analytics().mode = m;
            FIN.goToTab('an', 'an', {});
            FIN.rerender();
        }, mode);
        await p.waitForTimeout(150);
    }
    const lt = await p.evaluate(() => document.body.innerText);
    ok(
        /2\.1 L|2,10,000|₹2\.10 L/.test(lt) || /210000|2\.1/.test(lt),
        'lifetime income shows 2.1 lakh',
    );
    ok(errs.length == 0, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'ANALYTICS CHECKS FAILED' : 'ALL ANALYTICS CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
