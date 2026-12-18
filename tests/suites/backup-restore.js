// backup-restore.js — merge restore (duplicate-safe, idempotent), replace restore with undo, and
// corrupt-file rejection
const { chromium } = require('playwright');
let fail = 0;
const ok = (c, m) => {
    if (!c) fail++;
    console.log(c ? 'ok  ' : 'FAIL', m);
};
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
    // build a backup, then diverge the live data
    const N0 = await p.evaluate(() => {
        const S = FIN.state();
        window.__bk = {
            finora: 'backup',
            v: 1,
            at: '2026-12-01',
            state: JSON.parse(JSON.stringify(S)),
        };
        const gone = S.txns.slice(5, 15).map((t) => t.id);
        S.txns = S.txns.filter((t) => !gone.includes(t.id));
        const mine = ['m1', 'm2', 'm3'].map((id, i) => ({
            id,
            type: 'expense',
            amt: 111 + i,
            date: '2026-12-02',
            time: '10:00',
            mer: 'Only here ' + id,
            cat: 'Food',
            sub: '',
            acct: 'hdfc',
            to: '',
            method: 'UPI',
            tags: [],
            note: '',
            src: 'manual',
        }));
        S.txns.unshift(...mine);
        FIN.saveState();
        return S.txns.length;
    });
    const R = await p.evaluate(() => {
        const r = FIN.mergeState(FIN.state(), window.__bk.state);
        const r2 = FIN.mergeState(r.state, window.__bk.state);
        return {
            add: r.added.txns,
            skip: r.skipped.txns,
            n: r.state.txns.length,
            keeps: ['m1', 'm2', 'm3'].every((id) => r.state.txns.some((t) => t.id == id)),
            again: r2.added.txns + r2.added.other,
            uniq: new Set(r.state.txns.map((t) => t.id)).size == r.state.txns.length,
        };
    });
    ok(R.add == 10, 'merge adds exactly the 10 missing transactions (' + R.add + ')');
    ok(
        R.skip == N0 - 3,
        'merge skips the ' + (N0 - 3) + ' transactions already present (' + R.skip + ')',
    );
    ok(R.keeps, 'records only in the live data (3) are kept');
    ok(R.again == 0, 'merging the same backup again adds nothing (idempotent)');
    ok(R.uniq, 'no duplicate transaction IDs after merge');
    // full UI flow: merge
    const flow = async (mode, expectTxns) => {
        await p.evaluate(() => {
            FIN.restore(window.__bk);
        });
        await p.waitForTimeout(500);
        await p.evaluate((m) => {
            document.querySelector('input[name=rmode][value=' + m + ']').click();
        }, mode);
        await p.click('.sheet [data-x=ok]');
        await p.waitForTimeout(500);
        const msg = await p.evaluate(() => document.querySelector('.dlg p')?.textContent || '');
        await p.click('.dlg [data-r="1"]');
        await p.waitForTimeout(700);
        return msg;
    };
    let msg = await flow('merge');
    let n = await p.evaluate(() => FIN.state().txns.length);
    ok(n == N0 + 10, 'UI merge: transactions ' + N0 + ' → ' + n + ' · "' + msg.slice(0, 70) + '…"');
    // replace + undo
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns.unshift({
            id: 'zz',
            type: 'expense',
            amt: 5,
            date: '2026-12-03',
            time: '10:00',
            mer: 'After merge',
            cat: 'Food',
            sub: '',
            acct: 'hdfc',
            to: '',
            method: 'UPI',
            tags: [],
            note: '',
            src: 'manual',
        });
        FIN.saveState();
    });
    const before = await p.evaluate(() => FIN.state().txns.length);
    msg = await flow('replace');
    n = await p.evaluate(() => FIN.state().txns.length);
    const bkN = await p.evaluate(() => window.__bk.state.txns.length);
    ok(n == bkN, 'UI replace: data equals backup (' + n + ' transactions)');
    const hasPrev = await p.evaluate(() => !!localStorage.getItem('finora.prevAt'));
    ok(hasPrev, 'safety copy recorded before replace');
    await p.evaluate(() => {
        FIN.actions.undoRestore();
    });
    await p.waitForTimeout(500);
    await p.click('.dlg [data-r="1"]');
    await p.waitForTimeout(700);
    n = await p.evaluate(() => FIN.state().txns.length);
    ok(n == before, 'undo restore brings back the previous data (' + n + ' = ' + before + ')');
    // corrupt files rejected, data untouched
    const bad = [
        {
            finora: 'backup',
            v: 1,
            at: 'x',
            state: {
                v: 1,
                txns: [{ id: 'a', date: '2026-01-01', amt: -5, type: 'expense', mer: 'x' }],
                accounts: [],
                set: {},
            },
        },
        { finora: 'backup', v: 1, state: {} },
        { hello: 1 },
        null,
    ];
    for (const [i, o] of bad.entries()) {
        const c0 = await p.evaluate(() => JSON.stringify(FIN.state()).length);
        await p.evaluate((o) => {
            FIN.restore(o);
        }, o);
        await p.waitForTimeout(300);
        const dlg = await p.evaluate(() => !!document.querySelector('.dlg'));
        if (dlg) await p.click('.dlg [data-r="1"]');
        await p.waitForTimeout(200);
        const c1 = await p.evaluate(() => JSON.stringify(FIN.state()).length);
        ok(dlg && c0 == c1, 'corrupt backup #' + (i + 1) + ' rejected, data unchanged');
    }
    console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
    if (errs.length) fail++;
    console.log(fail ? fail + ' BACKUP CHECK(S) FAILED' : 'ALL BACKUP CHECKS PASSED');
    await b.close();
    process.exit(fail ? 1 : 0);
})();
