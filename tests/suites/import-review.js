// import-review.js — imported rows can be edited or deleted in the preview before anything is saved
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
    const clr = () =>
        p.evaluate(() =>
            document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e)),
        );
    const ev = (f, a) => p.evaluate(f, a);
    const cnt = () => ev(() => FIN.state().txns.length);
    const csv =
        'Date,Description,Debit,Credit,Balance,Ref\n2026-12-01,REVIEW ONE,100,,0,RVW000000001\n2026-12-02,REVIEW TWO,200,,0,RVW000000002\n2026-12-03,REVIEW THREE,300,,0,RVW000000003\n';
    const f = path.join(os.tmpdir(), 'rvw.csv');
    fs.writeFileSync(f, csv);
    const n0 = await cnt();
    await clr();
    await ev(() => FIN.goToTab('more', 'import', {}));
    await p.waitForTimeout(300);
    await p.setInputFiles('input[data-ch=impFile]', f);
    await p.waitForTimeout(400);
    for (let i = 0; i < 3; i++) {
        const a = await p.$('[data-act=impNext]');
        if (!a) break;
        await a.click();
        await p.waitForTimeout(250);
        if (await p.$('[data-act=impEdit]')) break;
    }
    ok(
        (await ev(() => document.querySelectorAll('[data-act=impEdit]').length)) == 3 &&
            (await ev(() => document.querySelectorAll('[data-act=impDel]').length)) == 3,
        'review step shows Edit and Delete on every row',
    );
    ok((await cnt()) == n0, 'nothing is saved yet while reviewing');
    await p.click('[data-act=impDel] >> nth=1');
    await p.waitForTimeout(300);
    ok(
        (await ev(() => document.querySelectorAll('[data-act=impEdit]').length)) == 2,
        'Delete removes the row from the import',
    );
    await p.click('[data-act=impEdit] >> nth=0');
    await p.waitForTimeout(400);
    await p.fill('#ie_m', 'REVIEW ONE FIXED');
    await p.fill('#ie_a', '150');
    await p.selectOption('#ie_t', 'income');
    await p.click('.sheet [data-x=ok]');
    await p.waitForTimeout(400);
    ok(
        await ev(() => document.body.innerText.includes('REVIEW ONE FIXED')),
        'Edit changes caption, amount and type in the list',
    );
    for (let i = 0; i < 4; i++) {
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
    const rows = await ev(() =>
        FIN.state()
            .txns.filter((t) => /^REVIEW/.test(t.mer))
            .map((t) => [t.mer, t.amt, t.type, t.cap]),
    );
    ok(
        (await cnt()) == n0 + 2 && rows.length == 2,
        'only the 2 kept rows were imported (' + n0 + ' → ' + (await cnt()) + ')',
    );
    const e = rows.find((r) => /FIXED/.test(r[0]));
    ok(
        e && e[1] == 150 && e[2] == 'income' && /REVIEW ONE/.test(e[3]),
        'edited values saved, original caption preserved',
    );
    ok(!rows.some((r) => /TWO/.test(r[0])), 'deleted row was not imported');
    console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
    if (errs.length) fail++;
    console.log(fail ? fail + ' REVIEW CHECK(S) FAILED' : 'ALL REVIEW CHECKS PASSED');
    await b.close();
    process.exit(fail ? 1 : 0);
})();
