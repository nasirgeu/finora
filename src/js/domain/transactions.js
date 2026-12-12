/**
 * Transactions
 *
 * Sorting, merchant normalisation and the fingerprint used for idempotent imports.
 */

function sortTx(S) {
  if (Array.isArray(S.txns))
    S.txns.sort((a, b) =>
      (b.date + (b.time || '00:00')).localeCompare(a.date + (a.time || '00:00'))
    );
  return S;
}

function normMer(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 16);
}

function fpOf(t) {
  return t.ref
    ? 'ref:' + t.ref
    : 'fp:' + hash([t.acct, t.date, t.amt, t.type, normMer(t.mer)].join('|'));
}
