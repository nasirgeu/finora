/**
 * Net worth
 *
 * Assets minus liabilities, now or at any past date.
 *
 * nw(at) returns { parts, lp, A, L, net }: the asset lines (parts), the liability lines (lp),
 * their totals and the difference. Each line is { k, name, grp, val, ic, id? }. To add an asset
 * class, write a function returning its lines and call it from nw().
 */

function nw(at) {
  const d = at || TD;
  const parts = [
    ...accountParts(at),
    mutualFundPart(at),
    goldPart(at, d),
    fixedDepositPart(d),
    ...retirementParts(at),
    ...stockParts(d),
    ...otherAssetParts(d),
  ];
  const lp = [...cardLiabilities(at), ...loanLiabilities(d), ...otherDebtLiabilities()];
  const A = sum(parts, p => p.val);
  const L = sum(lp, p => p.val);
  return { parts, lp, A, L, net: A - L };
}

// ---- Assets ----

function accountParts(at) {
  return S.accounts.map(a => ({
    k: 'acct',
    id: a.id,
    name: a.name,
    grp: a.kind == 'Cash' ? 'Cash' : 'Bank accounts',
    val: acctBal(a.id, at),
    ic: a.kind == 'Cash' ? 'wallet' : 'landmark',
  }));
}

function mutualFundPart(at) {
  let mf = 0;
  FUNDDEF.forEach(f => (mf += fundHold(f.id, at).val));
  return { k: 'mf', name: 'Mutual funds', grp: 'Investments', val: mf, ic: 'chart-line' };
}

// Gold is valued at the owner's rate. For a past date the rate is eased in over the last 70
// months (the app keeps no rate history), so the chart does not jump.
function goldPart(at, d) {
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

function fixedDepositPart(d) {
  return {
    k: 'fd',
    name: 'Fixed deposits',
    grp: 'Investments',
    val: sum(S.fds, f => (f.start <= d && fdMat(f) >= d ? fdVal(f, d) : 0)),
    ic: 'piggy-bank',
  };
}

// PPF and EPF: the balance today, or the financial-year balance interpolated to the month.
function retirementParts(at) {
  if (!at) {
    return [
      { k: 'ppf', name: 'PPF', grp: 'Retirement', val: ppfBal(), ic: 'shield-check' },
      { k: 'epf', name: 'EPF', grp: 'Retirement', val: epfBal(), ic: 'building-2' },
    ];
  }
  const fy = fyOf(mkOf(at));
  const p = ppfCalc().hist.find(h => h.fy == fy);
  const e = epfCalc().hist.find(h => h.fy == fy);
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

function stockParts(d) {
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

function otherAssetParts(d) {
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

// ---- Liabilities ----

function cardLiabilities(at) {
  return S.cards.map(c => ({
    k: 'card',
    id: c.id,
    name: c.name,
    grp: 'Credit cards',
    val: Math.max(0, cardOut(c.id, at)),
    ic: 'credit-card',
  }));
}

// A loan counts from its disbursal date (or the month before the first EMI).
function loanLiabilities(d) {
  const lines = [];
  S.loans.forEach(l => {
    const begun = l.disb || addM(mkOf(l.first), -1) + l.first.slice(7);
    if (d >= begun)
      lines.push({
        k: 'loan',
        id: l.id,
        name: l.name,
        grp: 'Loans',
        val: loanInfo(l, d).out,
        ic: 'landmark',
      });
  });
  return lines;
}

function otherDebtLiabilities() {
  return S.otherLiabs.map(o => ({
    k: 'ol',
    id: o.id,
    name: o.name,
    grp: 'Other debts',
    val: o.val,
    ic: 'file-minus',
  }));
}
