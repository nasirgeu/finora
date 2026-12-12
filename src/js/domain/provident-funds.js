/**
 * PPF and EPF
 *
 * Balances grown at the entered rate, with an optional manual override.
 */

function ppfCalc() {
  const p = S.ppf;
  const fy0 = fyOf(mkOf(p.asOf));
  const fyN = fyOf(CURM);
  let bal = p.bal0;
  const hist = [];
  const contribIn = fy =>
    sum(
      S.txns.filter(t => t.to == 'ppf' && fyOf(mkOf(t.date)) == fy),
      t => t.amt
    );
  for (let fy = fy0; fy <= fyN; fy++) {
    const c = contribIn(fy);
    const it = (bal * p.rate) / 100;
    if (fy < fyN) {
      hist.push({ fy, open: bal, contrib: c, int: it, close: bal + c + it });
      bal += c + it;
    } else {
      const mo = mdiff(fy + '-04', CURM) + 1;
      hist.push({ fy, open: bal, contrib: c, int: (it * mo) / 12, close: bal + c, accr: true });
      bal += c;
      return { bal, accr: (it * mo) / 12, hist, fyc: c };
    }
  }
  return { bal, accr: 0, hist, fyc: 0 };
}

function ppfBal() {
  const p = S.ppf;
  if (p.manual)
    return (
      p.manual.bal +
      sum(
        S.txns.filter(t => t.to == 'ppf' && t.date > p.manual.d),
        t => t.amt
      )
    );
  return ppfCalc().bal;
}

function epfCalc() {
  const e = S.epf;
  let bal = e.bal0;
  const hist = [];
  const fy0 = fyOf(mkOf(e.asOf));
  const fyN = fyOf(CURM);
  for (let fy = fy0; fy <= fyN; fy++) {
    const recs = S.sal.filter(s => fyOf(s.m) == fy);
    let emp = 0;
    let er = 0;
    let w = 0;
    recs.forEach(s => {
      const a = s.pf;
      const b = Math.round(s.basic * 0.0367);
      emp += a;
      er += b;
      w += ((a + b) * (mdiff(s.m, fy + 1 + '-03') + 0)) / 12;
    });
    const it = ((bal * 1 + w) * e.rate) / 100;
    if (fy < fyN) {
      hist.push({ fy, open: bal, emp, er, int: it, close: bal + emp + er + it });
      bal += emp + er + it;
    } else {
      hist.push({ fy, open: bal, emp, er, int: 0, close: bal + emp + er, accr: true });
      bal += emp + er;
    }
  }
  const last = S.sal[S.sal.length - 1] || { pf: 0, basic: 0 };
  return {
    bal,
    hist,
    monthly: {
      emp: last.pf,
      er: Math.round(last.basic * 0.0367),
      eps: Math.min(1250, Math.round(last.basic * 0.0833)),
    },
  };
}

function epfBal() {
  const e = S.epf;
  if (e.manual) {
    const after = S.sal.filter(s => s.m > mkOf(e.manual.d));
    return e.manual.bal + sum(after, s => s.pf + Math.round(s.basic * 0.0367));
  }
  return epfCalc().bal;
}
