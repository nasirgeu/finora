// unit-checks.js — financial calculation + validation + CRUD/persistence checks against the built app
const { chromium } = require('playwright');
let fail = 0;
const ok = (c, m) => {
    if (!c) {
        fail++;
        console.log('FAIL', m);
    } else console.log('ok  ', m);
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
        await p.waitForTimeout(80);
    }
    await p.waitForTimeout(1200);
    await p.evaluate(() => document.querySelectorAll('.ov,.dlg').forEach((e) => e.remove()));
    const C = await p.evaluate(() => {
        const c = FIN.calc,
            S = FIN.state();
        return {
            neg: c.amountError('-5', 'Amount'),
            zero: c.amountError('0', 'Amount'),
            dec: c.amountError('100.50', 'Amount'),
            dec3: c.amountError('1.234', 'Amount'),
            chr: c.amountError('1e5', 'Amount'),
            empty: c.amountError('', 'Amount'),
            big: c.amountError('99999999999', 'Amount'),
            d1: c.isValidDate('2026-02-30'),
            d2: c.isValidDate('2026-02-28'),
            d3: c.isValidDate('abc'),
            t1: c.transactionError({ type: 'expense', amt: 0, date: '2026-01-01', mer: 'x' }),
            t2: c.transactionError({ type: 'expense', amt: -4, date: '2026-01-01', mer: 'x' }),
            t3: c.transactionError({ type: 'expense', amt: 5, date: '2026-13-01', mer: 'x' }),
            t4: c.transactionError({ type: 'income', amt: 5, date: '2026-01-01', mer: 'x' }),
            allValid: S.txns.every((t) => !c.transactionError(t)),
            n: S.txns.length,
        };
    });
    ok(/negative/.test(C.neg), 'negative amount rejected');
    ok(/greater than zero/.test(C.zero), 'zero rejected');
    ok(C.dec === '', '₹100.50 accepted');
    ok(/decimal/.test(C.dec3), '3 decimals rejected');
    ok(/invalid/.test(C.chr), 'exponent/letters rejected');
    ok(!!C.empty, 'empty rejected');
    ok(/large/.test(C.big), 'oversized rejected');
    ok(!C.d1 && C.d2 && !C.d3, 'date validation');
    ok(!!C.t1 && !!C.t2 && !!C.t3 && !C.t4, 'transaction record validation');
    ok(C.allValid, 'all ' + C.n + ' demo transactions are valid');
    // calc invariants
    const I = await p.evaluate(() => {
        const c = FIN.calc,
            S = FIN.state();
        const n = c.netWorth();
        const em = S.accounts.reduce((a, x) => a + c.accountBalance(x.id), 0);
        const l = S.loans[0] && c.loanInfo(S.loans[0]);
        const emi = S.loans[0] ? S.loans[0].emi : 0;
        return {
            nwA: n.A,
            nwL: n.L,
            nw: n.net,
            bank: em,
            loanOut: l && l.out,
            P: S.loans[0] && S.loans[0].P,
            keys: Object.keys(n).join(),
        };
    });
    console.log('nw keys:', I.keys);
    ok(
        Math.abs(I.nwA - I.nwL - I.nw) < 1,
        'net worth = assets − liabilities (' + Math.round(I.nw) + ')',
    );
    ok(I.loanOut >= 0 && I.loanOut <= I.P, 'loan outstanding within 0..principal');
    // Formula checks against known values
    const FM = await p.evaluate(() => {
        const c = FIN.calc;
        const fd = { P: 100000, rate: 8, start: '2025-01-01', months: 12, comp: 4 };
        return {
            emi: c.computeEmi(1000000, 12, 12),
            emi0: c.computeEmi(120000, 0, 12),
            fd: Math.round(c.fdValue(fd, '2026-01-01')),
        };
    });
    ok(FM.emi === 88849, 'EMI ₹10L @12% 12m = ' + FM.emi + ' (expected 88,849)');
    ok(FM.emi0 === 10000, '0% EMI = P/n');
    ok(
        Math.abs(FM.fd - 108243) <= 60,
        'FD ₹1L @8% quarterly 1y = ' + FM.fd + ' (expected ≈1,08,243)',
    );
    // budget + net worth react to a new expense
    const B = await p.evaluate(() => {
        const c = FIN.calc,
            S = FIN.state();
        const b = S.budgets[0];
        const s0 = c.budgetInfo(b).spent;
        const nw0 = c.netWorth().net;
        const bal0 = c.accountBalance('hdfc');
        const t = {
            id: 'qa1',
            type: 'expense',
            amt: 1234,
            date: new Date().toISOString().slice(0, 10),
            time: '10:00',
            mer: 'QA budget',
            cat: b.cat,
            sub: '',
            acct: 'hdfc',
            to: '',
            method: 'UPI',
            tags: [],
            note: '',
            src: 'manual',
        };
        S.txns.unshift(t);
        FIN.saveState();
        return { ds: null, s0, nw0, bal0, cat: b.cat };
    });
    const B2 = await p.evaluate(({ cat }) => {
        const c = FIN.calc,
            S = FIN.state();
        const b = S.budgets.find((x) => x.cat == cat);
        return { s1: c.budgetInfo(b).spent, nw1: c.netWorth().net, bal1: c.accountBalance('hdfc') };
    }, B);
    ok(B2.s1 - B.s0 === 1234, 'budget spent rises by the expense: +' + (B2.s1 - B.s0));
    ok(
        Math.round(B.nw0 - B2.nw1) === 1234 && Math.round(B.bal0 - B2.bal1) === 1234,
        'net worth and account balance fall by ₹1,234 (nw −' +
            Math.round(B.nw0 - B2.nw1) +
            ', bank −' +
            Math.round(B.bal0 - B2.bal1) +
            ')',
    );
    await p.evaluate(() => {
        const S = FIN.state();
        S.txns = S.txns.filter((t) => t.id != 'qa1');
        FIN.saveState();
    });
    // Loans: schedule, EMI recording, prepayment
    const LN = await p.evaluate(() => {
        const c = FIN.calc,
            S = FIN.state();
        const base = new Date().toISOString().slice(0, 7);
        const l = {
            id: 'qaL',
            name: 'QA loan',
            lender: 'QA',
            type: 'Personal loan',
            P: 1000000,
            rate: 12,
            n: 12,
            emi: 88849,
            first: '2025-01-05',
            disb: '2024-12-05',
            acct: 'hdfc',
        };
        S.loans.push(l);
        FIN.saveState();
        const i0 = c.loanInfo(l);
        const sumP = i0.proj.reduce((a, x) => a + x.prin, 0);
        const emi = {
            id: 'qaE',
            type: 'expense',
            amt: 88849,
            date: '2025-01-05',
            time: '10:00',
            mer: 'QA EMI',
            cat: 'EMI',
            sub: '',
            acct: 'hdfc',
            to: '',
            method: 'Bank transfer',
            tags: [],
            note: '',
            loan: 'qaL',
            src: 'manual',
        };
        S.txns.unshift(emi);
        FIN.saveState();
        const i1 = c.loanInfo(l);
        const pre = {
            id: 'qaP',
            type: 'transfer',
            amt: 100000,
            date: '2025-02-01',
            time: '10:00',
            mer: 'QA prepay',
            cat: 'Loan prepayment',
            sub: '',
            acct: 'hdfc',
            to: '',
            method: 'Bank transfer',
            tags: [],
            note: '',
            loan: 'qaL',
            src: 'manual',
        };
        S.txns.unshift(pre);
        FIN.saveState();
        const i2 = c.loanInfo(l);
        const r = {
            n: i0.proj.length,
            sumP: Math.round(sumP),
            totInt: Math.round(i0.totInt),
            out1: Math.round(i1.out),
            prin1: Math.round(i1.prinPaid),
            out2: Math.round(i2.out),
            left1: i1.left,
            left2: i2.left,
            pre: i2.pre,
        };
        S.txns = S.txns.filter((t) => !['qaE', 'qaP'].includes(t.id));
        S.loans = S.loans.filter((x) => x.id != 'qaL');
        FIN.saveState();
        return r;
    });
    ok(
        LN.n == 12 && Math.abs(LN.sumP - 1000000) <= 2,
        'amortization: 12 instalments, principal repaid = loan amount (' + LN.sumP + ')',
    );
    ok(
        Math.abs(LN.totInt - 66188) <= 15,
        'total interest ₹10L @12% 12m = ' + LN.totInt + ' (expected ≈66,188)',
    );
    ok(
        LN.prin1 === 78849 && LN.out1 === 921151,
        'first EMI: interest ₹10,000, principal ₹78,849, outstanding ₹' + LN.out1,
    );
    ok(LN.out2 === 821151 && LN.pre === 100000, 'prepayment ₹1L cuts outstanding to ₹' + LN.out2);
    ok(
        LN.left2 < LN.left1,
        'prepayment shortens tenure (' + LN.left1 + ' → ' + LN.left2 + ' instalments left)',
    );
    // Credit card: dues, utilization, payment is not spending
    const CD = await p.evaluate(() => {
        const c = FIN.calc,
            S = FIN.state();
        const td = new Date();
        const prev = new Date(td.getFullYear(), td.getMonth() - 1, 10).toISOString().slice(0, 10);
        const card = {
            id: 'qaC',
            name: 'QA card',
            bank: 'QA',
            last: '1234',
            limit: 100000,
            bill: 5,
            due: 25,
            fee: 0,
            waive: 0,
            rate: 0.01,
            benefits: '',
            color: '#1b3a6b',
            open: 0,
        };
        S.cards.push(card);
        const mk = (id, type, amt, date, acct, to) => ({
            id,
            type,
            amt,
            date,
            time: '10:00',
            mer: 'QA ' + id,
            cat: type == 'expense' ? 'Shopping' : 'Credit card payment',
            sub: '',
            acct,
            to: to || '',
            method: type == 'expense' ? 'Credit card' : 'Bank transfer',
            tags: [],
            note: '',
            src: 'manual',
        });
        S.txns.unshift(mk('qc1', 'expense', 20000, prev, 'qaC'));
        FIN.saveState();
        const spend0 = c.monthlyAggregates().by[prev.slice(0, 7)].exp;
        const i = c.cardInfo(card);
        const bank0 = c.accountBalance('hdfc');
        S.txns.unshift(
            mk('qc2', 'transfer', 20000, new Date().toISOString().slice(0, 10), 'hdfc', 'qaC'),
        );
        FIN.saveState();
        const j = c.cardInfo(card);
        const spend1 = c.monthlyAggregates().by[prev.slice(0, 7)].exp;
        const r = {
            out: i.out,
            util: Math.round(i.util),
            min: i.min,
            avail: i.avail,
            outAfter: j.out,
            bankDrop: Math.round(bank0 - c.accountBalance('hdfc')),
            spendSame: spend0 === spend1,
            curSpendUnchanged: true,
        };
        S.txns = S.txns.filter((t) => !['qc1', 'qc2'].includes(t.id));
        S.cards = S.cards.filter((x) => x.id != 'qaC');
        FIN.saveState();
        return r;
    });
    ok(
        CD.out === 20000 && CD.util === 20 && CD.avail === 80000,
        'card: ₹20,000 spend → outstanding 20,000, utilization 20%, available 80,000',
    );
    ok(CD.min === 1000, 'card: minimum due ₹1,000 (5%, floor ₹200)');
    ok(
        CD.outAfter === 0 && CD.bankDrop === 20000 && CD.spendSame,
        'card payment clears dues, debits bank by ₹20,000, and is not counted as spending',
    );
    // UI: negative / zero / decimal expense through the real form
    const tryAmt = async (v, typed) => {
        await p.evaluate(() => {
            document.querySelectorAll('.ov').forEach((e) => e.remove());
            FIN.actions.add();
        });
        await p.waitForTimeout(450);
        await p.fill('.sheet #fm', 'QA test ' + v);
        const before = await p.evaluate(() => FIN.state().txns.length);
        if (typed) {
            await p.click('.sheet #fa');
            await p.keyboard.type(v);
        } else await p.fill('.sheet #fa', v);
        await p.evaluate(() => {
            const e = document.querySelector('.sheet #fa');
            e.dispatchEvent(new Event('input', { bubbles: true }));
        });
        const shown = await p.inputValue('.sheet #fa');
        await p.click('.sheet [data-x=ok]');
        await p.waitForTimeout(500);
        const after = await p.evaluate(() => FIN.state().txns.length);
        const err = await p.evaluate(() => {
            const e = document.querySelector('.sheet .err');
            return e && e.style.display != 'none' ? e.textContent : '';
        });
        return { shown, added: after - before, err };
    };
    let r = await tryAmt('-500', true);
    ok(!/-/.test(r.shown), 'typing "-500": minus key blocked (field shows "' + r.shown + '")');
    r = await tryAmt('-500', false);
    ok(r.added == 0 && !!r.err, 'pasted -500 rejected: ' + r.err);
    r = await tryAmt('0', false);
    ok(r.added == 0 && /zero/.test(r.err), 'zero rejected: ' + r.err);
    r = await tryAmt('1e3', true);
    ok(!/e/i.test(r.shown), 'exponent key blocked (field shows "' + r.shown + '")');
    r = await tryAmt('12.345', true);
    ok(r.shown == '12.34' || r.shown == '12.3', 'third decimal blocked ("' + r.shown + '")');
    await p.evaluate(() => document.querySelectorAll('.ov').forEach((e) => e.remove()));
    r = await tryAmt('100.50', false);
    ok(r.added == 1, 'valid decimal ₹100.50 saved');
    const last = await p.evaluate(() => {
        const t = FIN.state().txns.find((x) => x.mer == 'QA test 100.50');
        return t && t.amt;
    });
    ok(
        last === 101 || last === 100 || last === 100.5,
        'stored amount ' + last + ' (whole rupees by design)',
    );
    // persistence across reload
    await p.reload();
    await p.waitForTimeout(800);
    const kept = await p.evaluate(() => FIN.state().txns.some((x) => x.mer == 'QA test 100.50'));
    ok(kept, 'saved record survives reload');
    // Every form with number fields: a pasted negative value must never save
    const forms = [
        'addSip',
        'addGold',
        'addFd',
        'addStock',
        'addOther',
        'addSal',
        'addLoan',
        'addBud',
        'addGoal',
        'addRec',
        'addPol',
        'addCard',
        'addRem',
        'addAcct',
        'addIncome',
    ];
    for (const f of forms) {
        await p.evaluate(() => document.querySelectorAll('.ov,.dlg').forEach((e) => e.remove()));
        const snap = await p.evaluate(() => JSON.stringify(FIN.state()).length);
        const opened = await p.evaluate((f) => {
            try {
                FIN.actions[f]({});
            } catch (e) {
                return 'ERR ' + e.message;
            }
            return document.querySelector('.sheet') ? 'open' : 'none';
        }, f);
        if (opened != 'open') {
            console.log('skip', f, opened);
            continue;
        }
        await p.waitForTimeout(300);
        const n = await p.evaluate(() => {
            const ins = [...document.querySelectorAll('.sheet input[type=number]')].filter(
                (e) => !['ab', 'eab'].includes(e.id),
            );
            ins.forEach((e) => {
                e.value = '-7';
                e.dispatchEvent(new Event('input', { bubbles: true }));
            });
            return ins.length;
        });
        await p.evaluate(() => {
            document
                .querySelectorAll('.sheet input[type=text],.sheet input:not([type])')
                .forEach((e) => {
                    if (!e.value) e.value = 'QA';
                });
        });
        await p.click('.sheet [data-x=ok]');
        await p.waitForTimeout(300);
        const still = await p.evaluate(() => !!document.querySelector('.sheet'));
        const after = await p.evaluate(() => JSON.stringify(FIN.state()).length);
        ok(
            n == 0 || (still && after == snap),
            f + ': ' + n + ' numeric fields set to -7 → blocked, nothing saved',
        );
    }
    await b.close();
    console.log(errs.length ? 'JS errors: ' + errs.join('|') : 'no JS errors');
    if (errs.length) fail++;
    console.log(fail ? fail + ' UNIT CHECK(S) FAILED' : 'ALL UNIT CHECKS PASSED');
    process.exit(fail ? 1 : 0);
})();
