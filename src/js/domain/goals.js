/**
 * Goals
 *
 * Goal progress and projected completion.
 */

function goalInfo(g) {
  let cur = 0;
  if (g.link == 'mf') cur = mfAll().val;
  else if (g.link && g.link.startsWith('acct:')) cur = acctBal(g.link.slice(5));
  cur += sum(g.contribs, c => c.amt);
  const left = Math.max(0, g.target - cur);
  const mo = Math.max(1, mdiff(CURM, mkOf(g.date)));
  const need = left / mo;
  const st = g.created || (g.contribs[0] ? g.contribs[0].d : addM(CURM, -12) + '-01');
  const span = Math.max(1, ddiff(st, g.date));
  const el = clamp(ddiff(st, TD) / span, 0.05, 1);
  const rate =
    g.monthly ||
    sum(
      g.contribs.filter(c => ddiff(c.d, TD) <= 183),
      c => c.amt
    ) / 6;
  const estM = left <= 0 ? 0 : rate > 0 ? Math.ceil(left / rate) : null;
  return {
    ...g,
    cur,
    left,
    mo,
    need,
    rate,
    estM,
    est: estM == null ? null : addM(CURM, estM),
    pct: g.target ? Math.min(100, (cur / g.target) * 100) : 0,
    onTrack: g.target ? cur / g.target / el : 0,
  };
}
