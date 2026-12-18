// home-detail-sheets.js — tap-to-expand Home cards, swipe-to-delete rows, drag-to-dismiss sheets. Prints ALL
// DETAIL CHECKS PASSED
const { chromium } = require('playwright');
let bad = 0;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};
(async () => {
    const b = await chromium.launch();
    const ctx = await b.newContext({
        viewport: { width: 393, height: 852 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
    });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/index.html#demo');
    await p.waitForTimeout(700);
    for (let i = 0; i < 3; i++) {
        await p.click('#obn').catch(() => {});
        await p.waitForTimeout(80);
    }
    const sheetText = () =>
        p.evaluate(() => (document.querySelector('.sheet') || {}).innerText || '');
    const closeSheets = async () => {
        await p.evaluate(() => {
            const b = document.querySelector('.sheet [data-x=cancel]');
            b && b.click();
        });
        await p.waitForTimeout(450);
    };
    // 1) Spent card expands
    await p.evaluate(() => document.querySelector('[data-act=spDet]').click());
    await p.waitForTimeout(500);
    let t = await sheetText();
    ok(
        /Spending ·/.test(t) && /By category/.test(t) && /Biggest expenses/.test(t),
        'Spent card opens a spending breakdown',
    );
    const k = await p.evaluate(() => FIN.calc.monthlyAggregates().keys.slice(-1)[0]);
    const exp = await p.evaluate(() => {
        const a = FIN.calc.monthlyAggregates();
        const b = a.by[a.keys[a.keys.length - 1]];
        return b.exp;
    });
    ok(
        t.replace(/[,\s]/g, '').includes('₹' + exp),
        'the total in the sheet equals the month spending (' + exp + ')',
    );
    const catSum = await p.evaluate(() => {
        const a = FIN.calc.monthlyAggregates();
        const b = a.by[a.keys[a.keys.length - 1]];
        return Object.values(b.cats).reduce((s, v) => s + v, 0);
    });
    ok(catSum == exp, 'category amounts add up to the total');
    await p.evaluate(() => document.querySelector('.sheet [data-act=catGo]').click());
    await p.waitForTimeout(600);
    ok(
        await p.evaluate(
            () =>
                !document.querySelector('.sheet') &&
                !!document.querySelector('.scr') &&
                /Transactions/.test(document.querySelector('.scr .nb').innerText),
        ),
        'tapping a category in the sheet closes it and opens the filtered list',
    );
    await p.evaluate(() => FIN.goToTab('home'));
    await p.waitForTimeout(500);
    // 2) Income and Saved
    await p.evaluate(() => document.querySelector('[data-act=incDet]').click());
    await p.waitForTimeout(500);
    t = await sheetText();
    ok(/Income ·/.test(t) && /Money received/.test(t), 'Income card opens the money received list');
    await closeSheets();
    await p.evaluate(() => document.querySelector('[data-act=savDet]').click());
    await p.waitForTimeout(500);
    t = await sheetText();
    ok(
        /Saved ·/.test(t) &&
            /Put aside/.test(t) &&
            /Debt repaid/.test(t) &&
            /Kept in the bank/.test(t),
        'Saved card explains where the saving went',
    );
    ok(!/NaN|undefined/.test(t), 'no NaN or undefined in the sheet');
    const sv = await p.evaluate(() => {
        const a = FIN.calc.monthlyAggregates();
        const b = a.by[a.keys[a.keys.length - 1]];
        return [b.inv, b.debt, b.kept, b.sav];
    });
    ok(sv[0] + sv[1] + sv[2] == sv[3], 'put aside + debt + kept = saved (' + sv.join(' ') + ')');
    // 3) drag a sheet down to dismiss
    const touch = async (type, x, y, sel) =>
        p.evaluate(
            ([type, x, y, sel]) => {
                const el = sel
                    ? document.querySelector(sel)
                    : document.elementFromPoint(x, y) || document.body;
                const t = new Touch({ identifier: 7, target: el, clientX: x, clientY: y });
                el.dispatchEvent(
                    new TouchEvent(type, {
                        bubbles: true,
                        cancelable: true,
                        touches: type == 'touchend' ? [] : [t],
                        changedTouches: [t],
                    }),
                );
            },
            [type, x, y, sel],
        );
    await touch('touchstart', 200, 120, '.sheet .grab');
    for (const y of [150, 200, 260, 340]) await touch('touchmove', 200, y, '.sheet .grab');
    ok(
        await p.evaluate(() => /translateY/.test(document.querySelector('.sheet').style.transform)),
        'sheet follows the finger',
    );
    await touch('touchend', 200, 340, '.sheet .grab');
    await p.waitForTimeout(700);
    ok(
        await p.evaluate(() => !document.querySelector('.sheet')),
        'dragging a sheet down dismisses it',
    );
    // 4) swipe a transaction row to delete, then undo
    await p.evaluate(() => FIN.goToTab('txns'));
    await p.waitForTimeout(500);
    const n0 = await p.evaluate(() => FIN.state().txns.length);
    const id = await p.evaluate(
        () => JSON.parse(document.querySelector('.li[data-s=txn]').dataset.p).id,
    );
    const rowSel = '.li[data-s=txn]';
    const r = await p.evaluate((s) => {
        const e = document.querySelector(s).getBoundingClientRect();
        return { x: e.left + e.width - 30, y: e.top + e.height / 2 };
    }, rowSel);
    await touch('touchstart', r.x, r.y);
    for (const dx of [20, 60, 110, 170, 230]) await touch('touchmove', r.x - dx, r.y);
    ok(
        await p.evaluate(() => !!document.querySelector('.swd')),
        'a red Delete action appears behind the row',
    );
    await touch('touchend', r.x - 230, r.y);
    await p.waitForTimeout(700);
    ok(
        (await p.evaluate(() => FIN.state().txns.length)) == n0 - 1,
        'a long swipe deletes the transaction',
    );
    await p.evaluate(() => {
        const b = document.querySelector('.toast button,.toast [data-act],.toast .lnk,.toast a');
        b && b.click();
    });
    await p.waitForTimeout(500);
    ok((await p.evaluate(() => FIN.state().txns.length)) == n0, 'Undo brings it back');
    // short swipe snaps back
    await touch('touchstart', r.x, r.y);
    for (const dx of [10, 30, 50]) await touch('touchmove', r.x - dx, r.y);
    await touch('touchend', r.x - 50, r.y);
    await p.waitForTimeout(500);
    ok(
        (await p.evaluate(() => FIN.state().txns.length)) == n0 &&
            !(await p.evaluate(() => document.querySelector('.swd'))),
        'a short swipe does nothing',
    );
    ok(!errs.length, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'DETAIL CHECKS FAILED' : 'ALL DETAIL CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
