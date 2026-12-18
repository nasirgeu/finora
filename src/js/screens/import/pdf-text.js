/**
 * PDF statements: reading text
 *
 * Loads the bundled pdf.js lazily, turns pages into text lines and parses dates and amounts.
 * Works for text PDFs, not scans.
 */

/* ================= PDF STATEMENTS =================
   pdf.js (Apache-2.0, bundled locally, loaded only when you pick a PDF) extracts the text; Finora turns it into the same
   rows a CSV would give, so preview, categories, duplicate checks and the ledger are exactly the same as for CSV/Excel.
   Works for text PDFs (not scans). Layouts are recognised generically — always review the preview. */
let pdfJsPromise = null;

/** Loads the bundled pdf.js the first time a PDF is picked. */
function loadPDFJS() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfJsPromise) return pdfJsPromise;
    pdfJsPromise = new Promise((res, rej) => {
        const sc = document.createElement('script');
        sc.src = 'vendor/pdf.min.js';
        sc.onload = () => {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
            res(window.pdfjsLib);
        };
        sc.onerror = () => {
            pdfJsPromise = null;
            rej(new Error('load'));
        };
        document.head.appendChild(sc);
    });
    return pdfJsPromise;
}

/** Extracts the text of a PDF as lines of cells (top to bottom, left to right); reads at most 80 pages. */
async function pdfLines(buf, pw) {
    const lib = await loadPDFJS();
    const doc = await lib.getDocument({
        data: new Uint8Array(buf),
        password: pw || undefined,
        isEvalSupported: false,
    }).promise;
    const out = [];
    const n = Math.min(doc.numPages, 80);
    for (let p = 1; p <= n; p++) {
        const pg = await doc.getPage(p);
        const tc = await pg.getTextContent();
        const items = tc.items
            .filter((i) => String(i.str).trim())
            .map((i) => ({ s: String(i.str).trim(), x: i.transform[4], y: i.transform[5] }));
        items.sort((a, b) => b.y - a.y || a.x - b.x);
        const lines = [];
        for (const it of items) {
            const L = lines.find((l) => Math.abs(l.y - it.y) <= 3);
            if (L) L.c.push(it);
            else lines.push({ y: it.y, c: [it] });
        }
        lines
            .sort((a, b) => b.y - a.y)
            .forEach((l) => {
                l.c.sort((a, b) => a.x - b.x);
                out.push({
                    pg: p,
                    cells: l.c.map((c) => c.s),
                    text: l.c.map((c) => c.s).join(' '),
                });
            });
    }
    return { lines: out, pages: doc.numPages };
}

const PDF_AMOUNT_PATTERN = /^(?:₹|Rs\.?|INR)?\s*(\(?-?[\d,]+\.\d{2}\)?)\s*(Cr|Dr|CR|DR)?$/;

const PDF_DATE_NUMERIC = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/;

const PDF_DATE_DAY_MONTH_NAME = /^(\d{1,2})[ \-]([A-Za-z]{3})[a-z]*[ \-,']*(\d{2,4})?(?![\d:])/;

const PDF_DATE_ISO = /^(\d{4})-(\d{2})-(\d{2})\b/;

/** Reads a date at the start of statement text as yyyy-mm-dd (a missing year comes from `yr`), or ''. */
function parsePdfDate(t, yr) {
    t = String(t).trim();
    let m = t.match(PDF_DATE_ISO);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = t.match(PDF_DATE_NUMERIC);
    if (m) {
        let y = m[3];
        y = y.length === 2 ? '20' + y : y;
        const mo = +m[2];
        const d = +m[1];
        if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
        return y + '-' + padTwoDigits(mo) + '-' + padTwoDigits(d);
    }
    m = t.match(PDF_DATE_DAY_MONTH_NAME);
    if (m) {
        const mi = MONTH_SHORT_NAMES.findIndex((x) => x.toLowerCase() == m[2].toLowerCase());
        if (mi < 0) return '';
        const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : yr;
        let d = y + '-' + padTwoDigits(mi + 1) + '-' + padTwoDigits(m[1]);
        if (!m[3] && d > TODAY_KEY)
            d = +y - 1 + '-' + padTwoDigits(mi + 1) + '-' + padTwoDigits(m[1]);
        return d;
    }
    return '';
}

/** Reads an amount; "(1,234.50)" and "-1,234.50" are negative. */
const parsePdfNumber = (s) => {
    const neg = /^\(|^-/.test(s);
    const v = parseFloat(String(s).replace(/[^0-9.]/g, ''));
    return neg ? -v : v;
};

/** "read N transactions." with the right plural, prefixed by the statement label. */
function pdfReadMessage(label, count) {
    return label + ': read ' + count + ' transaction' + (count == 1 ? '' : 's') + '.';
}

/** Recognises statements Finora cannot import: scans, fund statements and broker statements. */
function pdfStatementKind(blob, low) {
    if (blob.replace(/\s/g, '').length < 40) return 'scan';
    if (/consolidated account statement|\bfolio\b/.test(low) && /\b(units?|nav)\b/.test(low))
        return 'mf';
    if (/contract note|\bisin\b|demat|holding statement/.test(low) && !/withdrawal|debit/.test(low))
        return 'broker';
    return null;
}
