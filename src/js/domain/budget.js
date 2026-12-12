/**
 * Budget period and safe to spend
 *
 * Budget period boundaries, last salary, safe-to-spend and budget thresholds (75/90/100%).
 */

// Budget period & safe to spend
function period() {
  const b = S.set.budDay || 1;
  let s = dayK(CURM, b);
  if (TD < s) s = dayK(addM(CURM, -1), b);
  const e = addD(dayK(addM(mkOf(s), 1), b), -1);
  return { s, e, days: ddiff(s, e) + 1, left: ddiff(TD, e) + 1 };
}

function isSalTx(t) {
  return t.type == 'income' && (t.cat == 'Salary' || !!t.sal || /\bsalary\b/i.test(t.mer || ''));
}

function lastSal() {
  const s = S.sal[S.sal.length - 1];
  if (s) return salNet(s);
  const t = S.txns.find(isSalTx);
  return t ? t.amt : 0;
}

function safe() {
  const p = period();
  const tx = periodTx(p.s, p.e);
  const inc =
    sum(
      tx.filter(t => t.type == 'income' && t.cat == 'Salary'),
      t => t.amt
    ) || lastSal();
  const spent = sum(
    tx.filter(t => t.type == 'expense'),
    t => t.amt
  );
  const today = sum(
    tx.filter(t => t.type == 'expense' && t.date == TD),
    t => t.amt
  );
  const up = upcoming(TD, p.e).filter(
    e => !e.paid && !e.inflow && e.d >= TD && ['Bill', 'EMI', 'Insurance'].includes(e.kind)
  );
  const sip = upcoming(TD, p.e).filter(e => e.kind == 'SIP' && !e.paid);
  const commit = sum(up, e => e.amt);
  const sips = sum(sip, e => e.amt);
  const saveT = Math.round((inc * (S.set.saveRate || 0)) / 100);
  const sipsDone = sum(
    tx.filter(t => t.cat == 'Investment' && t.to && t.to.startsWith('mf:')),
    t => t.amt
  );
  const remaining = inc - spent - commit - sips - Math.max(0, saveT - sipsDone - sips);
  const daily = Math.max(0, remaining) / p.left;
  const budLeft = sum(S.budgets, b => Math.max(0, budInfo(b).left));
  return {
    p,
    inc,
    spent,
    today,
    commit,
    sips,
    saveT,
    remaining,
    daily,
    safeToday: Math.max(0, daily - today),
    up,
    budLeft,
  };
}

function budInfo(b, pp) {
  const p = pp || period();
  const spent = sum(
    periodTx(p.s, p.e, t => t.type == 'expense' && mainOf(t.cat) == b.cat),
    t => t.amt
  );
  let carry = 0;
  if (b.cf) {
    const ps = dayK(addM(mkOf(p.s), -1), S.set.budDay || 1);
    const pe = addD(p.s, -1);
    carry = Math.max(
      0,
      b.limit -
        sum(
          periodTx(ps, pe, t => t.type == 'expense' && t.cat == b.cat),
          t => t.amt
        )
    );
  }
  const lim = b.limit + carry;
  const pct = lim ? (spent / lim) * 100 : 0;
  return {
    spent,
    carry,
    lim,
    left: lim - spent,
    pct,
    lvl: pct > 100 ? 3 : pct >= 90 ? 2 : pct >= 75 ? 1 : 0,
  };
}
