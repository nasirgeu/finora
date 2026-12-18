/**
 * PDF statements: bank and card
 *
 * Reads bank and credit-card statements into rows and checks the result against the opening
 * and closing balance.
 */

/** The cells of a line that look like amounts. */
function pdAmtCells(cells) {
    return cells.filter((c) => PDF_AMOUNT_PATTERN.test(c));
}

/** Moves the row being built (if any) into the finished rows. */
function pdfPushRow(st) {
    if (st.cur) {
        st.rows.push(st.cur);
        st.cur = null;
    }
}

/** "Opening balance" line: remembers the balance the first row is checked against. */
function pdfReadOpening(L, st) {
    const a = pdAmtCells(L.cells).pop();
    if (a) {
        st.open = parsePdfNumber(a.match(PDF_AMOUNT_PATTERN)[1]);
        st.prev = st.open;
    }
}

/** "Closing balance" / totals line: remembers the closing balance for the final check. */
function pdfReadClosing(L, st) {
    const a = pdAmtCells(L.cells).pop();
    if (a && /closing|c\/?f|carried/i.test(L.text))
        st.close = parsePdfNumber(a.match(PDF_AMOUNT_PATTERN)[1]);
}

/**
 * Amount, running balance and Dr/Cr direction from the numbers on a row. With two numbers the
 * second is the balance, and the change from the previous balance says debit or credit; with one,
 * a Cr/Dr suffix or a minus sign decides; otherwise the words in the description do.
 */
function pdfAmountAndDirection(nums, prev, desc) {
    let amt;
    let bal = '';
    let type = null;
    if (nums.length >= 2) {
        bal = nums[nums.length - 1].v;
        amt = Math.abs(nums[nums.length - 2].v);
        if (prev != null) {
            if (Math.abs(prev - bal - amt) < 0.011) type = 'dr';
            else if (Math.abs(bal - prev - amt) < 0.011) type = 'cr';
        }
    } else {
        amt = Math.abs(nums[0].v);
        if (nums[0].s === 'cr' || nums[0].v < 0) type = 'cr';
        else if (nums[0].s === 'dr') type = 'dr';
    }
    if (!type)
        type =
            /\b(cr|credit|deposit|salary|refund|reversal|interest paid|int\.?pd|received|cashback)\b/i.test(
                desc,
            )
                ? 'cr'
                : 'dr';
    return { amt, bal, type };
}

/** A line that starts with a date: finishes the previous row and starts a new one (when it has an amount). */
function pdfStartRow(L, d, st) {
    pdfPushRow(st);
    const rest = L.cells.slice(1);
    const am = rest.filter((c) => PDF_AMOUNT_PATTERN.test(c));
    const others = rest.filter(
        (c) => !PDF_AMOUNT_PATTERN.test(c) && !(PDF_DATE_NUMERIC.test(c) && c.length <= 11),
    );
    if (!am.length) return;
    const nums = am.map((c) => {
        const m = c.match(PDF_AMOUNT_PATTERN);
        return { v: parsePdfNumber(m[1]), s: (m[2] || '').toLowerCase() };
    });
    const ref = (others.join(' ').match(/\b([A-Za-z]*\d{9,}[A-Za-z0-9]*)\b/) || [])[1] || '';
    const desc = others
        .filter((c) => !/^[A-Za-z]*\d{9,}$/.test(c))
        .join(' ')
        .trim();
    const { amt, bal, type } = pdfAmountAndDirection(nums, st.prev, desc);
    if (nums.length >= 2) st.prev = bal;
    st.cur = [d, desc, type === 'dr' ? amt : '', type === 'cr' ? amt : '', bal, ref];
}

/** A wrapped line under a row: adds its text to the description and picks up a reference number. */
function pdfContinueRow(L, st) {
    st.cur[1] = (st.cur[1] + ' ' + L.text).trim();
    if (!st.cur[5]) {
        const r = L.text.match(/\b([A-Za-z]*\d{9,}[A-Za-z0-9]*)\b/);
        if (r) st.cur[5] = r[1];
    }
}

/** Bank and card statements: dated rows with a debit or credit amount, plus the printed balances. */
function bankRows(lines, yr) {
    const st = { rows: [], cur: null, prev: null, open: null, close: null };
    for (const L of lines) {
        const t = L.text;
        if (/opening balance|balance b\/?f|brought forward/i.test(t)) {
            pdfReadOpening(L, st);
            continue;
        }
        if (
            /closing balance|balance c\/?f|carried forward|total (debit|credit)|statement summary/i.test(
                t,
            )
        ) {
            pdfReadClosing(L, st);
            continue;
        }
        const d = parsePdfDate(L.cells[0] || t, yr);
        if (d && /^\d/.test(L.cells[0] || t)) pdfStartRow(L, d, st);
        else if (
            st.cur &&
            L.cells.length &&
            !pdAmtCells(L.cells).length &&
            !/^page\s*\d|statement of account|^date\b/i.test(t)
        )
            pdfContinueRow(L, st);
    }
    pdfPushRow(st);
    return st;
}

/** Text of the opening + credits - debits = closing check ('' when the statement printed no balances). */
function pdfBalanceCheck(rows, open, close) {
    if (open == null || close == null) return '';
    const dr = rows.reduce((a, r) => a + (+r[2] || 0), 0);
    const cr = rows.reduce((a, r) => a + (+r[3] || 0), 0);
    const exp = open + cr - dr;
    if (Math.abs(exp - close) < 1)
        return (
            ' Statement check passed: opening ' +
            formatMoney(open, { show: true }) +
            ' + credits ' +
            formatMoney(cr, { show: true }) +
            ' − debits ' +
            formatMoney(dr, { show: true }) +
            ' = closing ' +
            formatMoney(close, { show: true }) +
            '.'
        );
    return (
        ' <b>Statement check failed:</b> opening + credits − debits = ' +
        formatMoney(exp, { show: true }) +
        ' but the statement closes at ' +
        formatMoney(close, { show: true }) +
        ' (difference ' +
        formatMoney(Math.abs(exp - close), { show: true }) +
        '). Some rows may be missing or misread — review carefully. Nothing was adjusted.'
    );
}
