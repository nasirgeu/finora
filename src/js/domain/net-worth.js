/**
 * Net worth
 *
 * Assets minus liabilities, now or at any past date.
 */

// Net worth
function nw(at) {
  const d = at || TD;
  const parts = [
    ...nwAccountParts(at),
    nwFundsPart(at),
    nwGoldPart(at, d),
    nwFdPart(d),
    ...nwRetirementParts(at),
    ...nwStockParts(d),
    ...nwOtherAssetParts(d),
  ];
  const lp = [...nwCardParts(at), ...nwLoanParts(d), ...nwOtherLiabilityParts()];
  const assets = sum(parts, p => p.val);
  const liabilities = sum(lp, p => p.val);
  return { parts, lp, A: assets, L: liabilities, net: assets - liabilities };
}

/** One asset line per bank account or cash wallet, at its balance on the date (or now). */
function nwAccountParts(at) {
  return S.accounts.map(a => ({
    k: 'acct',
    id: a.id,
    name: a.name,
    grp: a.kind == 'Cash' ? 'Cash' : 'Bank accounts',
    val: acctBal(a.id, at),
    ic: a.kind == 'Cash' ? 'wallet' : 'landmark',
  }));
}

/** The single "Mutual funds" asset line: every fund's holding value added up. */
function nwFundsPart(at) {
  let mf = 0;
  FUNDDEF.forEach(f => (mf += fundHold(f.id, at).val));
  return { k: 'mf', name: 'Mutual funds', grp: 'Investments', val: mf, ic: 'chart-line' };
}

/** Gold bought on or before the date. Past dates use an estimated rate that eases toward today's. */
function nwGoldPart(at, d) {
  const rate = at
    ? S.goldRate.k24 * (0.5 + 0.5 * clamp(1 - mdiff(mkOf(at), CURM) / 70, 0, 1))
    : S.goldRate.k24;
  return {
    k: 'gold',
    name: 'Gold',
    grp: 'Investments',
    val: sum(
      S.gold.filter(g => g.date <= d),
      g => (g.g * rate * g.karat) / 24
    ),
    ic: 'gem',
  };
}

/** Fixed deposits that had started and not yet matured on the date, at their value then. */
function nwFdPart(d) {
  return {
    k: 'fd',
    name: 'Fixed deposits',
    grp: 'Investments',
    val: sum(S.fds, f => (f.start <= d && fdMat(f) >= d ? fdVal(f, d) : 0)),
    ic: 'piggy-bank',
  };
}

/** PPF and EPF lines: today's balances, or the financial-year history interpolated to a past date. */
function nwRetirementParts(at) {
  if (!at) {
    return [
      { k: 'ppf', name: 'PPF', grp: 'Retirement', val: ppfBal(), ic: 'shield-check' },
      { k: 'epf', name: 'EPF', grp: 'Retirement', val: epfBal(), ic: 'building-2' },
    ];
  }
  const ph = ppfCalc().hist;
  const eh = epfCalc().hist;
  const fy = fyOf(mkOf(at));
  const p = ph.find(h => h.fy == fy);
  const e = eh.find(h => h.fy == fy);
  const fr = (mdiff(fy + '-04', mkOf(at)) + 1) / 12;
  return [
    {
      k: 'ppf',
      name: 'PPF',
      grp: 'Retirement',
      val: p ? p.open + (p.close - p.open) * fr : 0,
      ic: 'shield-check',
    },
    {
      k: 'epf',
      name: 'EPF',
      grp: 'Retirement',
      val: e ? e.open + (e.close - e.open) * fr : 0,
      ic: 'building-2',
    },
  ];
}

/** One asset line per stock or ETF held on the date, at the last price the owner entered. */
function nwStockParts(d) {
  return S.stocks
    .filter(s => !s.date || s.date <= d)
    .map(s => ({
      k: 'stock',
      id: s.id,
      name: s.name,
      grp: 'Investments',
      val: s.qty * s.price,
      ic: 'trending-up',
    }));
}

/** One asset line per manual item (NPS, property ...) that existed on the date. */
function nwOtherAssetParts(d) {
  return S.otherAssets
    .filter(o => !o.date || o.date <= d)
    .map(o => ({
      k: 'oa',
      id: o.id,
      name: o.name,
      grp: 'Other assets',
      val: o.val,
      ic: 'box',
      inv: !!o.inv,
    }));
}

/** One liability line per credit card: what is owed on it (never below zero). */
function nwCardParts(at) {
  return S.cards.map(c => ({
    k: 'card',
    id: c.id,
    name: c.name,
    grp: 'Credit cards',
    val: Math.max(0, cardOut(c.id, at)),
    ic: 'credit-card',
  }));
}

/** One liability line per loan that had been disbursed by the date, at its outstanding balance. */
function nwLoanParts(d) {
  const parts = [];
  S.loans.forEach(l => {
    const begun = l.disb || addM(mkOf(l.first), -1) + l.first.slice(7);
    if (d >= begun)
      parts.push({
        k: 'loan',
        id: l.id,
        name: l.name,
        grp: 'Loans',
        val: loanInfo(l, d).out,
        ic: 'landmark',
      });
  });
  return parts;
}

/** One liability line per manual debt the owner entered. */
function nwOtherLiabilityParts() {
  return S.otherLiabs.map(o => ({
    k: 'ol',
    id: o.id,
    name: o.name,
    grp: 'Other debts',
    val: o.val,
    ic: 'file-minus',
  }));
}
