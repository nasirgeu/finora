/**
 * Diversification
 *
 * Allocation across asset classes.
 */

SC.allocation = () => {
  const N = nw();
  const inv = N.parts.filter(p => p.val > 0);
  const t = sum(inv, p => p.val);
  const grp = {};
  inv.forEach(
    p =>
      (grp[p.k == 'acct' ? 'Cash and bank' : p.name] =
        (grp[p.k == 'acct' ? 'Cash and bank' : p.name] || 0) + p.val)
  );
  const items = Object.entries(grp)
    .sort((a, b) => b[1] - a[1])
    .map(([l, v], i) => ({ label: l, val: v, col: PAL[i] }));
  const top = items[0];
  if (!top)
    return {
      title: 'Diversification',
      body: empty('chart-pie', 'Nothing to analyse yet', 'Add accounts or investments first.'),
    };
  const m = mfAll();
  const eq = m.val;
  const debt = fdAll().val + ppfBal() + epfBal();
  const gold = goldAll().val;
  const cash = grp['Cash and bank'] || 0;
  return {
    title: 'Diversification',
    body: [
      `<div class="card flex" style="gap:14px">`,
      cDonut({ items, size: 150, c1: items.length + '', c2: 'asset types' }),
      `<div class="grow small">`,
      items
        .map(i =>
          [
            `<div class="flex" style="justify-content:space-between;padding:3px 0">`,
            `<span class="flex" style="gap:6px">`,
            `<b style="width:9px;height:9px;border-radius:3px;background:${i.col}">`,
            `</b>`,
            esc(i.label),
            `</span>`,
            `<b>`,
            `${Math.round((i.val / t) * 100)}%</b>`,
            `</div>`,
          ].join('')
        )
        .join(''),
      `</div>`,
      `</div>\n <div class="sh">By risk</div>`,
      `<div class="card">`,
      hbars(
        [
          { label: 'Equity (mutual funds)', val: eq, col: '#635BFF' },
          { label: 'Fixed income (FD, PPF, EPF)', val: debt, col: '#0FA3B1' },
          { label: 'Gold', val: gold, col: '#C2872B' },
          { label: 'Cash and bank', val: cash, col: '#8E8E93' },
        ],
        { fmt: i => Math.round((i.val / t) * 100) + '%' }
      ),
      `</div>\n `,
      note(
        `Your largest holding is ${esc(top.label)} at ${Math.round((top.val / t) * 100)}% of assets. ${top.val / t > 0.4 ? 'That is a high concentration — consider whether it matches your goals.' : 'No single asset dominates.'} This is a description of your mix, not a recommendation.`,
        'chart-pie'
      ),
    ].join(''),
  };
};
