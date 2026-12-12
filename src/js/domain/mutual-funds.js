/**
 * Mutual funds
 *
 * NAV history, unit holdings, XIRR and portfolio totals. NAVs are whatever the owner types
 * in.
 */

function fundUsed(id) {
  return (S.sips || []).some(s => s.fund == id) || S.txns.some(t => t.to == 'mf:' + id);
}

function fundsVis(sel) {
  return FUNDDEF.filter(f => f.custom || isDemo() || fundUsed(f.id) || f.id == sel);
}

// NAV / mutual funds
let NAVP = {};

function syncFunds() {
  for (let i = FUNDDEF.length - 1; i >= 0; i--) if (FUNDDEF[i].custom) FUNDDEF.splice(i, 1);
  (S.cfunds || []).forEach(c =>
    FUNDDEF.push({
      id: c.id,
      name: c.name,
      plan: c.plan || 'Direct · Growth',
      cat: c.cat || 'Other',
      amc: c.amc || '',
      col: c.col || '#635BFF',
      custom: true,
      n0: 1,
      mu: 0,
      sd: 0,
    })
  );
}

function buildNav() {
  syncFunds();
  NAVP = {};
  const R = rng(S.navSeed || 1357);
  const n = mdiff(S.start, CURM) + 1;
  for (const f of FUNDDEF) {
    if (f.custom) continue;
    let v = f.n0;
    const a = [];
    for (let i = 0; i < n; i++) {
      a.push(v);
      const z = (R() + R() + R() - 1.5) * 2;
      v = v * Math.exp(f.mu / 12 - (f.sd * f.sd) / 2 + f.sd * z);
    }
    NAVP[f.id] = a;
    if (!S.mf.nav[f.id]) S.mf.nav[f.id] = +a[n - 1].toFixed(4);
  }
}

function navAt(fid, date) {
  const a = NAVP[fid];
  if (!a) return S.mf.nav[fid] || 0;
  const i = clamp(mdiff(S.start, mkOf(date)), 0, a.length - 1);
  return mkOf(date) >= CURM ? S.mf.nav[fid] : a[i];
}

function xirr(cf) {
  if (cf.length < 2) return 0;
  let r = 0.1;
  for (let k = 0; k < 80; k++) {
    let f = 0;
    let df = 0;
    for (const [d, a] of cf) {
      const t = ddiff(cf[0][0], d) / 365;
      f += a / (1 + r) ** t;
      df += (-t * a) / (1 + r) ** (t + 1);
    }
    if (!df) break;
    const nr = r - f / df;
    if (!isFinite(nr)) break;
    if (Math.abs(nr - r) < 1e-8) {
      r = nr;
      break;
    }
    r = Math.max(-0.95, nr);
  }
  return r * 100;
}

function fundHold(fid, upto) {
  const lots = S.txns
    .filter(t => t.to == 'mf:' + fid && (!upto || t.date <= upto))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(t => ({ date: t.date, amt: t.amt, t }));
  lots.forEach(l => {
    l.nav = navAt(fid, l.date);
    l.units = l.nav ? l.amt / l.nav : 0;
  });
  const cf = (S.cfunds || []).find(x => x.id == fid);
  if (cf && (!upto || cf.since <= upto))
    lots.unshift({
      date: cf.since,
      amt: cf.inv,
      units: cf.units,
      nav: cf.units ? cf.inv / cf.units : 0,
    });
  const units = sum(lots, l => l.units);
  const inv = sum(lots, l => l.amt);
  const nav = upto ? navAt(fid, upto) : S.mf.nav[fid];
  const val = units * nav;
  const x = upto ? 0 : xirr([...lots.map(l => [l.date, -l.amt]), [TD, val]]);
  return {
    units,
    inv,
    val,
    gain: val - inv,
    ret: inv ? ((val - inv) / inv) * 100 : 0,
    xirr: x,
    lots,
    nav,
    avg: units ? inv / units : 0,
  };
}

function mfAll() {
  const fs = FUNDDEF.map(f => ({ ...f, ...fundHold(f.id) })).filter(f => f.units > 0);
  const inv = sum(fs, f => f.inv);
  const val = sum(fs, f => f.val);
  const lots = fs.flatMap(f => f.lots.map(l => [l.date, -l.amt]));
  lots.sort((a, b) => a[0].localeCompare(b[0]));
  return {
    fs,
    inv,
    val,
    gain: val - inv,
    ret: inv ? ((val - inv) / inv) * 100 : 0,
    xirr: xirr([...lots, [TD, val]]),
  };
}
