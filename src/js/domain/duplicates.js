/**
 * Duplicate detection
 *
 * One detector for manual entries and imports: exact, likely and possible duplicates.
 */

/* ---- One duplicate detector for manual entries AND imports (same ledger, same rules) ----
   exact  = same reference/UTR; likely = same account, date, amount and similar caption;
   possible = same amount/type within 2 days and (same account or similar caption). Never auto-deletes. */
const DUPLICATE_STOP_WORDS =
    /^(upi|paid|to|from|the|and|for|payment|transfer|neft|imps|ref|txn|via|bank|ltd|pvt)$/;

function duplicateTokens(s) {
    return new Set(
        String(s || '')
            .toLowerCase()
            .replace(/[^a-z0-9 ]/g, ' ')
            .split(/\s+/)
            .filter((w) => w.length > 2 && !DUPLICATE_STOP_WORDS.test(w) && !/^\d{6,}$/.test(w)),
    );
}

function captionSimilarity(a, b) {
    const x = duplicateTokens(a);
    const y = duplicateTokens(b);
    if (!x.size || !y.size)
        return normaliseMerchant(a) && normaliseMerchant(a) == normaliseMerchant(b) ? 1 : 0;
    let c = 0;
    x.forEach((w) => {
        if (y.has(w)) c++;
    });
    return c / Math.min(x.size, y.size);
}

function findDup(c, ignoreId) {
    let best = null;
    const rk = { exact: 3, likely: 2, possible: 1 };
    for (const transaction of appState.txns) {
        if (ignoreId && transaction.id === ignoreId) continue;
        if (c.ref && transaction.ref && String(c.ref) === String(transaction.ref))
            return { lvl: 'exact', tx: transaction };
        if (transaction.amt !== c.amt || transaction.type !== c.type) continue;
        const dd = Math.abs(daysBetween(transaction.date, c.date));
        if (dd > 2) continue;
        const sameAcct = transaction.acct == c.acct && (transaction.to || '') == (c.to || '');
        const sim = captionSimilarity(transaction.mer, c.mer);
        let lvl = null;
        if (dd == 0 && sameAcct && sim >= 0.5) lvl = 'likely';
        else if (sameAcct || sim >= 0.5) lvl = 'possible';
        if (lvl && (!best || rk[lvl] > rk[best.lvl])) best = { lvl, tx: transaction };
    }
    return best;
}
