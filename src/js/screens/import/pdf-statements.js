/**
 * PDF statements: entry point
 *
 * Chooses the right reader for a PDF, asks for a password when needed, refuses unsupported
 * documents honestly and hands the rows to the import wizard.
 */

/**
 * Turns the text lines of a PDF into statement rows ([date, description, debit, credit, balance, ref]).
 * Returns {kind: 'scan' | 'mf' | 'broker'} for statements that cannot be imported, otherwise
 * {kind: 'paytm' | 'bank', rows, info} where info.msg says what was read and, for bank statements,
 * whether opening + credits - debits equals the closing balance.
 */
function pdfToRows(lines) {
    const blob = lines.map((l) => l.text).join('\n');
    const low = blob.toLowerCase();
    const refused = pdfStatementKind(blob, low);
    if (refused) return { kind: refused };
    const ym = blob.match(/\b(20\d{2})\b/);
    const yr = ym ? ym[1] : String(new Date().getFullYear());
    const isPaytm =
        /paytm/.test(low) &&
        /(rs\.?|₹)\s*[\d,]+/i.test(blob) &&
        !/withdrawal|closing balance/.test(low);
    if (isPaytm) {
        const rows = paytmRows(lines, yr);
        return {
            kind: 'paytm',
            rows,
            info: { msg: pdfReadMessage('Paytm statement', rows.length) },
        };
    }
    const { rows, open, close } = bankRows(lines, yr);
    const msg = pdfReadMessage('PDF statement', rows.length) + pdfBalanceCheck(rows, open, close);
    return { kind: 'bank', rows, info: { msg } };
}

/** The sheet that asks for a PDF's password; `code` 2 means the previous password was wrong. */
function pdfPasswordSheet(f, code) {
    sheet({
        title: 'PDF password',
        ok: 'Open',
        body:
            '<div class="err" style="display:none"></div><p class="hint" style="margin:0 0 10px">' +
            (code === 2 ? 'That password didn’t work. ' : '') +
            'This PDF is protected (banks often use your date of birth or PAN). ' +
            'The password is used only to open the file on this device and is not saved.</p>' +
            '<input class="inp box" id="ppw" type="password" autocomplete="off" placeholder="Password" autofocus>',
        onOk(sheetBody) {
            const v = fieldValue(sheetBody, '#ppw');
            if (!v) return showFormError(sheetBody, 'Enter the password.');
            setTimeout(() => importPdf(f, v), 250);
        },
    });
}

/** Title and message of the dialog shown when a PDF cannot be imported, by reason. */
const PDF_REFUSALS = {
    scan: [
        'No text found in this PDF',
        'It looks like a scanned image. Finora can only read PDFs with selectable text. Download the statement from your bank’s app or website instead of scanning it.',
    ],
    mf: [
        'Mutual fund statement',
        'This looks like a fund statement (units and NAV). Finora can’t import fund units from a statement yet, so nothing was imported. Add your funds with their units and NAV from the Mutual funds screen.',
    ],
    broker: [
        'Broker statement',
        'This looks like a stock broker or demat statement. Importing holdings from it isn’t supported yet — add stocks manually from Update finances.',
    ],
    empty: [
        'No transactions recognised',
        'Finora couldn’t find dated rows with amounts in this PDF. The layout may not be supported — use the CSV or Excel version of the statement.',
    ],
};

/** The dialog text for a PDF that cannot be imported, or null when it has rows to import. */
function pdfRefusal(r) {
    if (r.kind === 'scan' || r.kind === 'mf' || r.kind === 'broker') return PDF_REFUSALS[r.kind];
    if (!r.rows.length) return PDF_REFUSALS.empty;
    return null;
}

/** The account a PDF's rows are imported into: a Paytm account for Paytm, else HDFC, else the first account. */
function pdfTargetAccount(paytm) {
    const pa = appState.accounts.find((account) => /paytm/i.test(account.name));
    if (paytm && pa) return pa.id;
    return appState.accounts.find((account) => account.id === 'hdfc')
        ? 'hdfc'
        : appState.accounts[0]?.id || 'cash';
}

/** Reads a chosen PDF (asking for its password if needed) and starts the import wizard with its rows. */
async function importPdf(f, pw) {
    let r;
    try {
        toast('Reading PDF…', null, 'file-text');
        const buf = await f.arrayBuffer();
        const R = await pdfLines(buf, pw);
        r = pdfToRows(R.lines);
        r.pages = R.pages;
    } catch (error) {
        if (error && (error.name === 'PasswordException' || error.code === 1 || error.code === 2)) {
            pdfPasswordSheet(f, error.code);
            return;
        }
        confirmDialog(
            'Couldn’t read this PDF',
            'The file may be damaged or not a real PDF. Try downloading the statement again, or use its CSV/Excel version.',
            'OK',
            false,
            '',
        );
        return;
    }
    const refusal = pdfRefusal(r);
    if (refusal) {
        confirmDialog(refusal[0], refusal[1], 'OK', false, '');
        return;
    }
    const paytm = r.kind === 'paytm';
    importLoad(
        { name: f.name, kind: paytm ? 'pdf' : 'csv' },
        [['Date', 'Description', 'Debit', 'Credit', 'Balance', 'Ref'], ...r.rows],
        pdfTargetAccount(paytm),
    );
    importState.info =
        r.info.msg + ' Original captions are kept. Check the preview before importing.';
    rerender();
}
