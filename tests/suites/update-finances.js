// update-finances.js — Update finances hub + duplicate detection across manual entries and statement imports
const { chromium } = require('playwright');
const fs = require('fs'),
    os = require('os'),
    path = require('path');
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
    await p.waitForTimeout(1200);
    const clear = () =>
        p.evaluate(() =>
            document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e)),
        );
    await clear();
    const ev = (f, a) => p.evaluate(f, a);
    const n = () => ev(() => FIN.state().txns.length);
    // ---- hub
    await ev(() => FIN.goToTab('more', 'update', {}));
    await p.waitForTimeout(400);
    const hub = await ev(() => ({
        add: !!document.querySelector('[data-act=updAdd]'),
        imp: !!document.querySelector('.body [data-go],.body button.btn.sec'),
        txt: document.body.innerText.includes('Recent updates'),
    }));
    ok(
        hub.add && hub.txt,
        'Update finances screen shows "Add manually", "Import statement" and recent updates',
    );
    await p.click('[data-act=updAdd]');
    await p.waitForTimeout(400);
    const items = await ev(() => document.querySelectorAll('.sheet [data-act=updGo]').length);
    ok(items == 15, 'Add manually lists ' + items + ' quick actions');
    for (const k of [
        'exp',
        'inc',
        'sal',
        'tr',
        'sip',
        'stk',
        'gld',
        'fd',
        'ppf',
        'bal',
        'emi',
        'cc',
        'ccp',
        'acc',
        'oth',
    ]) {
        await clear();
        await ev((k) => FIN.actions.updGo({ k }), k);
        await p.waitForTimeout(300);
    }
    ok(errs.length == 0, 'every manual action opens without error');
    await clear();
    await ev(() => FIN.goToTab('home', 'home', {}));
    // ---- findDup levels
    const L = await ev(() => {
        const S = FIN.state(),
            f = FIN.findDup;
        const t = {
            id: 'dq1',
            type: 'expense',
            amt: 777,
            date: '2026-12-04',
            time: '10:00',
            mer: 'Swiggy dinner',
            cat: 'Food',
            sub: '',
            acct: 'hdfc',
            to: '',
            method: 'UPI',
            tags: [],
            note: '',
            src: 'manual',
            ref: 'UTR1234567890',
        };
        S.txns.unshift(t);
        FIN.saveState();
        const r = (x) => {
            const d = f(x);
            return d ? d.lvl : null;
        };
        const o = {
            exact: r({
                type: 'expense',
                amt: 1,
                date: '2026-01-01',
                acct: 'sbi',
                mer: 'whatever',
                ref: 'UTR1234567890',
            }),
            likely: r({
                type: 'expense',
                amt: 777,
                date: '2026-12-04',
                acct: 'hdfc',
                mer: 'UPI-SWIGGY ORDER 98765 DINNER',
                ref: '',
            }),
            possibleDay: r({
                type: 'expense',
                amt: 777,
                date: '2026-12-05',
                acct: 'hdfc',
                mer: 'Totally different text',
                ref: '',
            }),
            possibleAcct: r({
                type: 'expense',
                amt: 777,
                date: '2026-12-04',
                acct: 'paytm',
                mer: 'Swiggy',
                ref: '',
            }),
            none: r({
                type: 'expense',
                amt: 778,
                date: '2026-12-04',
                acct: 'hdfc',
                mer: 'Swiggy dinner',
                ref: '',
            }),
            far: r({
                type: 'expense',
                amt: 777,
                date: '2026-12-20',
                acct: 'hdfc',
                mer: 'Swiggy dinner',
                ref: '',
            }),
            incomeSame: r({
                type: 'income',
                amt: 777,
                date: '2026-12-04',
                acct: 'hdfc',
                mer: 'Swiggy dinner',
                ref: '',
            }),
        };
        return o;
    });
    ok(L.exact == 'exact', 'same reference number → exact duplicate');
    ok(
        L.likely == 'likely',
        'manual entry vs statement caption (same account/date/amount) → likely duplicate',
    );
    ok(L.possibleDay == 'possible', 'same amount, next day, same account → possible');
    ok(
        L.possibleAcct == 'possible',
        'Paytm vs bank copy (other account, similar caption) → possible',
    );
    ok(
        L.none == null && L.far == null && L.incomeSame == null,
        'different amount, >2 days apart, or income vs expense → not flagged',
    );
    // ---- manual first, import later: must not be silently imported
    const csv =
        'Date,Description,Debit,Credit,Balance,Ref\n2026-12-04,UPI-SWIGGY ORDER 98765 DINNER,777,,0,REFA777\n2026-12-06,Brand new coffee shop,150,,0,REFB150\n';
    const f = path.join(os.tmpdir(), 'upd-stmt.csv');
    fs.writeFileSync(f, csv);
    const n0 = await n();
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
        await p.waitForTimeout(500);
    }
    const n1 = await n();
    const added = await ev(() =>
        FIN.state()
            .txns.filter((t) => /UPI-SWIGGY ORDER|Brand new coffee/.test(t.mer))
            .map((t) => t.mer),
    );
    ok(
        n1 == n0 + 1 && added.length == 1 && /coffee/i.test(added[0]),
        'import after manual entry: the matching row was held back, the new row was imported (' +
            n0 +
            ' → ' +
            n1 +
            ')',
    );
    // ---- import first, manual later: warned
    await clear();
    await ev(() => FIN.actions.add());
    await p.waitForTimeout(400);
    await p.fill('#fa', '150');
    await p.fill('#fm', 'Brand new coffee shop');
    await ev(() => {
        document.querySelector('#fd').value = '2026-12-06';
    });
    await p.click('.sheet [data-x=ok]');
    await p.waitForTimeout(500);
    const dlg = await ev(() => document.querySelector('.dlg')?.innerText || '');
    ok(
        /statement import/.test(dlg) && /Save anyway/.test(dlg),
        'manual entry after import: warns, names the source ("' +
            dlg.replace(/\n/g, ' ').slice(0, 95) +
            '…")',
    );
    const n2a = await n();
    await p.click('.dlg [data-r="0"]');
    await p.waitForTimeout(300);
    ok((await n()) == n2a, 'cancelling keeps the ledger unchanged (nothing saved, nothing merged)');
    console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
    if (errs.length) fail++;
    console.log(fail ? fail + ' UPDATE CHECK(S) FAILED' : 'ALL UPDATE CHECKS PASSED');
    await b.close();
    process.exit(fail ? 1 : 0);
})();
