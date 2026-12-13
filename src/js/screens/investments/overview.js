/**
 * Investments overview
 *
 * Asset classes, allocation summary and the add-investment menu.
 */

const invFilter = a => a.filter(x => !(x.k == 'ppf' || x.k == 'epf') || x.val > 0 || x.inv > 0);

function invClasses() {
  const m = mfAll();
  const g = goldAll();
  const f = fdAll();
  const pb = ppfBal();
  const eb = epfBal();
  const ec = epfCalc();
  const ppfInv =
    S.ppf.bal0 +
    sum(
      S.txns.filter(t => t.to == 'ppf'),
      t => t.amt
    );
  const epfInv = S.epf.bal0 + sum(ec.hist, h => h.emp + h.er);
  const st = S.stocks.map(s => ({ inv: s.qty * s.avg, val: s.qty * s.price }));
  return invFilter([
    {
      k: 'mf',
      name: 'Mutual funds',
      sub: m.fs.length + ' funds · Groww',
      ic: 'chart-line',
      col: '#635BFF',
      inv: m.inv,
      val: m.val,
      kind: isDemo() ? 'Market value (simulated NAV)' : 'Market value (NAV you entered)',
      go: 'mf',
    },
    {
      k: 'gold',
      name: 'Gold',
      sub: g.g.toFixed(1) + ' g',
      ic: 'gem',
      col: '#C2872B',
      inv: g.inv,
      val: g.val,
      kind: 'Estimated value',
      go: 'gold',
    },
    {
      k: 'fd',
      name: 'Fixed deposits',
      sub: S.fds.length + ' deposits',
      ic: 'piggy-bank',
      col: '#3E9B5B',
      inv: f.inv,
      val: f.val,
      kind: 'Calculated value',
      go: 'fd',
    },
    {
      k: 'ppf',
      name: 'PPF',
      sub: 'Matures ' + mlab(mkOf(S.ppf.maturity)),
      ic: 'shield-check',
      col: '#0FA3B1',
      inv: ppfInv,
      val: pb,
      kind: S.ppf.manual ? 'Manually entered' : 'Calculated value',
      go: 'ppf',
    },
    {
      k: 'epf',
      name: 'EPF',
      sub: 'From payslips',
      ic: 'building-2',
      col: '#D14D86',
      inv: epfInv,
      val: eb,
      kind: S.epf.manual ? 'Manually entered' : 'Calculated value',
      go: 'epf',
    },
    {
      k: 'stocks',
      name: 'Stocks and ETFs',
      sub: S.stocks.length ? S.stocks.length + ' holdings' : 'None yet',
      ic: 'trending-up',
      col: '#3A7BD5',
      inv: sum(st, x => x.inv),
      val: sum(st, x => x.val),
      kind: isDemo() ? 'Simulated prices' : 'Prices you entered',
      go: 'stocks',
    },
    ...S.otherAssets
      .filter(o => o.inv)
      .map(o => ({
        k: 'oa' + o.id,
        name: o.name,
        sub:
          (o.type || 'Other') +
          (o.cost && o.date ? ' · CAGR ' + P(cagr(o.cost, o.val, o.date)) : ''),
        ic: o.type == 'NPS' ? 'landmark' : 'box',
        col: o.type == 'NPS' ? '#8C6A3B' : '#8E8E93',
        inv: o.cost || o.val,
        val: o.val,
        kind: 'Manually entered',
        act: 'editOA',
        ds: `data-id="${o.id}"`,
      })),
  ]);
}

const cagr = (cost, val, date) => {
  const y = ddiff(date, TD) / 365;
  return y > 0.2 && cost > 0 ? ((val / cost) ** (1 / y) - 1) * 100 : ((val - cost) / cost) * 100;
};

function invFirst() {
  const go1 = (i, t, s, o) => li({ icon: ibx(i), t1: t, t2: s, chev: 1, ...o });
  return {
    title: 'Investments',
    right: `<button class="nbtn" data-act="addInv" aria-label="Add investment">${ic('plus')}</button>`,
    body: [
      empty(
        'chart-pie',
        'No investments yet',
        'Add what you own. Finora tracks its value and returns using the numbers you enter.'
      ),
      `<div class="list">`,
      `${go1('chart-line', 'Mutual fund', 'Add a fund and its monthly SIP', { act: 'addSip' })}`,
      `${go1('trending-up', 'Stock or ETF', 'Quantity, average price and current price', { act: 'addStock' })}`,
      `${go1('gem', 'Gold', 'Coins, bars or jewellery', { act: 'addGold' })}`,
      `${go1('piggy-bank', 'Fixed deposit', 'Principal, rate and maturity', { act: 'addFd' })}`,
      `${go1('shield-check', 'PPF', 'Balance and yearly deposits', { go: 'ppf' })}`,
      `${go1('building-2', 'EPF', 'From your payslips or the passbook', { go: 'epf' })}`,
      `${go1('box', 'Other (NPS, bonds, property)', 'Anything else you own', { act: 'addOther' })}`,
      `</div>`,
      `<p`,
      ` class="hint">Finora has no live prices. You enter NAVs, share prices and the gold rate, and each value shows the date it was last updated.</p>`,
    ].join(''),
  };
}

SC.inv = () => {
  if (!invClasses().some(c => c.val > 0 || c.inv > 0) && !S.sips.length && !S.stocks.length)
    return invFirst();
  const cl = invClasses().filter(c => c.val > 0 || c.k == 'stocks');
  const inv = sum(cl, c => c.inv);
  const val = sum(cl, c => c.val);
  const g = val - inv;
  const m = mfAll();
  const items = cl.filter(c => c.val > 0).map(c => ({ label: c.name, val: c.val, col: c.col }));
  return {
    title: 'Investments',
    right: `<button class="nbtn" data-act="addInv" aria-label="Add investment">${ic('plus')}</button>`,
    body: [
      `<div class="card">`,
      `<div class="tiny sub">Current value</div>`,
      `<div class="big num">${M(val)}</div>`,
      `<div class="flex small" style="gap:14px;margin-top:4px">`,
      `<span class="sub">Invested ${MS(inv)}`,
      `</span>`,
      `<span class="${g >= 0 ? 'pos' : 'neg'}">`,
      `${MS(g, { plus: true })} (${PS(inv ? (g / inv) * 100 : 0)})</span>`,
      `</div>\n <div class="flex" style="gap:16px;margin-top:14px">`,
      cDonut({ items, size: 140, c1: MS(val), c2: 'total', act: 'invSel' }),
      `<div class="grow">`,
      items
        .map(i =>
          [
            `<div class="flex small" style="justify-content:space-between;padding:3px 0">`,
            `<span class="flex" style="gap:6px">`,
            `<b style="width:9px;height:9px;border-radius:3px;background:${i.col}">`,
            `</b>`,
            esc(i.label),
            `</span>`,
            `<span class="num sub">`,
            `${Math.round((i.val / val) * 100)}%</span>`,
            `</div>`,
          ].join('')
        )
        .join(''),
      `</div>`,
      `</div>`,
      `</div>\n <div class="sh">`,
      `<span>Asset classes</span>`,
      `<span>Value · return</span>`,
      `</div>`,
      `<div class="list">`,
      cl
        .map(c =>
          li({
            icon: ibd(c.ic, c.col),
            t1: c.name,
            t2: c.sub + ' · ' + c.kind,
            rt: `<span class="num">${MS(c.val)}</span>`,
            rt2: c.inv
              ? `<span class="${c.val >= c.inv ? 'pos' : 'neg'}">${PS(((c.val - c.inv) / c.inv) * 100)}</span>`
              : '',
            go: c.go,
            act: c.act,
            ds: c.ds,
          })
        )
        .join(''),
      `</div>\n <div class="sh">Mutual fund performance</div>`,
      `<div class="g3">`,
      `<div class="stat">`,
      `<div class="l">XIRR</div>`,
      `<div class="v pos">${P(m.xirr)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Absolute</div>`,
      `<div class="v">${PS(m.ret)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Monthly SIP</div>`,
      `<div class="v">`,
      MS(
        sum(
          S.sips.filter(s => s.on),
          s => s.amt
        )
      ),
      `</div>`,
      `</div>`,
      `</div>\n <div class="sh">Investment history</div>`,
      `<div class="card">`,
      (() => {
        const c = agg();
        const ks = c.keys.slice(-24);
        const vals = ks.map(k =>
          sum(
            S.txns.filter(t => t.cat == 'Investment' && mkOf(t.date) == k),
            t => t.amt
          )
        );
        return cBars({
          labels: ks.map(k => MN[+k.slice(5) - 1][0]),
          series: [{ name: 'Invested', col: '#635BFF', vals }],
          h: 120,
          maxLabels: 12,
        });
      })(),
      `<div`,
      ` class="tiny sub">Money moved into investments each month (SIPs, lump sums, PPF, FDs, gold).</div>`,
      `</div>\n `,
      note(
        isDemo()
          ? 'Values are labelled by how they are known: <b>market</b> (NAV-based, simulated here), <b>estimated</b> (gold at your own rate) or <b>calculated/manual</b> (FD, PPF, EPF). No live market data is used in this demo.'
          : 'Values are labelled by how they are known: <b>market</b> (the NAV or price you entered), <b>estimated</b> (gold at your own rate) or <b>calculated/manual</b> (FD, PPF, EPF). Finora never fetches live prices.',
        'badge-info'
      ),
      `\n <div class="g2">`,
      `<button class="btn sec" ${gp('capgains')}>`,
      `${ic('receipt-indian-rupee')}Capital gains</button>`,
      `<button class="btn sec" ${gp('allocation')}>`,
      `${ic('chart-pie')}Diversification</button>`,
      `</div>`,
    ].join(''),
  };
};

A.invSel = d => {
  const c = invClasses().find(x => x.name == d.v);
  if (c) go(c.go);
};

A.addInv = () =>
  sheet({
    title: 'Add investment',
    body: [
      `<div class="list">`,
      [
        ['Mutual fund SIP', 'chart-line', 'addSip'],
        ['Gold', 'gem', 'addGold'],
        ['Fixed deposit', 'piggy-bank', 'addFd'],
        ['Stock or ETF', 'trending-up', 'addStock'],
        ['Other asset (NPS, bonds, property…)', 'box', 'addOther'],
      ]
        .map(([t, i, a]) => li({ icon: ibx(i), t1: t, act: a, chev: 1 }))
        .join(''),
      `</div>`,
    ].join(''),
  });
