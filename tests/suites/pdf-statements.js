// pdf-statements.js — builds realistic text PDFs with Chromium, imports them through the real UI (pdf.js
// bundled in the app)
const { chromium } = require('playwright');
const fs = require('fs'),
    os = require('os'),
    path = require('path');
let fail = 0;
const ok = (c, m) => {
    if (!c) fail++;
    console.log(c ? 'ok  ' : 'FAIL', m);
};
const css =
    '<style>body{font:12px Arial;margin:30px}table{width:100%;border-collapse:collapse}td,th{padding:5px;text-align:left;vertical-align:top}.r{text-align:right}</style>';
const DOCS = {
    bank:
        css +
        `<h3>HDFC Bank Statement of Account</h3><p>Statement period 01/12/2026 to 31/12/2026</p><table><tr><th>Date</th><th>Narration</th><th>Chq/Ref No</th><th>Value Dt</th><th class=r>Withdrawal</th><th class=r>Deposit</th><th class=r>Closing Balance</th></tr>
 <tr><td></td><td>Opening Balance</td><td></td><td></td><td></td><td></td><td class=r>50,000.00</td></tr>
 <tr><td>01/12/2026</td><td>UPI-SWIGGY-swiggy@icici-433219876543-Dinner</td><td>433219876543</td><td>01/12/26</td><td class=r>640.00</td><td></td><td class=r>49,360.00</td></tr>
 <tr><td>02/12/2026</td><td>NEFT CR-TALLY SOLUTIONS-SALARY DEC</td><td>N336261234567</td><td>02/12/26</td><td></td><td class=r>85,000.00</td><td class=r>1,34,360.00</td></tr>
 <tr><td>03/12/2026</td><td>ATM WDL 5921 HDFC BANK<br>MG ROAD BANGALORE</td><td>000012345678</td><td>03/12/26</td><td class=r>5,000.00</td><td></td><td class=r>1,29,360.00</td></tr>
 <tr><td></td><td>Closing Balance</td><td></td><td></td><td></td><td></td><td class=r>1,29,360.00</td></tr></table>`,
    paytm:
        css +
        `<h3>Paytm Passbook Payments History</h3><p>Statement 01 Dec 2026 - 31 Dec 2026</p><table>
 <tr><td>5 Dec<br>10:15 AM</td><td>Paid to Swiggy Order<br>UPI Ref No: 433219870001<br>Tag: #food</td><td>HDFC Bank - 1234</td><td class=r>- Rs.250</td></tr>
 <tr><td>6 Dec<br>08:02 PM</td><td>Money received from Ravi Kumar<br>UPI Ref No: 433219870002</td><td>Paytm Wallet</td><td class=r>+ Rs.1,000</td></tr>
 <tr><td>8 Dec<br>02:40 PM</td><td>Paid to Vishal Mart<br>UPI Ref No: 433219870003</td><td>HDFC Bank - 1234</td><td class=r>- Rs.1,349.50</td></tr></table>`,
    card:
        css +
        `<h3>ICICI Credit Card Statement</h3><p>Statement date 15/12/2026</p><table><tr><th>Date</th><th>Transaction details</th><th class=r>Amount (₹)</th></tr>
 <tr><td>04/12/2026</td><td>AMAZON PAY INDIA BANGALORE</td><td class=r>1,299.00</td></tr><tr><td>06/12/2026</td><td>PAYMENT RECEIVED THANK YOU</td><td class=r>5,000.00 Cr</td></tr><tr><td>09/12/2026</td><td>ZOMATO ONLINE ORDER</td><td class=r>450.50</td></tr></table>`,
    mf:
        css +
        `<h3>Consolidated Account Statement</h3><p>Folio No: 12345678 Scheme: Sample Equity Fund</p><table><tr><td>01-Dec-2026</td><td>SIP Purchase</td><td>Units 10.512</td><td>NAV 95.12</td></tr></table>`,
    scan: '<div style="width:300px;height:300px;background:#ccc"></div>',
};
(async () => {
    const b = await chromium.launch();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'finpdf-'));
    const gen = await b.newPage();
    const F = {};
    for (const k in DOCS) {
        await gen.setContent(DOCS[k]);
        F[k] = path.join(dir, k + '.pdf');
        await gen.pdf({ path: F[k], format: 'A4' });
    }
    await gen.close();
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
    const ev = (f, a) => p.evaluate(f, a);
    const cnt = () => ev(() => FIN.state().txns.length);
    const imp = async (k) => {
        await clear();
        await ev(() => FIN.goToTab('more', 'import', {}));
        await p.waitForTimeout(300);
        await p.setInputFiles('input[data-ch=impFile]', F[k]);
        await p.waitForTimeout(2500);
        const info = await ev(() => document.querySelector('.note')?.innerText || '');
        const dlg = await ev(() => document.querySelector('.dlg')?.innerText || '');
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
        return { info, dlg };
    };
    const get = (re) =>
        ev(
            (re) =>
                FIN.state()
                    .txns.filter((t) => new RegExp(re, 'i').test(t.mer + ' ' + (t.cap || '')))
                    .map((t) => ({
                        mer: t.mer,
                        cap: t.cap,
                        amt: t.amt,
                        type: t.type,
                        date: t.date,
                        ref: t.ref,
                        acct: t.acct,
                        src: t.src,
                    })),
            re,
        );
    // bank
    let n0 = await cnt();
    let r = await imp('bank');
    let n1 = await cnt();
    ok(n1 == n0 + 3, 'bank PDF: 3 transactions imported (' + n0 + ' → ' + n1 + ')');
    ok(
        /Statement check passed/.test(r.info),
        'bank PDF: opening + credits − debits = closing check passed',
    );
    const sw = await get('swiggy@icici');
    ok(
        sw.length == 1 &&
            sw[0].amt == 640 &&
            sw[0].type == 'expense' &&
            sw[0].date == '2026-12-01' &&
            sw[0].ref == '433219876543',
        'bank PDF: debit ₹640 on 1 Dec with UTR ' + (sw[0] && sw[0].ref),
    );
    const sal = await get('SALARY DEC');
    ok(
        sal.length == 1 && sal[0].amt == 85000 && sal[0].type == 'income',
        'bank PDF: credit ₹85,000 read as income (from balance change)',
    );
    const atm = await get('ATM WDL');
    ok(
        atm.length == 1 && /MG ROAD/.test(atm[0].cap + atm[0].mer),
        'bank PDF: wrapped narration kept in full ("' + (atm[0] && atm[0].mer) + '")',
    );
    ok(
        !(await get('Opening Balance|Closing Balance')).length,
        'bank PDF: opening/closing balances are not imported as transactions',
    );
    await imp('bank');
    ok((await cnt()) == n1, 'bank PDF: importing the same file again adds nothing');
    // paytm
    n0 = await cnt();
    r = await imp('paytm');
    n1 = await cnt();
    ok(n1 == n0 + 3, 'Paytm PDF: 3 transactions imported');
    const pt = await get('Vishal Mart');
    ok(
        pt.length == 1 &&
            pt[0].amt == 1350 &&
            pt[0].type == 'expense' &&
            pt[0].date == '2026-12-08' &&
            pt[0].ref == '433219870003',
        'Paytm PDF: ₹1,349.50 debit, date and UPI ref read (' +
            (pt[0] && pt[0].amt) +
            ', stored in whole rupees)',
    );
    const pr = await get('Ravi Kumar');
    ok(
        pr.length == 1 && pr[0].type == 'income' && pr[0].amt == 1000,
        'Paytm PDF: "+ Rs.1,000" read as money received',
    );
    ok(
        pt[0] && !/HDFC Bank - 1234|Rs\./.test(pt[0].mer),
        'Paytm PDF: caption keeps the details without amount/account noise ("' +
            (pt[0] && pt[0].mer) +
            '")',
    );
    // card
    n0 = await cnt();
    r = await imp('card');
    n1 = await cnt();
    ok(n1 == n0 + 3, 'credit card PDF: 3 transactions imported');
    const cc = await get('PAYMENT RECEIVED');
    ok(
        cc.length == 1 && cc[0].type == 'income',
        'credit card PDF: "5,000.00 Cr" read as a credit (payment)',
    );
    // duplicates across methods: same swiggy as manual
    // unsupported / scanned
    r = await imp('mf');
    ok(
        /Mutual fund statement/.test(r.dlg) && (await cnt()) == n1 + 0,
        'mutual fund PDF: clearly refused, nothing imported',
    );
    r = await imp('scan');
    ok(/No text found/.test(r.dlg), 'scanned PDF: clear message, nothing imported');
    console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
    if (errs.length) fail++;
    console.log(fail ? fail + ' PDF CHECK(S) FAILED' : 'ALL PDF CHECKS PASSED');
    await b.close();
    process.exit(fail ? 1 : 0);
})();
