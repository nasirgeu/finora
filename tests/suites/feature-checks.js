// feature-checks.js — custom funds, loan charges, match-to-real-balance. Prints ALL FEATURE CHECKS PASSED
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
    await p.evaluate(() => {
        FIN.goToTab('inv', 'mf', {});
    });
    await p.waitForTimeout(100);
    const n0 = await p.evaluate(() => FIN.calc.mutualFundSummary().fs.length);
    await p.click('[data-act=addFund]');
    await p.waitForTimeout(200);
    await p
        .click('.sheet [data-ok], .sb ~ * button, .sheet button:has-text("Save")')
        .catch(() => {});
    const bad1 = await p.evaluate(() => document.querySelector('.err')?.textContent || '');
    ok(/fund name/i.test(bad1), 'empty fund form shows an error (' + bad1 + ')');
    await p.fill('#cfn', 'Test Small Cap');
    await p.fill('#cfu', '100');
    await p.fill('#cfi', '10000');
    await p.fill('#cfv', '110.5');
    await p.click('.sheet button:has-text("Save")');
    await p.waitForTimeout(200);
    const r = await p.evaluate(() => {
        const m = FIN.calc.mutualFundSummary();
        const f = m.fs.find((x) => x.name == 'Test Small Cap');
        return {
            n: m.fs.length,
            val: f && Math.round(f.val),
            inv: f && f.inv,
            nw: FIN.calc.netWorth().total ?? null,
        };
    });
    ok(
        r.n == n0 + 1 && r.val == 11050 && r.inv == 10000,
        'custom fund held: value 11,050 on 10,000 invested ' + JSON.stringify(r),
    );
    await p.reload();
    await p.waitForTimeout(600);
    ok(
        await p.evaluate(() =>
            FIN.calc.mutualFundSummary().fs.some((x) => x.name == 'Test Small Cap'),
        ),
        'custom fund survives reload',
    );
    await p.evaluate(() => {
        const S = FIN.state();
        S.accounts.push({
            id: 'tb',
            name: 'T Bank',
            kind: 'Bank',
            type: 'Savings',
            provider: '',
            sub: '',
            last: '',
            open: 1000,
        });
        FIN.saveState();
    });
    const gap = await p.evaluate(() => {
        const a = FIN.state().accounts.find((x) => x.id == 'tb');
        FIN.actions.matchBal({ id: 'tb' });
        return FIN.calc.accountBalance('tb');
    });
    await p.fill('#mbv', '5000');
    await p.click('.sheet button:has-text("Adjust")');
    await p.waitForTimeout(150);
    ok(
        (await p.evaluate(() => FIN.calc.accountBalance('tb'))) == 5000,
        'match to real balance sets balance to 5,000 (was ' + gap + ')',
    );
    await p.evaluate(() => {
        const S = FIN.state();
        S.loans.push({
            id: 'lt',
            name: 'T loan',
            lender: 'X',
            type: 'Personal',
            P: 100000,
            rate: 11,
            n: 12,
            emi: 9000,
            first: '2026-12-01',
            disb: '2026-11-01',
            acct: 'tb',
        });
        FIN.saveState();
        FIN.actions.loanCharge({ id: 'lt' });
    });
    await p.waitForTimeout(150);
    await p.fill('#lca', '1500');
    await p.click('.sheet button:has-text("Save")');
    await p.waitForTimeout(150);
    const lc = await p.evaluate(
        () =>
            FIN.state().txns.filter(
                (t) =>
                    /T loan/.test(t.mer) &&
                    t.type == 'transfer' &&
                    t.cat == 'Loan charges' &&
                    t.amt == 1500 &&
                    !t.loan,
            ).length,
    );
    ok(lc == 1, 'loan charge is saved but is neither spending nor saving');
    // recording an EMI: only the interest is spending, the principal only lowers the loan
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns = S.txns.filter((t) => !t.loan && !t.loanInt);
        S.loans = [
            {
                id: 'le',
                name: 'E loan',
                lender: 'X',
                type: 'Personal',
                P: 100000,
                rate: 12,
                n: 12,
                emi: 8885,
                first: '2026-12-05',
                disb: '2026-11-05',
                acct: 'tb',
            },
        ];
        FIN.saveState();
    });
    const eb = await p.evaluate(() => ({
        bank: FIN.calc.accountBalance('tb'),
        out: FIN.calc.loanInfo(FIN.state().loans[0]).out,
    }));
    await p.evaluate(() => {
        FIN.actions.payEmi({ id: 'le' });
        return 1;
    });
    await p.waitForTimeout(200);
    await p.click('.dlg button[data-r="1"]');
    await p.waitForTimeout(300);
    const ea = await p.evaluate(() => {
        const S = FIN.state(),
            c = FIN.calc,
            l = S.loans[0];
        const x = c.loanInfo(l);
        return {
            bank: c.accountBalance('tb'),
            out: x.out,
            spend: S.txns
                .filter((t) => t.type == 'expense' && t.loan)
                .reduce((s, t) => s + t.amt, 0),
            prin: S.txns
                .filter((t) => t.loan && t.type == 'transfer')
                .reduce((s, t) => s + t.amt, 0),
            paid: x.paid,
        };
    });
    ok(
        ea.spend == 0 && ea.prin == 8885,
        'an EMI is a transfer to the loan, never spending (' + ea.spend + ' / ' + ea.prin + ')',
    );
    ok(Math.round(eb.bank - ea.bank) == 8885, 'the bank goes down by the full EMI');
    ok(Math.round(eb.out - ea.out) == 7885, 'the loan balance goes down by the principal only');
    // debt reduction saving + migration of old EMI expenses
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns = S.txns.filter((t) => !t.loan);
        S.given = [];
        S.loans = [
            {
                id: 'ld',
                name: 'D loan',
                lender: 'X',
                type: 'Personal',
                P: 100000,
                rate: 12,
                n: 12,
                emi: 8885,
                first: '2026-12-05',
                disb: '2026-11-05',
                acct: 'tb',
            },
        ];
        S.txns.push(
            {
                id: 'old1',
                date: '2026-12-05',
                time: '07:30',
                amt: 8885,
                type: 'expense',
                cat: 'EMI',
                mer: 'D loan EMI',
                acct: 'tb',
                to: '',
                method: 'Bank transfer',
                tags: [],
                note: '',
                ref: '',
                src: 'manual',
                loan: 'ld',
            },
            {
                id: 'old2',
                date: '2026-12-06',
                time: '07:30',
                amt: 5000,
                type: 'expense',
                cat: 'EMI',
                mer: 'Unknown EMI',
                acct: 'tb',
                to: '',
                method: 'Bank transfer',
                tags: [],
                note: '',
                ref: '',
                src: 'manual',
            },
        );
        S.mig8 = 0;
        FIN.saveState();
    });
    await p.reload();
    await p.waitForTimeout(700);
    const dm = await p.evaluate(() => {
        const S = FIN.state(),
            c = FIN.calc,
            k = c.monthlyAggregates().by['2026-12'];
        const o1 = S.txns.find((t) => t.id == 'old1'),
            o2 = S.txns.find((t) => t.id == 'old2');
        return {
            t1: o1.type,
            d1: o1.date,
            t2: o2.type,
            rv: o2.tags.includes('Needs review'),
            debt: k.debt,
            inv: k.inv,
            sav: k.sav,
            exp: k.exp,
        };
    });
    ok(
        dm.t1 == 'transfer' && dm.d1 == '2026-12-05',
        'old EMI expense becomes a transfer, date untouched',
    );
    ok(
        dm.t2 == 'expense' && dm.rv,
        'EMI with no loan record is left alone and marked Needs review',
    );
    ok(
        dm.debt == 7885 && dm.sav >= dm.inv + dm.debt,
        'debt reduction saving = principal only (7,885 of 8,885); interest is not saving (' +
            dm.debt +
            ')',
    );
    ok(
        await p.evaluate(() => {
            const e = FIN.state().txns.filter((t) => t.type == 'expense');
            return !e.some((t) => t.id == 'old1') && e.some((t) => t.id == 'old2');
        }),
        'the matched EMI is not spending; the unmatched one still is',
    );
    ok(errs.length == 0, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'FEATURE CHECKS FAILED' : 'ALL FEATURE CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
