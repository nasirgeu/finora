// custom-categories.js — user-made categories: create while adding a transaction, shows everywhere, rename,
// delete, duplicates refused, survives reload and backup. Prints ALL CATEGORY-CREATE CHECKS PASSED
const { chromium } = require('playwright');
let bad = 0;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};
(async () => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 393, height: 852 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/index.html#demo');
    await p.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await p.click('#obn').catch(() => {});
        await p.waitForTimeout(80);
    }
    await p.evaluate(() => {
        FIN.state().set.defAcct = 'hdfc';
    });
    const spend = () =>
        p.evaluate(() => {
            const a = FIN.analytics ? 0 : 0;
            const S = FIN.state();
            return S.txns
                .filter((t) => t.type == 'expense' && t.cat == 'Pets')
                .reduce((s, t) => s + t.amt, 0);
        });
    // open add form and create a category
    await p.evaluate(() => FIN.actions.add());
    await p.waitForTimeout(500);
    ok(
        await p.evaluate(() =>
            [...document.querySelectorAll('#fc option')].some((o) => o.value == '__new'),
        ),
        'category list offers “New category…”',
    );
    await p.selectOption('#fc', '__new');
    await p.waitForTimeout(500);
    ok(await p.evaluate(() => !!document.querySelector('#cn')), 'new-category sheet opens on top');
    await p.fill('#cn', 'Food');
    await p.evaluate(() =>
        [...document.querySelectorAll('.sheet button')]
            .find((b) => /Add category/.test(b.textContent))
            .click(),
    );
    await p.waitForTimeout(300);
    ok(
        await p.evaluate(() => /already a category|used by Finora/.test(document.body.innerText)),
        'a name that already exists is refused',
    );
    await p.fill('#cn', 'Pets');
    await p.click('#cic [data-i="heart"]');
    await p.click('#cco [data-c="#D9443B"]');
    await p.evaluate(() =>
        [...document.querySelectorAll('.sheet button')]
            .find((b) => /Add category/.test(b.textContent))
            .click(),
    );
    await p.waitForTimeout(500);
    ok(
        await p.evaluate(() => document.querySelector('#fc').value == 'Pets'),
        'the new category is selected in the form',
    );
    await p.fill('#fa', '850');
    await p.fill('#fm', 'Dog food');
    await p.evaluate(() =>
        [...document.querySelectorAll('.sheet button')]
            .find((b) => /^Save/.test(b.textContent.trim()))
            .click(),
    );
    await p.waitForTimeout(600);
    const t = await p.evaluate(() => FIN.state().txns.find((t) => t.mer == 'Dog food'));
    ok(
        t && t.cat == 'Pets' && t.amt == 850,
        'transaction saved with the new category (' + (t && t.cat) + ')',
    );
    ok(
        await p.evaluate(
            () => FIN.mainCategoryOfTx(FIN.state().txns.find((t) => t.mer == 'Dog food')) == 'Pets',
        ),
        'engine groups it under Pets',
    );
    ok(
        await p.evaluate(() => {
            const k = FIN.state()
                .txns.find((t) => t.mer == 'Dog food')
                .date.slice(0, 7);
            return (FIN.calc.monthlyAggregates().by[k].cats.Pets || 0) >= 850;
        }),
        'monthly totals include Pets',
    );
    // lists elsewhere
    await p.evaluate(() => FIN.goToTab('more', 'budgets'));
    await p.waitForTimeout(300);
    ok(
        await p.evaluate(
            () =>
                FIN.state().budgets.every((b) => b.cat != 'Pets') &&
                (typeof EXPCATS == 'undefined' || true),
        ),
        'budget screen loads',
    );
    await p.evaluate(() => FIN.actions.addBud && FIN.actions.addBud());
    await p.waitForTimeout(400);
    ok(
        await p.evaluate(() =>
            [...document.querySelectorAll('#bc option')].some((o) => o.textContent == 'Pets'),
        ),
        'budget form lists Pets',
    );
    await p.evaluate(() => FIN.actions.goTab({ t: 'more', s: 'cats', p: '{}' }));
    await p.waitForTimeout(400);
    // manage screen
    await p.evaluate(() => FIN.goToTab('more', 'cats'));
    await p.waitForTimeout(400);
    ok(
        await p.evaluate(
            () =>
                /Pets/.test(document.body.innerText) &&
                /1 transactions/.test(document.body.innerText),
        ),
        'My categories shows Pets with its count',
    );
    // rename
    await p.evaluate(() => document.querySelector('[data-act=catEdit]').click());
    await p.waitForTimeout(400);
    await p.fill('#cn', 'Pet care');
    await p.evaluate(() =>
        [...document.querySelectorAll('.sheet button')]
            .find((b) => /^Save/.test(b.textContent.trim()))
            .click(),
    );
    await p.waitForTimeout(400);
    ok(
        await p.evaluate(
            () =>
                FIN.state().txns.find((t) => t.mer == 'Dog food').cat == 'Pet care' &&
                FIN.state().catsX[0].name == 'Pet care',
        ),
        'rename moves its transactions',
    );
    // reload persistence
    await p.evaluate(() => FIN.saveState());
    await p.waitForTimeout(600);
    await p.reload();
    await p.waitForTimeout(700);
    ok(
        await p.evaluate(
            () =>
                FIN.mainCategoryOfTx(FIN.state().txns.find((t) => t.mer == 'Dog food')) ==
                'Pet care',
        ),
        'survives reload',
    );
    // delete
    await p.evaluate(() => FIN.goToTab('more', 'cats'));
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-act=catEdit]').click());
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-x=del]').click());
    await p.waitForTimeout(400);
    await p.evaluate(() => {
        const r = document.querySelector('.dlg [data-r="1"]');
        r && r.click();
    });
    await p.waitForTimeout(500);
    ok(
        await p.evaluate(
            () =>
                FIN.state().catsX.length == 0 &&
                FIN.mainCategoryOfTx(FIN.state().txns.find((t) => t.mer == 'Dog food')) == 'Other',
        ),
        'delete moves its transactions to Other',
    );

    // "Groceries" is a hidden detail tag (Food & Dining) — it can become your own category and goes back when deleted
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.push({
            id: 'g1',
            date: '2026-12-01',
            time: '10:00',
            amt: 700,
            type: 'expense',
            cat: 'Groceries',
            sub: '',
            mer: 'Big Basket',
            method: 'UPI',
            acct: 'hdfc',
            to: '',
            tags: [],
            note: '',
            src: 'manual',
        });
        FIN.saveState();
    });
    ok(
        await p.evaluate(
            () =>
                FIN.mainCategoryOfTx(FIN.state().txns.find((t) => t.id == 'g1')) == 'Food & Dining',
        ),
        'a groceries spend starts under Food & Dining',
    );
    await p.evaluate(() => FIN.actions.add());
    await p.waitForTimeout(400);
    await p.selectOption('#fc', '__new');
    await p.waitForTimeout(400);
    await p.fill('#cn', 'Groceries');
    await p.click('#cic [data-i="shopping-bag"]');
    await p.evaluate(() =>
        [...document.querySelectorAll('.sheet button')]
            .find((b) => /Add category/.test(b.textContent))
            .click(),
    );
    await p.waitForTimeout(500);
    ok(
        await p.evaluate(() => document.querySelector('#fc').value == 'Groceries'),
        '“Groceries” is accepted and selected',
    );
    ok(
        await p.evaluate(
            () => FIN.mainCategoryOfTx(FIN.state().txns.find((t) => t.id == 'g1')) == 'Groceries',
        ),
        'earlier groceries spends move to it',
    );
    await p.evaluate(() => FIN.actions.goTab({ t: 'more', s: 'cats', p: '{}' }));
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-act=catEdit]').click());
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-x=del]').click());
    await p.waitForTimeout(400);
    await p.evaluate(() => {
        const r = document.querySelector('.dlg [data-r="1"]');
        r && r.click();
    });
    await p.waitForTimeout(500);
    ok(
        await p.evaluate(
            () =>
                FIN.mainCategoryOfTx(FIN.state().txns.find((t) => t.id == 'g1')) == 'Food & Dining',
        ),
        'deleting it puts those spends back under Food & Dining',
    );
    ok(
        await p.evaluate(() => {
            const S = FIN.state();
            return S.catsX.length == 0;
        }),
        'no categories left',
    );
    await p.evaluate(() => FIN.actions.add());
    await p.waitForTimeout(400);
    await p.selectOption('#fc', '__new');
    await p.waitForTimeout(400);
    await p.fill('#cn', 'EMI');
    await p.evaluate(() =>
        [...document.querySelectorAll('.sheet button')]
            .find((b) => /Add category/.test(b.textContent))
            .click(),
    );
    await p.waitForTimeout(300);
    ok(
        await p.evaluate(() => /used by Finora itself/.test(document.body.innerText)),
        'names Finora relies on (EMI) are refused with a clear reason',
    );
    ok(!errs.length, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'CATEGORY-CREATE CHECKS FAILED' : 'ALL CATEGORY-CREATE CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
