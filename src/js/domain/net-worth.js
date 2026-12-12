/**
 * Net worth
 *
 * Assets minus liabilities, now or at any past date.
 */

// Net worth
function nw(at) {
  const d = at || TD;
  const parts = [];
  const lp = [];
  S.accounts.forEach(a =>
    parts.push({
      k: 'acct',
      id: a.id,
      name: a.name,
      grp: a.kind == 'Cash' ? 'Cash' : 'Bank accounts',
      val: acctBal(a.id, at),
      ic: a.kind == 'Cash' ? 'wallet' : 'landmark',
    })
  );
  let mf = 0;
  FUNDDEF.forEach(f => (mf += fundHold(f.id, at).val));
  parts.push({ k: 'mf', name: 'Mutual funds', grp: 'Investments', val: mf, ic: 'chart-line' });
  const gr = at
    ? S.goldRate.k24 * (0.5 + 0.5 * clamp(1 - mdiff(mkOf(at), CURM) / 70, 0, 1))
    : S.goldRate.k24;
  parts.push({
    k: 'gold',
    name: 'Gold',
    grp: 'Investments',
    val: sum(
      S.gold.filter(g => g.date <= d),
      g => (g.g * gr * g.karat) / 24
    ),
    ic: 'gem',
  });
  parts.push({
    k: 'fd',
    name: 'Fixed deposits',
    grp: 'Investments',
    val: sum(S.fds, f => (f.start <= d && fdMat(f) >= d ? fdVal(f, d) : 0)),
    ic: 'piggy-bank',
  });
  if (!at) {
    parts.push({ k: 'ppf', name: 'PPF', grp: 'Retirement', val: ppfBal(), ic: 'shield-check' });
    parts.push({ k: 'epf', name: 'EPF', grp: 'Retirement', val: epfBal(), ic: 'building-2' });
  } else {
    const ph = ppfCalc().hist;
    const eh = epfCalc().hist;
    const fy = fyOf(mkOf(at));
    const p = ph.find(h => h.fy == fy);
    const e = eh.find(h => h.fy == fy);
    const fr = (mdiff(fy + '-04', mkOf(at)) + 1) / 12;
    parts.push({
      k: 'ppf',
      name: 'PPF',
      grp: 'Retirement',
      val: p ? p.open + (p.close - p.open) * fr : 0,
      ic: 'shield-check',
    });
    parts.push({
      k: 'epf',
      name: 'EPF',
      grp: 'Retirement',
      val: e ? e.open + (e.close - e.open) * fr : 0,
      ic: 'building-2',
    });
  }
  S.stocks
    .filter(s => !s.date || s.date <= d)
    .forEach(s =>
      parts.push({
        k: 'stock',
        id: s.id,
        name: s.name,
        grp: 'Investments',
        val: s.qty * s.price,
        ic: 'trending-up',
      })
    );
  S.otherAssets
    .filter(o => !o.date || o.date <= d)
    .forEach(o =>
      parts.push({
        k: 'oa',
        id: o.id,
        name: o.name,
        grp: 'Other assets',
        val: o.val,
        ic: 'box',
        inv: !!o.inv,
      })
    );
  S.cards.forEach(c =>
    lp.push({
      k: 'card',
      id: c.id,
      name: c.name,
      grp: 'Credit cards',
      val: Math.max(0, cardOut(c.id, at)),
      ic: 'credit-card',
    })
  );
  S.loans.forEach(l => {
    const begun = l.disb || addM(mkOf(l.first), -1) + l.first.slice(7);
    if (d >= begun)
      lp.push({
        k: 'loan',
        id: l.id,
        name: l.name,
        grp: 'Loans',
        val: loanInfo(l, d).out,
        ic: 'landmark',
      });
  });
  S.otherLiabs.forEach(o =>
    lp.push({ k: 'ol', id: o.id, name: o.name, grp: 'Other debts', val: o.val, ic: 'file-minus' })
  );
  const A = sum(parts, p => p.val);
  const L = sum(lp, p => p.val);
  return { parts, lp, A, L, net: A - L };
}
