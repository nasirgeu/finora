// empty-state-forms.js — after "Delete all data", every create form must still save (no hard-coded demo
// accounts)
const { chromium } = require('playwright');
let fail = 0;
(async () => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/index.html#demo');
    await p.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await p.click('#obn');
        await p.waitForTimeout(80);
    }
    await p.waitForTimeout(1000);
    const clear = () =>
        p.evaluate(() =>
            document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e)),
        );
    await clear();
    await p.evaluate(() => {
        FIN.actions.delAll();
    });
    await p.waitForTimeout(300);
    for (let i = 0; i < 2; i++) {
        const bs = await p.$$('.dlg button');
        if (bs.length) await bs[bs.length - 1].click();
        await p.waitForTimeout(500);
    }
    await p.waitForTimeout(800);
    console.log(
        JSON.stringify(
            await p.evaluate(() => ({
                tx: FIN.state().txns.length,
                acc: FIN.state()
                    .accounts.map((a) => a.id)
                    .join(),
                def: FIN.defaultAccountId(),
            })),
        ),
    );
    // Types a value into a field of the open sheet, firing the same events a user would.
    const fillSheet = (fields) =>
        p.evaluate((fields) => {
            for (const [id, value] of Object.entries(fields)) {
                const field = document.querySelector('.sheet #' + id);
                if (!field) continue;
                field.value = value;
                field.dispatchEvent(new Event('input', { bubbles: true }));
                field.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }, fields);
    const T = async (name, fn, fields) => {
        await clear();
        const before = await p.evaluate(() => JSON.stringify(FIN.state()));
        await p.evaluate(fn);
        await p.waitForTimeout(350);
        await fillSheet(fields);
        await p.click('.sheet [data-x=ok]');
        await p.waitForTimeout(450);
        const r = await p.evaluate(() => ({
            open: !!document.querySelector('.sheet'),
            err: (document.querySelector('.sheet .err') || {}).textContent || '',
        }));
        const changed = (await p.evaluate(() => JSON.stringify(FIN.state()))) != before;
        if (r.open || !changed) {
            fail++;
        }
        console.log(r.open || !changed ? 'FAIL ' : 'ok   ', name, r.err);
    };
    await T('expense', () => FIN.actions.add(), { fa: '250', fm: 'Tea' });
    await T('income', () => FIN.actions.addIncome(), { fa: '5000', fm: 'Freelance gig' });
    await T('budget', () => FIN.actions.addBud(), { bl: '4000' });
    await T('goal', () => FIN.actions.addGoal(), { gn2: 'Trip', gt2: '50000', gd2: '2030-01-01' });
    await T('loan', () => FIN.actions.addLoan(), {
        ll: 'SBI',
        lp: '500000',
        lr: '9',
        lnn: '60',
        lf: '2027-01-05',
    });
    await T('fd', () => FIN.actions.addFd(), {
        fb: 'SBI',
        fp: '100000',
        fr: '7',
        fmo: '12',
        fs: '2026-12-01',
    });
    await T('gold', () => FIN.actions.addGold(), { gg: '10', gp: '6000' });
    await clear();
    await p.evaluate(() => FIN.actions.addSip());
    await p.waitForTimeout(350);
    {
        const askFund = await p.evaluate(() =>
            /Add your fund/.test((document.querySelector('.sheet') || {}).innerText || ''),
        );
        if (!askFund) fail++;
        console.log(
            askFund ? 'ok   ' : 'FAIL ',
            'a SIP with no funds asks you to add your fund first (no sample funds offered)',
        );
    }
    await T('fund', () => FIN.actions.addFund(), {
        cfn: 'Test Fund',
        cfu: '10',
        cfi: '1000',
        cfv: '120.5',
    });
    await T('sip', () => FIN.actions.addSip(), { sa: '1000' });
    await T('recurring', () => FIN.actions.addRec(), { rn: 'Netflix', ra: '199', rd: '5' });
    await T('card', () => FIN.actions.addCard(), {
        cn: 'Test card',
        cb: 'HDFC',
        clim: '100000',
        cbd: '5',
        cdd: '25',
    });
    await T('account', () => FIN.actions.addAcct(), { an: 'Kotak', ab: '1000' });
    console.log(
        JSON.stringify(
            await p.evaluate(() => ({
                txAccts: FIN.state()
                    .txns.map((t) => t.acct)
                    .join(),
                loans: FIN.state().loans.length,
                nw: Math.round(FIN.calc.netWorth().net),
            })),
        ),
    );
    console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
    if (errs.length) fail++;
    console.log(fail ? fail + ' FAILED' : 'EMPTY-STATE FORMS OK');
    await b.close();
    process.exit(fail ? 1 : 0);
})();
