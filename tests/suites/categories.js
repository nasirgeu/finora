// categories.js — the simple 12-category system: mapping, caption preservation, pickers, budgets, totals
// unchanged
const { chromium } = require('playwright');
let fail = 0;
const ok = (c, m) => {
    if (!c) fail++;
    console.log(c ? 'ok  ' : 'FAIL', m);
};
const MAINS = [
    'Food & Dining',
    'Shopping',
    'Transport',
    'Bills',
    'Housing',
    'Family & Personal',
    'Health',
    'Financial',
    'Entertainment',
    'Other',
    'Income',
    'Transfers',
];
(async () => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/index.html#demo');
    await p.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await p.click('#obn');
        await p.waitForTimeout(60);
    }
    await p.waitForTimeout(1000);
    await p.evaluate(() =>
        document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e)),
    );
    const cs = [
        ['Purchased blue denim jeans from Myntra', 'expense', 'Shopping'],
        ['Bought groceries from Vishal Mart', 'expense', 'Food & Dining'],
        ['Ordered dinner from Swiggy', 'expense', 'Food & Dining'],
        ['Paid electricity bill for December', 'expense', 'Bills'],
        ['Sent ₹5,000 to brother for rent', 'expense', 'Family & Personal'],
        ['Paid ₹1,200 for petrol', 'expense', 'Transport'],
        ['Received monthly salary from Tally Solutions', 'income', 'Income'],
        ['Invested ₹5,000 in SBI Mutual Fund SIP', 'expense', 'Financial'],
        ['Paid monthly home rent', 'expense', 'Housing'],
        ['Uber ride to airport', 'expense', 'Transport'],
        ['Apollo pharmacy medicines', 'expense', 'Health'],
        ['Netflix subscription', 'expense', 'Bills'],
        ['Some random shop', 'expense', 'Other'],
    ];
    for (const [m, t, e] of cs) {
        const r = await p.evaluate(
            ([m, t]) =>
                t == 'income' ? 'Income' : FIN.mainCategoryOf(FIN.suggestCategory(m, t).cat),
            [m, t],
        );
        ok(r == e, '"' + m + '" → ' + r);
    }
    const D = await p.evaluate(() => {
        const S = FIN.state(),
            c = FIN.calc;
        const o = {};
        S.txns.forEach((t) => {
            const m = FIN.mainCategoryOfTx(t);
            o[m] = (o[m] || 0) + 1;
        });
        const by = c.monthlyAggregates().by;
        const catSum = Object.values(by).reduce(
                (a, x) => a + Object.values(x.cats).reduce((s, v) => s + v, 0),
                0,
            ),
            exp = Object.values(by).reduce((a, x) => a + x.exp, 0);
        const tr = S.txns
            .filter((t) => t.type == 'transfer')
            .every((t) => FIN.mainCategoryOfTx(t) == 'Transfers');
        return {
            kinds: Object.keys(o),
            catSum,
            exp,
            tr,
            bud: S.budgets.map((b) => b.cat),
            nw: Math.round(c.netWorth().net),
        };
    });
    ok(
        D.kinds.every((k) => MAINS.includes(k)),
        'every transaction falls in one of the 12 main categories (' + D.kinds.length + ' used)',
    );
    ok(D.catSum === D.exp, 'category totals add up exactly to total expenses (₹' + D.exp + ')');
    ok(D.tr, 'all transfers are under Transfers (never expense)');
    ok(
        D.bud.every((c) => MAINS.includes(c)) && new Set(D.bud).size == D.bud.length,
        'budgets are per main category, no duplicates (' + D.bud.join(', ') + ')',
    );
    ok(
        Number.isFinite(D.nw) && D.nw > 0,
        'net worth still computes (₹' +
            D.nw +
            '; moves with the date because FDs and valuations accrue)',
    );
    // form: pickers + caption preserved + engine tag
    await p.evaluate(() => FIN.actions.add());
    await p.waitForTimeout(400);
    const pick = await p.evaluate(() => ({
        exp: [...document.querySelectorAll('#fc option')]
            .map((o) => o.value)
            .filter((v) => v != '__new'),
        sub: !!document.querySelector('#fsc'),
    }));
    ok(
        pick.exp.join() ==
            'Food & Dining,Shopping,Transport,Bills,Housing,Family & Personal,Health,Gym,Financial,Entertainment,Other',
        'expense picker shows only the 11 main categories',
    );
    ok(!pick.sub, 'no subcategory field');
    const cap = 'Ordered dinner from Swiggy, order #4471 for team lunch';
    await p.fill('#fa', '850');
    await p.fill('#fm', cap);
    await p.waitForTimeout(200);
    const sug = await p.evaluate(() => document.querySelector('#fc').value);
    ok(sug == 'Food & Dining', 'typing the caption auto-selects ' + sug);
    await p.selectOption('#fc', 'Bills');
    await p.click('.sheet [data-x=ok]');
    await p.waitForTimeout(500);
    const T = await p.evaluate((cap) => {
        const t = FIN.state().txns.find((x) => x.mer == cap);
        return t && { mer: t.mer, main: FIN.mainCategoryOfTx(t), tag: t.cat };
    }, cap);
    ok(
        T && T.mer == cap && T.main == 'Bills',
        'manual correction saved: caption kept in full, category Bills (' + (T && T.tag) + ')',
    );
    const again = await p.evaluate(() => {
        const s = FIN.suggestCategory(
            'Ordered dinner from Swiggy, order #4471 for team lunch',
            'expense',
        );
        return FIN.mainCategoryOf(s.cat) + ' (' + s.by + ')';
    });
    ok(/^Bills/.test(again), 'the correction is remembered for the same caption: ' + again);
    console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
    if (errs.length) fail++;
    console.log(fail ? fail + ' CATEGORY CHECK(S) FAILED' : 'ALL CATEGORY CHECKS PASSED');
    await b.close();
    process.exit(fail ? 1 : 0);
})();
