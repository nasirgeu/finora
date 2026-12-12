/**
 * Duplicate detection
 *
 * One detector for manual entries and imports: exact, likely and possible duplicates.
 */

/* ---- One duplicate detector for manual entries AND imports (same ledger, same rules) ----
   exact  = same reference/UTR; likely = same account, date, amount and similar caption;
   possible = same amount/type within 2 days and (same account or similar caption). Never auto-deletes. */
const DUPSTOP =
  /^(upi|paid|to|from|the|and|for|payment|transfer|neft|imps|ref|txn|via|bank|ltd|pvt)$/;

function dupTok(s) {
  return new Set(
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2 && !DUPSTOP.test(w) && !/^\d{6,}$/.test(w))
  );
}

function capSim(a, b) {
  const x = dupTok(a);
  const y = dupTok(b);
  if (!x.size || !y.size) return normMer(a) && normMer(a) == normMer(b) ? 1 : 0;
  let c = 0;
  x.forEach(w => {
    if (y.has(w)) c++;
  });
  return c / Math.min(x.size, y.size);
}

function findDup(c, ignoreId) {
  let best = null;
  const rk = { exact: 3, likely: 2, possible: 1 };
  for (const t of S.txns) {
    if (ignoreId && t.id === ignoreId) continue;
    if (c.ref && t.ref && String(c.ref) === String(t.ref)) return { lvl: 'exact', tx: t };
    if (t.amt !== c.amt || t.type !== c.type) continue;
    const dd = Math.abs(ddiff(t.date, c.date));
    if (dd > 2) continue;
    const sameAcct = t.acct == c.acct && (t.to || '') == (c.to || '');
    const sim = capSim(t.mer, c.mer);
    let lvl = null;
    if (dd == 0 && sameAcct && sim >= 0.5) lvl = 'likely';
    else if (sameAcct || sim >= 0.5) lvl = 'possible';
    if (lvl && (!best || rk[lvl] > rk[best.lvl])) best = { lvl, tx: t };
  }
  return best;
}

function existsFp(fp) {
  return S.txns.some(t => t.fp == fp);
}
