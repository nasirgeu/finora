/**
 * Savings views
 *
 * Actual savings, investment savings, debt reduction and the capped "saved" figure.
 */

/* Two savings views. Actual savings = what you hold now (all assets, not family money or repaid loans). Overall progress = actual savings + family savings + loan principal repaid (a tracking number, never part of net worth). */
function svInfo() {
  const N = nw();
  const cash = sum(
    N.parts.filter(p => p.k == 'acct'),
    p => p.val
  );
  const inv = sum(
    N.parts.filter(p => p.grp == 'Investments' || p.grp == 'Retirement' || (p.k == 'oa' && p.inv)),
    p => p.val
  );
  const oth = sum(
    N.parts.filter(p => p.k == 'oa' && !p.inv),
    p => p.val
  );
  const fam = sum(
    (S.given || []).filter(g => g.kind != 'expense' && g.date <= TD),
    g => g.amt
  );
  const debt = debtSavedIn('0000-01-01', TD);
  const actual = N.A;
  return { cash, inv, oth, actual, fam, debt, progress: actual + fam + debt, net: N.net };
}

/* Saving = money you put aside: transfers into SIP/mutual funds, gold, FDs, PPF/EPF/NPS, stocks, plus Family 'saving' entries. Not income minus spending, never negative. */
function isSaveTx(t) {
  return t.type == 'transfer' && /^(mf:|gold:|fd:|ppf|epf|nps|stock|etf)/.test(t.to || '');
}

/* Money borrowed is not your saving: loan money received is a pool that the next investments use up first (oldest first); only the rest counts as saved from your own money. */
function ownSaves() {
  const ev = S.txns
    .filter(
      t =>
        t.type == 'transfer' &&
        (((t.acct || '').startsWith('loan:') && !(t.to || '').startsWith('loan:')) || isSaveTx(t))
    )
    .sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
  let pool = 0;
  const m = new Map();
  for (const t of ev) {
    if (isSaveTx(t)) {
      const b = Math.min(pool, t.amt);
      pool -= b;
      m.set(t, t.amt - b);
    } else pool += t.amt;
  }
  return m;
}

function invSavedIn(from, to) {
  const own = ownSaves();
  return (
    sum(
      S.txns.filter(t => t.date >= from && t.date <= to && own.has(t)),
      t => own.get(t)
    ) +
    sum(
      (S.given || []).filter(
        g => g.kind != 'expense' && !g.nodate && g.date >= from && g.date <= to
      ),
      g => g.amt
    )
  );
}

/* Debt reduction saving = principal part of loan repayments (interest, fees and GST are neither spending nor saving) */
function debtSavedIn(from, to) {
  let a = 0;
  for (const l of S.loans || [])
    for (const h of loanInfo(l, to).hist) if (h.date >= from && h.date <= to) a += h.prin;
  return Math.round(a);
}

/* Saved = income − spending (never below 0): money you kept in the bank counts, and so does money you put into FDs, funds, gold, loan principal or family. Those are only the places it went.
   You can't save more in a month than you earned and didn't spend. Money moved from older savings into an FD or fund is a change of form, not new saving, so it stays out of the month's "saved". */
function capSave(inv, debt, inc, exp) {
  const cap = Math.max(0, inc - exp);
  const i = Math.min(inv, cap);
  const d = Math.min(debt, cap - i);
  return { inv: i, debt: d, sav: cap, kept: cap - i - d };
}

function savedIn(from, to) {
  return invSavedIn(from, to) + debtSavedIn(from, to);
}
