/**
 * AI snapshot
 *
 * The facts about the owner’s money that Finora AI answers from.
 */

function snapshot() {
  const c = agg();
  const ks = c.keys.slice(-24);
  const N = nw();
  const top = o =>
    Object.entries(o)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([k, v]) => k + ' ' + Math.round(v));
  return {
    today: TD,
    currency: 'INR',
    months: ks.map(k => ({
      m: k,
      income: c.by[k].inc,
      expenses: c.by[k].exp,
      top: top(c.by[k].cats),
    })),
    lifetime: {
      since: S.start,
      income: sum(c.keys, k => c.by[k].inc),
      expenses: sum(c.keys, k => c.by[k].exp),
    },
    netWorth: {
      net: Math.round(N.net),
      assets: N.parts.map(p => p.name + ' ' + Math.round(p.val)),
      liabilities: N.lp.map(p => p.name + ' ' + Math.round(p.val)),
    },
    accounts: S.accounts.map(a => a.name + ' ' + Math.round(acctBal(a.id))),
    loans: S.loans.map(l => {
      const i = loanInfo(l);
      return (
        l.name +
        ' outstanding ' +
        Math.round(i.out) +
        ' EMI ' +
        l.emi +
        ' rate ' +
        l.rate +
        '% months left ' +
        i.left
      );
    }),
    sips: S.sips.map(s => byId(FUNDDEF, s.fund).name + ' ' + s.amt + ' on day ' + s.day),
    goals: S.goals.map(g => {
      const x = goalInfo(g);
      return (
        g.name +
        ' target ' +
        g.target +
        ' by ' +
        g.date +
        ' current ' +
        Math.round(x.cur) +
        ' need/month ' +
        Math.round(x.need)
      );
    }),
    subscriptions: Object.entries(
      S.txns
        .filter(t => t.cat == 'Subscriptions' && ddiff(t.date, TD) <= 365)
        .reduce((o, t) => ((o[t.mer] = (o[t.mer] || 0) + t.amt), o), {})
    ).map(([k, v]) => k + ' ' + v + '/yr'),
    budgets: S.budgets.map(b => {
      const i = budInfo(b);
      return b.cat + ' limit ' + i.lim + ' spent ' + i.spent;
    }),
    safeToSpend: Math.round(safe().safeToday),
    healthScore: health().score,
    note: 'All data is demo data. Mutual fund NAVs and gold rate are simulated.',
  };
}

function amtIn(q) {
  const m = q.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(lakh|lac|l\b|k|thousand|cr|crore)?/i);
  if (!m) return 0;
  let v = +m[1];
  const u = (m[2] || '').toLowerCase();
  if (/^l/.test(u)) v *= 1e5;
  else if (/^k|thou/.test(u)) v *= 1e3;
  else if (/^cr/.test(u)) v *= 1e7;
  return v;
}
