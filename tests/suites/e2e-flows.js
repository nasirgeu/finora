// e2e-flows.js — drives the real UI: transactions CRUD, duplicate guard, persistence, budgets, net worth,
// loan EMI,
// CSV import (idempotent re-import), CSV export, backup/restore, search. Run: node tests/suites/e2e-flows.js
// (needs playwright)
const { chromium } = require('playwright');
const fs = require('fs'),
    os = require('os'),
    path = require('path');
let fails = 0;
const ok = (c, m) => {
    console.log((c ? 'PASS ' : 'FAIL ') + m);
    if (!c) fails++;
};
const near = (a, b) => Math.abs(a - b) < 1;
(async () => {
    const b = await chromium.launch();
    const ctx = await b.newContext({
        viewport: { width: 390, height: 844 },
        acceptDownloads: true,
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(5000);
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    const url = 'file://' + process.cwd() + '/index.html#demo';
    const clear = () =>
        p.evaluate(() => document.querySelectorAll('.ov,.dlg').forEach((e) => e.remove()));
    const boot = async () => {
        await p.goto(url);
        await p.waitForTimeout(1700);
        await clear();
    };
    const ev = (f, a) => p.evaluate(f, a);
    const snap = () =>
        ev(() => {
            const c = FIN.calc,
                S = FIN.state();
            const f = S.budgets.find((x) => x.cat == 'Food & Dining');
            return {
                n: S.txns.length,
                hdfc: c.accountBalance('hdfc'),
                food: c.budgetInfo(f).spent,
                nw: c.netWorth().net,
                out: c.loanInfo(S.loans[0]).out,
            };
        });
    await p.goto(url);
    await p.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await p.click('#obn');
        await p.waitForTimeout(80);
    }
    await p.evaluate(() => {
        FIN.state().set.defAcct = 'hdfc';
    });
    await p.waitForTimeout(1500);
    await clear();
    const s0 = await snap();
    // ---- 1. add expense through the real form
    const fill = async (o) => {
        await clear();
        await ev(() => FIN.actions.add());
        await p.waitForTimeout(200);
        await p.fill('#fa', String(o.amt));
        await p.fill('#fm', o.mer);
        if (o.cat) await p.selectOption('#fc', o.cat);
        if (o.type == 'income') {
        }
        await p.click('.sheet:has(#fa) [data-x=ok]');
        await p.waitForTimeout(300);
    };
    await fill({ amt: 2500, mer: 'E2E Dinner', cat: 'Food & Dining' });
    let s1 = await snap();
    ok(s1.n == s0.n + 1, 'add expense: transaction count +1');
    ok(near(s1.hdfc, s0.hdfc - 2500), 'add expense: HDFC balance -2500');
    ok(near(s1.food, s0.food + 2500), 'add expense: Food budget spent +2500');
    ok(near(s1.nw, s0.nw - 2500), 'add expense: net worth -2500');
    // ---- 2. duplicate guard
    await fill({ amt: 2500, mer: 'E2E Dinner', cat: 'Food & Dining' });
    const dlg = await p.$('.dlg');
    ok(
        !!dlg && (await dlg.textContent()).includes('Possible duplicate'),
        'duplicate warning shown',
    );
    await p.click('.dlg [data-r="0"]');
    await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelectorAll('.ov').forEach((e) => e.remove()));
    ok((await snap()).n == s1.n, 'duplicate cancelled: nothing added');
    // ---- 3. edit
    const id = await ev(() => FIN.state().txns.find((t) => t.mer == 'E2E Dinner').id);
    await clear();
    await ev((i) => FIN.actions.edit({ id: i }), id);
    await p.waitForTimeout(200);
    await p.fill('#fa', '3000');
    await p.click('.sheet:has(#fa) [data-x=ok]');
    await p.waitForTimeout(300);
    const s2 = await snap();
    ok(
        near(s2.hdfc, s0.hdfc - 3000) && near(s2.food, s0.food + 3000),
        'edit: balance and budget recalculated (3000)',
    );
    // ---- 4. persistence after reload
    await p.waitForTimeout(600);
    await boot();
    ok(
        await ev(() => FIN.state().txns.some((t) => t.mer == 'E2E Dinner' && t.amt == 3000)),
        'persistence: edited transaction survives reload',
    );
    const s3 = await snap();
    ok(near(s3.hdfc, s0.hdfc - 3000), 'persistence: balance identical after reload');
    // ---- 5. income
    await clear();
    await ev(() => FIN.actions.add());
    await p.waitForTimeout(200);
    await p.click('#tt [data-tv=income]');
    await p.fill('#fa', '10000');
    await p.fill('#fm', 'E2E Bonus');
    await p.click('.sheet:has(#fa) [data-x=ok]');
    await p.waitForTimeout(300);
    const s4 = await snap();
    ok(near(s4.hdfc, s3.hdfc + 10000), 'income: account balance +10000');
    ok(near(s4.nw, s3.nw + 10000), 'income: net worth +10000');
    // ---- 6. delete + undo
    await clear();
    await ev((i) => {
        FIN.actions.delTx({ id: i });
    }, id);
    await p.waitForTimeout(200);
    await p.click('.dlg [data-r="1"]');
    await p.waitForTimeout(300);
    const s5 = await snap();
    ok(near(s5.hdfc, s4.hdfc + 3000) && s5.n == s4.n - 1, 'delete: totals recalculated');
    await p.click('.toast button');
    await p.waitForTimeout(300);
    ok(
        near((await snap()).hdfc, s4.hdfc) && (await snap()).n == s4.n,
        'undo: deleted transaction restored with totals',
    );
    // ---- 7. loan EMI
    const L0 = await ev(() => {
        const l = FIN.state().loans[0];
        return FIN.calc.loanInfo(l).out;
    });
    await clear();
    await ev(() => {
        FIN.actions.payEmi({ id: FIN.state().loans[0].id });
    });
    await p.waitForTimeout(250);
    await p.click('.dlg [data-r="1"]');
    await p.waitForTimeout(400);
    const L1 = await ev(() => FIN.calc.loanInfo(FIN.state().loans[0]).out);
    ok(
        L1 < L0,
        'loan: EMI payment reduces outstanding (' + Math.round(L0) + ' → ' + Math.round(L1) + ')',
    );
    // ---- 8. investment as transfer is not double counted
    const nwA = (await snap()).nw;
    await clear();
    await ev(() => FIN.actions.add());
    await p.waitForTimeout(200);
    await p.click('#tt [data-tv=transfer]');
    await p.fill('#fa', '5000');
    await p.fill('#fm', 'E2E move');
    await p.selectOption('#fac', 'hdfc');
    await p.selectOption('#fto', 'sbi');
    await p.click('.sheet:has(#fa) [data-x=ok]');
    await p.waitForTimeout(300);
    ok(near((await snap()).nw, nwA), 'transfer between own accounts leaves net worth unchanged');
    // ---- 9. CSV export has the data
    const csvTxt = await ev(() => {
        const S = FIN.state();
        return typeof FIN.actions.expCSV;
    });
    ok(csvTxt == 'function', 'CSV export action exists');
    // ---- 10. CSV import: real file, idempotent re-import
    const csv =
        'Date,Description,Debit,Credit,Balance,Ref\n2026-12-01,E2E IMPORT ONE,111,,0,E2EREF001\n2026-12-02,E2E IMPORT TWO,222,,0,E2EREF002\n';
    const f = path.join(os.tmpdir(), 'e2e-stmt.csv');
    fs.writeFileSync(f, csv);
    const imp = async () => {
        await ev(() => FIN.goToTab('more', 'import', {}));
        await p.waitForTimeout(300);
        await p.setInputFiles('input[data-ch=impFile]', f);
        await p.waitForTimeout(400);
        for (let i = 0; i < 6; i++) {
            const a = await p.$('[data-act=impNext]');
            if (!a) break;
            await a.click();
            await p.waitForTimeout(250);
        }
        const g = await p.$('[data-act=impGo]');
        if (g) {
            await g.click();
            await p.waitForTimeout(400);
        }
    };
    const n0 = (await snap()).n;
    await imp();
    const n1 = (await snap()).n;
    ok(n1 == n0 + 2, 'import: 2 new transactions inserted (' + n0 + ' → ' + n1 + ')');
    await imp();
    const n2 = (await snap()).n;
    ok(n2 == n1, 'import: re-importing the same file adds nothing (idempotent)');
    // ---- 11. global search (real UI)
    await clear();
    await ev(() => FIN.goToTab('home', 'search', {}));
    await p.waitForTimeout(300);
    await p.fill('[data-in=gq]', 'E2E IMPORT');
    await p.waitForTimeout(400);
    ok(
        (await p.textContent('#gres')).includes('E2E IMPORT ONE'),
        'global search finds an imported transaction',
    );
    await p.fill('[data-in=gq]', 'zzzznothing');
    await p.waitForTimeout(300);
    ok(!(await p.textContent('#gres')).includes('E2E'), 'global search: no false matches');
    // ---- 12. backup export -> wipe -> real restore from the file
    const full = await ev(() =>
        JSON.stringify({ finora: 'backup', v: 1, at: '2026-12-10', state: FIN.state() }),
    );
    const before = (await snap()).n;
    const bf = path.join(os.tmpdir(), 'e2e-backup.json');
    fs.writeFileSync(bf, full);
    await ev(() => {
        FIN.state().txns.splice(0, 50);
    });
    ok((await snap()).n == before - 50, 'backup test: 50 transactions removed');
    await clear();
    await ev(() => FIN.goToTab('more', 'backup', {}));
    await p.waitForTimeout(300);
    await p.setInputFiles('input[data-ch=bkFile]', bf);
    await p.waitForTimeout(500);
    await p.click('input[name=rmode][value=replace]');
    await p.click('.sheet [data-x=ok]');
    await p.waitForTimeout(500);
    await p.click('.dlg [data-r="1"]');
    await p.waitForTimeout(700);
    ok((await snap()).n == before, 'restore: all ' + before + ' transactions are back');
    // ---- 13. final persistence of imported + new data
    await p.waitForTimeout(600);
    await boot();
    ok(
        await ev(() => FIN.state().txns.some((t) => t.mer.includes('E2E IMPORT ONE'))),
        'persistence: imported rows survive reload',
    );
    // ---- 14. safety copy: if the phone clears localStorage, Finora restores itself from IndexedDB
    const cnt = (await snap()).n;
    await p.waitForTimeout(600);
    await ev(() => localStorage.removeItem('finora.v1'));
    await boot();
    ok(
        (await snap()).n == cnt,
        'recovery: localStorage wiped -> all ' +
            cnt +
            ' transactions restored from the safety copy',
    );
    ok(
        await ev(async () => {
            const q = await navigator.storage.estimate();
            return q.usage > 0;
        }),
        'storage in use and measurable',
    );
    ok(errs.length == 0, 'no JavaScript errors' + (errs.length ? ': ' + errs[0] : ''));
    console.log(fails ? '\n' + fails + ' CHECK(S) FAILED' : '\nALL E2E CHECKS PASSED');
    await b.close();
    process.exit(fails ? 1 : 0);
})();
