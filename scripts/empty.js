// empty.js — after "Delete all data", every create form must still save (no hard-coded demo accounts)
const { chromium } = require('playwright');
let fail = 0;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/index.html#demo');
  await p.waitForTimeout(500);
  for (let i = 0; i < 3; i++) {
    await p.click('#obn');
    await p.waitForTimeout(80);
  }
  await p.waitForTimeout(1000);
  const clear = () =>
    p.evaluate(() =>
      document.querySelectorAll('.ov,.dlg').forEach(e => e.parentNode.removeChild(e))
    );
  await clear();
  await p.evaluate(() => {
    FIN.A.delAll();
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
        tx: FIN.S().txns.length,
        acc: FIN.S()
          .accounts.map(a => a.id)
          .join(),
        def: FIN.defAcct(),
      }))
    )
  );
  const set = (id, v) =>
    `{const e=document.querySelector('.sheet #${id}');if(e){e.value='${v}';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}}`;
  const T = async (name, fn, fill) => {
    await clear();
    const before = await p.evaluate(() => JSON.stringify(FIN.S()));
    await p.evaluate(fn);
    await p.waitForTimeout(350);
    await p.evaluate('(' + fill + ')()');
    await p.click('.sheet [data-x=ok]');
    await p.waitForTimeout(450);
    const r = await p.evaluate(() => ({
      open: !!document.querySelector('.sheet'),
      err: (document.querySelector('.sheet .err') || {}).textContent || '',
    }));
    const changed = (await p.evaluate(() => JSON.stringify(FIN.S()))) != before;
    if (r.open || !changed) {
      fail++;
    }
    console.log(r.open || !changed ? 'FAIL ' : 'ok   ', name, r.err);
  };
  await T('expense', () => FIN.A.add(), `()=>{${set('fa', '250')}${set('fm', 'Tea')}}`);
  await T(
    'income',
    () => FIN.A.addIncome(),
    `()=>{${set('fa', '5000')}${set('fm', 'Freelance gig')}}`
  );
  await T('budget', () => FIN.A.addBud(), `()=>{${set('bl', '4000')}}`);
  await T(
    'goal',
    () => FIN.A.addGoal(),
    `()=>{${set('gn2', 'Trip')}${set('gt2', '50000')}${set('gd2', '2030-01-01')}}`
  );
  await T(
    'loan',
    () => FIN.A.addLoan(),
    `()=>{${set('ll', 'SBI')}${set('lp', '500000')}${set('lr', '9')}${set('lnn', '60')}${set('lf', '2027-01-05')}}`
  );
  await T(
    'fd',
    () => FIN.A.addFd(),
    `()=>{${set('fb', 'SBI')}${set('fp', '100000')}${set('fr', '7')}${set('fmo', '12')}${set('fs', '2026-12-01')}}`
  );
  await T('gold', () => FIN.A.addGold(), `()=>{${set('gg', '10')}${set('gp', '6000')}}`);
  await clear();
  await p.evaluate(() => FIN.A.addSip());
  await p.waitForTimeout(350);
  {
    const askFund = await p.evaluate(() =>
      /Add your fund/.test((document.querySelector('.sheet') || {}).innerText || '')
    );
    if (!askFund) fail++;
    console.log(
      askFund ? 'ok   ' : 'FAIL ',
      'a SIP with no funds asks you to add your fund first (no sample funds offered)'
    );
  }
  await T(
    'fund',
    () => FIN.A.addFund(),
    `()=>{${set('cfn', 'Test Fund')}${set('cfu', '10')}${set('cfi', '1000')}${set('cfv', '120.5')}}`
  );
  await T('sip', () => FIN.A.addSip(), `()=>{${set('sa', '1000')}}`);
  await T(
    'recurring',
    () => FIN.A.addRec(),
    `()=>{${set('rn', 'Netflix')}${set('ra', '199')}${set('rd', '5')}}`
  );
  await T(
    'card',
    () => FIN.A.addCard(),
    `()=>{${set('cn', 'Test card')}${set('cb', 'HDFC')}${set('clim', '100000')}${set('cbd', '5')}${set('cdd', '25')}}`
  );
  await T('account', () => FIN.A.addAcct(), `()=>{${set('an', 'Kotak')}${set('ab', '1000')}}`);
  console.log(
    JSON.stringify(
      await p.evaluate(() => ({
        txAccts: FIN.S()
          .txns.map(t => t.acct)
          .join(),
        loans: FIN.S().loans.length,
        nw: Math.round(FIN.calc.nw().net),
      }))
    )
  );
  console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
  if (errs.length) fail++;
  console.log(fail ? fail + ' FAILED' : 'EMPTY-STATE FORMS OK');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
