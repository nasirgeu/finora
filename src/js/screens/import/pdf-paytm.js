/**
 * PDF statements: Paytm
 *
 * Reads Paytm wallet statements into transaction rows.
 */

/** The amount in a Paytm passbook entry: a sign, then Rs. or ₹, then the number. */
const PAYTM_AMT = /([+\-−–])\s*(?:Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/;

/** A UPI / bank reference number in a Paytm entry. */
const PAYTM_REF =
    /(?:UPI\s*Ref(?:erence)?\s*(?:No\.?|ID)?|UTR|Ref\.?\s*No\.?|Order\s*ID)\s*[:\-]?\s*([A-Za-z0-9]{8,})/i;

/** The description of a Paytm entry: its lines without amounts, times, bank names and reference labels. */
function paytmDescription(entryLines) {
    return (
        entryLines
            .map((x) =>
                x
                    .replace(PAYTM_AMT, '')
                    .replace(/\b[A-Za-z]+ Bank\s*-\s*\d{3,4}/i, '')
                    .replace(/Paytm (Wallet|Balance|Postpaid)/i, '')
                    .trim(),
            )
            .filter(
                (x) =>
                    x &&
                    !/^\d{1,2}:\d{2}(\s?[AP]M)?$/i.test(x) &&
                    !/(UPI\s*Ref|UTR|Order\s*ID|Tag:)/i.test(x) &&
                    !/^(Debit|Credit)$/i.test(x),
            )
            .join(' ')
            .replace(/^\d{1,2}\s+[A-Za-z]{3}[a-z]*(\s+\d{4})?\s*/, '')
            .replace(/\s+\d{1,2}:\d{2}(\s?[AP]M)?\s*/i, ' ')
            .trim() || 'Paytm transaction'
    );
}

/** Turns the lines collected for one Paytm entry into a statement row, or null when it has no amount. */
function paytmEntryRow(entry) {
    const t = entry.l.join(' ');
    const am = t.match(PAYTM_AMT);
    if (!am) return null;
    const v = parseFloat(am[2].replace(/,/g, ''));
    const cr = am[1] === '+';
    const ref = (t.match(PAYTM_REF) || [])[1] || '';
    return [entry.d, paytmDescription(entry.l), cr ? '' : v, cr ? v : '', '', ref];
}

/** Paytm passbook: an entry starts at a dated line and runs until the next dated line. */
function paytmRows(lines, yr) {
    const rows = [];
    let cur = null;
    const flush = () => {
        if (!cur) return;
        const row = paytmEntryRow(cur);
        if (row) rows.push(row);
        cur = null;
    };
    for (const L of lines) {
        const startsDate =
            /^\d{1,2}\s+[A-Za-z]{3}/.test(L.text) ||
            /^\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}/.test(L.text);
        const d = startsDate ? parsePdfDate(L.text, yr) : '';
        if (d) {
            flush();
            cur = { d, l: [L.text] };
        } else if (cur) cur.l.push(...L.cells);
    }
    flush();
    return rows;
}
