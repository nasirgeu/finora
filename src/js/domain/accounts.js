/**
 * Account and card balances
 *
 * Bank balance = opening balance + transactions. Card dues and statements from the billing
 * day.
 */

// Balances
function givenList() {
  return Array.isArray(S.given) ? S.given : [];
}

function acctBal(id, upto) {
  const a = byId(S.accounts, id);
  if (!a) return 0;
  let b = a.open || 0;
  for (const g of givenList()) {
    if (g.kind != 'expense' && g.acct == id && (!upto || g.date <= upto)) b -= g.amt;
  }
  for (const t of S.txns) {
    if (upto && t.date > upto) continue;
    if (t.acct == id) b += t.type == 'income' ? t.amt : -t.amt;
    if (t.to == id) b += t.amt;
  }
  return b;
}

function cardOut(id, upto) {
  const c = byId(S.cards, id);
  if (!c) return 0;
  let b = c.open || 0;
  for (const t of S.txns) {
    if (upto && t.date > upto) continue;
    if (t.acct == id) b += t.type == 'income' ? -t.amt : t.amt;
    if (t.to == id) b -= t.amt;
  }
  return b;
}

function cardInfo(c) {
  const bill = c.bill || 1;
  let se = addD(dayK(CURM, bill), -1);
  if (se >= TD) se = addD(dayK(addM(CURM, -1), bill), -1);
  const stmBal = Math.max(0, cardOut(c.id, se));
  const paidSince = sum(
    S.txns.filter(t => t.to == c.id && t.date > se),
    t => t.amt
  );
  const stm = Math.max(0, stmBal - paidSince);
  const nm = mkOf(addD(se, 1));
  let due = dayK(nm, c.due);
  if (due <= se) due = dayK(addM(nm, 1), c.due);
  const paid = stm <= 0;
  if (paid) {
    const se2 = addD(dayK(addM(nm, 1), bill), -1);
    due = dayK(mkOf(addD(se2, 1)), c.due);
    if (due <= se2) due = dayK(addM(mkOf(addD(se2, 1)), 1), c.due);
  }
  const out = cardOut(c.id);
  const yr = sum(
    S.txns.filter(t => t.acct == c.id && t.type == 'expense' && ddiff(t.date, TD) <= 365),
    t => t.amt
  );
  return {
    out,
    stm,
    stmBal,
    unb: Math.max(0, out - stm),
    due,
    paid,
    se,
    util: c.limit ? Math.max(0, (out / c.limit) * 100) : 0,
    avail: c.limit - out,
    min: stm > 0 ? Math.min(Math.round(stm), Math.max(200, Math.round(stm * 0.05))) : 0,
    rewards: Math.round(yr * c.rate),
    yr,
  };
}
