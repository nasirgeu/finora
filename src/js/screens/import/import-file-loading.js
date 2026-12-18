/**
 * Import: reading and loading files
 *
 * Reads the chosen CSV, Excel or PDF file into statement rows and loads them into the wizard.
 */

/** Rows of the first sheet of an Excel workbook, starting at the header row (the first row with a date and an amount column). */
function excelStatementRows(X, buffer) {
    const wb = X.read(new Uint8Array(buffer), { type: 'array', cellDates: false });
    const ws = wb.Sheets[wb.SheetNames[0]];
    let rows = X.utils
        .sheet_to_json(ws, { header: 1, raw: false, defval: '' })
        .map((r) => r.map((c) => String(c).trim()))
        .filter((r) => r.some(Boolean));
    const hi = rows.findIndex(
        (r) =>
            r.some((c) => /date/i.test(c)) &&
            r.some((c) => /amount|withdraw|debit|credit|deposit/i.test(c)),
    );
    if (hi > 0) rows = rows.slice(hi);
    if (rows.length < 2) throw 0;
    return rows;
}

/** Reads an Excel file (SheetJS is loaded on demand) and starts the wizard with its rows. */
function importReadExcel(f) {
    const rd = new FileReader();
    rd.onload = async () => {
        try {
            const X = await loadXlsx();
            const rows = excelStatementRows(X, rd.result);
            importLoad({ name: f.name, kind: 'csv' }, rows, appState.accounts[0]?.id || 'cash');
        } catch (error) {
            confirmDialog(
                'Couldn’t read this Excel file',
                'Make sure it has a header row with Date, Description and Amount columns.',
                'OK',
                false,
                '',
            );
        }
    };
    rd.readAsArrayBuffer(f);
}

/** Reads a CSV / text file and starts the wizard with its rows. */
function importReadCsv(f) {
    const rd = new FileReader();
    rd.onload = () => {
        const rows = parseCSV(String(rd.result));
        if (rows.length < 2) {
            confirmDialog(
                'Couldn’t read this file',
                'It doesn’t look like a CSV with a header row and transactions.',
                'OK',
                false,
                '',
            );
            return;
        }
        importLoad(
            { name: f.name, kind: 'csv' },
            rows,
            appState.accounts.find((account) => account.id === 'hdfc')
                ? 'hdfc'
                : appState.accounts[0]?.id || 'cash',
        );
    };
    rd.readAsText(f);
}

fieldHandlers.impFile = (element) => {
    const f = element.files[0];
    if (!f) return;
    if (f.size > 5e6) {
        toast('File is larger than 5 MB', null, 'x');
        return;
    }
    if (/\.pdf$/i.test(f.name)) {
        importPdf(f);
        return;
    }
    if (/\.xlsx?$/i.test(f.name)) {
        importReadExcel(f);
        return;
    }
    importReadCsv(f);
};

/** Starts the wizard at the preview step with the parsed rows of a chosen file. */
function importLoad(file, rows, acct) {
    const h = hashString(JSON.stringify(rows));
    importState = {
        step: 2,
        file: { ...file, hash: h },
        rows,
        acct,
        map: guessMap(rows[0]),
        seen: appState.files.find((importedFile) => importedFile.hash == h),
    };
    rerender();
}

/** Recomputes a row's fingerprint and duplicate status after it was edited. */
function importStat(row) {
    const { acct, date, type, mer, ref } = row;
    const fp = ref
        ? 'ref:' + ref
        : 'fp:' + hashString([acct, date, row.amt, type, normaliseMerchant(mer)].join('|'));
    row.fp = fp;
    importClassify(row, fp, type);
}
