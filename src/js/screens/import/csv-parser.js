/**
 * CSV statement parser
 *
 * Parses CSV, guesses column mapping, dates and amounts.
 */

/** Splits CSV text into trimmed rows of cells; handles quotes, escaped quotes and CR/LF line ends. */
function parseCSV(txt) {
    const rows = [];
    let r = [];
    let c = '';
    let q = false;
    for (let i = 0; i < txt.length; i++) {
        const ch = txt[i];
        if (q) {
            if (ch === '"') {
                if (txt[i + 1] === '"') {
                    c += '"';
                    i++;
                } else q = false;
            } else c += ch;
        } else if (ch === '"') q = true;
        else if (ch === ',') {
            r.push(c);
            c = '';
        } else if (ch == '\n' || ch == '\r') {
            if (ch == '\r' && txt[i + 1] == '\n') i++;
            r.push(c);
            c = '';
            if (r.some((x) => x.trim())) rows.push(r.map((x) => x.trim()));
            r = [];
        } else c += ch;
    }
    if (c || r.length) {
        r.push(c);
        if (r.some((x) => x.trim())) rows.push(r.map((x) => x.trim()));
    }
    return rows;
}

/** Guesses which header column holds the date, description, amount, withdrawal, deposit, reference and Dr/Cr (-1 when absent). */
function guessMap(h) {
    const f = (re) => h.findIndex((x) => re.test(x));
    return {
        date: f(/date/i),
        desc: f(/narration|detail|description|particular|remark/i),
        amt: f(/^amount|amount$|amount \(/i),
        wd: f(/withdraw|debit/i),
        dep: f(/deposit|credit/i),
        ref: f(/ref/i),
        dc: f(/^type$|dr\/cr|cr\/dr/i),
    };
}

/** Reads a statement date (dd/mm/yy, dd-Mon-yyyy or yyyy-mm-dd) as yyyy-mm-dd, or '' when unreadable. */
function parseCsvDate(s) {
    s = String(s).trim();
    let m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (m)
        return (
            (m[3].length === 2 ? '20' + m[3] : m[3]) +
            '-' +
            padTwoDigits(m[2]) +
            '-' +
            padTwoDigits(m[1])
        );
    m = s.match(/^(\d{1,2})[ \-]([A-Za-z]{3})[a-z]*[ \-,]*(\d{2,4})$/);
    if (m) {
        const mi = MONTH_SHORT_NAMES.findIndex((x) => x.toLowerCase() == m[2].toLowerCase());
        if (mi >= 0)
            return (
                (m[3].length === 2 ? '20' + m[3] : m[3]) +
                '-' +
                padTwoDigits(mi + 1) +
                '-' +
                padTwoDigits(m[1])
            );
    }
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    return '';
}

/** Reads an amount like "1,234.50" or "-5" as a number (NaN when there is none). */
function parseCsvAmount(s) {
    const n = parseFloat(String(s).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : NaN;
}

/** Reads the amount and its direction from one CSV row, using either one signed column or two. */
function importReadAmount(r, mp) {
    let type = 'expense';
    let amt = NaN;
    if (mp.amt >= 0) {
        const raw = r[mp.amt] || '';
        amt = parseCsvAmount(raw);
        if (/^\s*\+|cr\b/i.test(raw) || (mp.dc >= 0 && /^cr/i.test(r[mp.dc] || '')))
            type = 'income';
        amt = Math.abs(amt);
    } else {
        const w = parseCsvAmount(r[mp.wd]);
        const dp = parseCsvAmount(r[mp.dep]);
        if (w > 0) {
            amt = w;
        } else if (dp > 0) {
            amt = dp;
            type = 'income';
        }
    }
    return { amt, type };
}

/** Why a row cannot be imported ('' when it can). */
function importRowError(date, amt, fail) {
    if (!isValidDate(date)) return 'Unreadable date';
    if (!(Math.round(amt) >= 1 && amt <= MAX_AMOUNT)) return 'Unreadable amount';
    return fail ? 'Failed payment' : '';
}

/** Payment method guessed for an imported row. */
function importRowMethod(isCard, ref) {
    if (isCard) return 'Credit card';
    if (importState.file.kind === 'pdf') return 'Paytm';
    return ref ? 'UPI' : 'Bank transfer';
}

/**
 * Compares a parsed row with what is already saved and sets row.st ('dup', 'maybe' or 'new'),
 * row.match and row.inc. `type` is the direction the row was read with.
 */
function importClassify(row, fp, type) {
    const { acct, date, mer, ref } = row;
    const exact =
        appState.txns.find((transaction) => transaction.fp == fp) ||
        (!ref &&
            appState.txns.find(
                (transaction) =>
                    (transaction.acct == acct || transaction.to == acct) &&
                    transaction.amt == row.amt &&
                    transaction.date == date &&
                    normaliseMerchant(transaction.mer) == normaliseMerchant(mer),
            ));
    const fd = !exact && findDup({ type, amt: row.amt, date, acct, to: '', mer, ref });
    const fuzzy = fd && fd.tx;
    row.st = exact ? 'dup' : fuzzy ? 'maybe' : 'new';
    row.match = exact || fuzzy;
    row.inc = row.st === 'new';
}

/**
 * Gives a readable row its fingerprint (identical rows in one file get #2, #3 ...) and checks it
 * against what is already saved. An income row that matches a saved entry takes that entry's type
 * (for example a transfer).
 */
function importMarkAgainstSaved(row, type, seen) {
    const { acct, date, mer, ref } = row;
    if (type === 'income') {
        const transaction = appState.txns.find(
            (transaction) =>
                (transaction.acct == acct || transaction.to == acct) &&
                normaliseMerchant(transaction.mer) == normaliseMerchant(mer) &&
                transaction.amt == row.amt &&
                transaction.date == date,
        );
        if (transaction) row.type = transaction.type;
    }
    let fp = ref
        ? 'ref:' + ref
        : 'fp:' + hashString([acct, date, row.amt, type, normaliseMerchant(mer)].join('|'));
    seen[fp] = (seen[fp] || 0) + 1;
    if (seen[fp] > 1) fp += '#' + seen[fp];
    row.fp = fp;
    importClassify(row, fp, type);
}

/** Turns one CSV row (the i-th after the header) into an import row. */
function importParseRow(r, i, mp, acct, seen) {
    const { amt, type } = importReadAmount(r, mp);
    const date = parseCsvDate(r[mp.date] || '');
    const mer = (r[mp.desc] || '').replace(/^(Paid to|Received from|UPI[-\/])\s*/i, '').trim();
    const ref = mp.ref >= 0 ? (String(r[mp.ref] || '').match(/\d{9,}/) || [''])[0] : '';
    const fail = /failed/i.test(r.join(' '));
    const ok = isValidDate(date) && Math.round(amt) >= 1 && amt <= MAX_AMOUNT && mer && !fail;
    const sg = suggestCategory(mer, type);
    const isCard = appState.cards.some((card) => card.id == acct);
    const row = {
        i,
        date,
        cap: String(r[mp.desc] || '').trim(),
        amt: Math.round(amt),
        type,
        mer,
        ref,
        acct,
        method: importRowMethod(isCard, ref),
        cat: sg.cat,
        by: sg.by,
        review: !!sg.review,
        ok,
        err: importRowError(date, amt, fail),
    };
    if (ok) importMarkAgainstSaved(row, type, seen);
    else row.st = 'fail';
    return row;
}

/** Turns every row after the header into an import row, using the chosen column mapping and account. */
function importParse() {
    const mp = importState.map;
    const acct = importState.acct;
    const seen = {};
    return importState.rows.slice(1).map((r, i) => importParseRow(r, i, mp, acct, seen));
}
