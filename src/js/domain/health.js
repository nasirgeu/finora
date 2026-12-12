/**
 * Financial health score
 *
 * Seven weighted, explained components.
 */

// Health score
function health(atK) {
  const c = agg();
  const k = atK || CURM;
  const ks = c.keys.filter(x => (x <= k && x < CURM) || (x == k && atK)).slice(-12);
  const last12 = c.keys.filter(x => x < k).slice(-12);
  const L = last12.map(x => c.by[x]);
  const inc = sum(L, b => b.inc);
  const exp = sum(L, b => b.exp);
  const sr = inc ? ((inc - exp) / inc) * 100 : 0;
  const avgExp = exp / (L.length || 1);
  const liquid =
    sum(S.accounts, a => acctBal(a.id, atK ? dayK(k, 31) : undefined)) + (atK ? 0 : fdAll().val);
  const ef = avgExp ? liquid / avgExp : 0;
  const emi = sum(S.loans, l => {
    const li = loanInfo(l, atK ? dayK(k, 28) : TD);
    return li.out > 0 ? l.emi : 0;
  });
  const netInc = inc / (L.length || 1);
  const dti = netInc ? (emi / netInc) * 100 : 0;
  const pp = period();
  const bi = S.budgets.map(b => budInfo(b));
  const within = bi.filter(b => b.pct <= 100).length;
  const savs = L.map(b => b.sav).sort((a, b) => a - b);
  const med = savs[Math.floor(savs.length / 2)] || 0;
  const mad =
    [...savs.map(s => Math.abs(s - med))].sort((a, b) => a - b)[Math.floor(savs.length / 2)] || 0;
  const cv = med > 0 ? mad / med : 2;
  const N = nw();
  const inv = N.parts.filter(p => p.grp != 'Bank accounts' && p.grp != 'Cash' && p.val > 0);
  const tot = sum(inv, p => p.val) || 1;
  const mx = inv.length ? Math.max(...inv.map(p => p.val)) / tot : 1;
  const gl = S.goals.map(goalInfo);
  const gp = gl.length ? sum(gl, g => Math.min(1, g.onTrack)) / gl.length : 0;
  const comp = [
    {
      k: 'Savings rate',
      w: 20,
      s: clamp((sr / 30) * 100, 0, 100),
      v: P(sr, 0),
      why: 'Last 12 months: (income − expenses) ÷ income. 30% or more scores full marks.',
    },
    {
      k: 'Emergency fund',
      w: 20,
      s: clamp((ef / 6) * 100, 0, 100),
      v: ef.toFixed(1) + ' months',
      why: 'Bank balances plus FDs ÷ average monthly expenses. Six months scores full marks.',
    },
    {
      k: 'Debt-to-income',
      w: 15,
      s: clamp(100 - ((dti - 10) / 40) * 100, 0, 100),
      v: P(dti, 0) + ' of income',
      why: 'Monthly EMIs ÷ average monthly income. Under 10% scores full marks, 50% or more scores zero.',
    },
    {
      k: 'Budget adherence',
      w: 15,
      s: bi.length ? (within / bi.length) * 100 : 100,
      v: within + ' of ' + bi.length + ' within limit',
      why: 'Share of category budgets that are not over their limit this period.',
    },
    {
      k: 'Cash flow stability',
      w: 10,
      s: clamp(100 - cv * 100, 0, 100),
      v: 'Typical swing ' + Math.round(cv * 100) + '%',
      why: 'How much monthly savings swing around their typical (median) value. One-off months like a bonus count less. Steadier savings score higher.',
    },
    {
      k: 'Diversification',
      w: 10,
      s: clamp((inv.length / 5) * 60 + ((1 - mx) * 40) / 0.7, 0, 100),
      v: inv.length + ' asset classes, largest ' + Math.round(mx * 100) + '%',
      why: 'More asset classes and no single one above ~30% score higher.',
    },
    {
      k: 'Goal progress',
      w: 10,
      s: gp * 100,
      v: Math.round(gp * 100) + '% on track',
      why: 'Current amount compared with where each goal should be by today, on a straight line from its start.',
    },
  ];
  const score = Math.round(sum(comp, x => x.s * x.w) / 100);
  return { score, comp, sr, ef, dti, avgExp };
}
