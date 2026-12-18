/**
 * Transactions
 *
 * Sorting, merchant normalisation and the fingerprint used for idempotent imports.
 */

function sortTransactions(S) {
    if (Array.isArray(S.txns))
        S.txns.sort((a, b) =>
            (b.date + (b.time || '00:00')).localeCompare(a.date + (a.time || '00:00')),
        );
    return S;
}

function normaliseMerchant(s) {
    return String(s || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 16);
}

function fingerprintOf(transaction) {
    return transaction.ref
        ? 'ref:' + transaction.ref
        : 'fp:' +
              hashString(
                  [
                      transaction.acct,
                      transaction.date,
                      transaction.amt,
                      transaction.type,
                      normaliseMerchant(transaction.mer),
                  ].join('|'),
              );
}
