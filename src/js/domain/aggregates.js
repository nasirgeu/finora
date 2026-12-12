/**
 * Monthly aggregates
 *
 * Cached per-month income/expense totals, net-worth history, period filters.
 */

// Aggregates (cached)
function agg() {
  if (CACHE) return CACHE;
  const by = {};
  const keys = [];
  for (let k = S.start; k <= CURM; k = addM(k, 1)) {
    keys.push(k);
    by[k] = { k, inc: 0, exp: 0, cats: {}, meth: {}, n: 0, max: null, days: {} };
  }
  for (const t of S.txns) {
    const k = mkOf(t.date);
    const b = by[k];
    if (!b) continue;
    b.n++;
    if (t.type == 'income') b.inc += t.amt;
    else if (t.type == 'expense') {
      b.exp += t.amt;
      {
        const mc = mainOfTx(t);
        b.cats[mc] = (b.cats[mc] || 0) + t.amt;
      }
      b.meth[t.method] = (b.meth[t.method] || 0) + t.amt;
      const dd = +t.date.slice(8);
      b.days[dd] = (b.days[dd] || 0) + t.amt;
      if (!b.max || t.amt > b.max.amt) b.max = t;
    }
  }
  keys.forEach(k => {
    const b = by[k];
    const cs = capSave(
      invSavedIn(k + '-01', k + '-31'),
      debtSavedIn(k + '-01', k + '-31'),
      b.inc,
      b.exp
    );
    b.inv = cs.inv;
    b.debt = cs.debt;
    b.sav = cs.sav;
    b.kept = cs.kept;
    b.rate = b.inc ? (b.sav / b.inc) * 100 : 0;
  });
  CACHE = { by, keys };
  return CACHE;
}

function nwHist() {
  const c = agg();
  if (c.nwh) return c.nwh;
  c.nwh = c.keys.map(k => {
    const n = k == CURM ? nw() : nw(dayK(k, 31));
    return {
      k,
      v: n.net,
      A: n.A,
      L: n.L,
      inv: sum(
        n.parts.filter(
          p => p.grp == 'Investments' || p.grp == 'Retirement' || (p.k == 'oa' && p.inv)
        ),
        p => p.val
      ),
    };
  });
  return c.nwh;
}

function periodTx(from, to, f) {
  return S.txns.filter(t => t.date >= from && t.date <= to && (!f || f(t)));
}

function sumUp(tx) {
  const inc = sum(
    tx.filter(t => t.type == 'income'),
    t => t.amt
  );
  const exp = sum(
    tx.filter(t => t.type == 'expense'),
    t => t.amt
  );
  const ds = tx.map(t => t.date).sort();
  const cs = capSave(
    ds.length ? invSavedIn(ds[0], ds[ds.length - 1]) : 0,
    ds.length ? debtSavedIn(ds[0], ds[ds.length - 1]) : 0,
    inc,
    exp
  );
  return {
    inc,
    exp,
    inv: cs.inv,
    debt: cs.debt,
    kept: cs.kept,
    sav: cs.sav,
    rate: inc ? (cs.sav / inc) * 100 : 0,
  };
}
