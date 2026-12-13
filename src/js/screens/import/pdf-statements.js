/**
 * PDF statements
 *
 * Lazy-loaded pdf.js; bank and card PDFs with an opening/closing balance check.
 */

/* ================= PDF STATEMENTS =================
   pdf.js (Apache-2.0, bundled locally, loaded only when you pick a PDF) extracts the text; Finora turns it into the same
   rows a CSV would give, so preview, categories, duplicate checks and the ledger are exactly the same as for CSV/Excel.
   Works for text PDFs (not scans). Layouts are recognised generically — always review the preview. */
let PDFP = null;

/** Loads the bundled pdf.js the first time a PDF is picked. */
function loadPDFJS() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (PDFP) return PDFP;
  PDFP = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'pdf.min.js';
    sc.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
      res(window.pdfjsLib);
    };
    sc.onerror = () => {
      PDFP = null;
      rej(new Error('load'));
    };
    document.head.appendChild(sc);
  });
  return PDFP;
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
      .filter(i => String(i.str).trim())
      .map(i => ({ s: String(i.str).trim(), x: i.transform[4], y: i.transform[5] }));
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of items) {
      const L = lines.find(l => Math.abs(l.y - it.y) <= 3);
      if (L) L.c.push(it);
      else lines.push({ y: it.y, c: [it] });
    }
    lines
      .sort((a, b) => b.y - a.y)
      .forEach(l => {
        l.c.sort((a, b) => a.x - b.x);
        out.push({ pg: p, cells: l.c.map(c => c.s), text: l.c.map(c => c.s).join(' ') });
      });
  }
  return { lines: out, pages: doc.numPages };
}

const PD_AMT = /^(?:₹|Rs\.?|INR)?\s*(\(?-?[\d,]+\.\d{2}\)?)\s*(Cr|Dr|CR|DR)?$/;

const PD_D1 = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/;
const PD_D2 = /^(\d{1,2})[ \-]([A-Za-z]{3})[a-z]*[ \-,']*(\d{2,4})?(?![\d:])/;
const PD_D3 = /^(\d{4})-(\d{2})-(\d{2})\b/;

/** Reads a date at the start of statement text as yyyy-mm-dd (a missing year comes from `yr`), or ''. */
function pdDate(t, yr) {
  t = String(t).trim();
  let m = t.match(PD_D3);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = t.match(PD_D1);
  if (m) {
    let y = m[3];
    y = y.length == 2 ? '20' + y : y;
    const mo = +m[2];
    const d = +m[1];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    return y + '-' + pad(mo) + '-' + pad(d);
  }
  m = t.match(PD_D2);
  if (m) {
    const mi = MN.findIndex(x => x.toLowerCase() == m[2].toLowerCase());
    if (mi < 0) return '';
    const y = m[3] ? (m[3].length == 2 ? '20' + m[3] : m[3]) : yr;
    let d = y + '-' + pad(mi + 1) + '-' + pad(m[1]);
    if (!m[3] && d > TD) d = +y - 1 + '-' + pad(mi + 1) + '-' + pad(m[1]);
    return d;
  }
  return '';
}

/** Reads an amount; "(1,234.50)" and "-1,234.50" are negative. */
const pdNum = s => {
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

/** The amount in a Paytm passbook entry: a sign, then Rs. or ₹, then the number. */
const PAYTM_AMT = /([+\-−–])\s*(?:Rs\.?|₹)\s*([\d,]+(?:\.\d{1,2})?)/;

/** A UPI / bank reference number in a Paytm entry. */
const PAYTM_REF =
  /(?:UPI\s*Ref(?:erence)?\s*(?:No\.?|ID)?|UTR|Ref\.?\s*No\.?|Order\s*ID)\s*[:\-]?\s*([A-Za-z0-9]{8,})/i;

/** The description of a Paytm entry: its lines without amounts, times, bank names and reference labels. */
function paytmDescription(entryLines) {
  return (
    entryLines
      .map(x =>
        x
          .replace(PAYTM_AMT, '')
          .replace(/\b[A-Za-z]+ Bank\s*-\s*\d{3,4}/i, '')
          .replace(/Paytm (Wallet|Balance|Postpaid)/i, '')
          .trim()
      )
      .filter(
        x =>
          x &&
          !/^\d{1,2}:\d{2}(\s?[AP]M)?$/i.test(x) &&
          !/(UPI\s*Ref|UTR|Order\s*ID|Tag:)/i.test(x) &&
          !/^(Debit|Credit)$/i.test(x)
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
  const cr = am[1] == '+';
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
      /^\d{1,2}\s+[A-Za-z]{3}/.test(L.text) || /^\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}/.test(L.text);
    const d = startsDate ? pdDate(L.text, yr) : '';
    if (d) {
      flush();
      cur = { d, l: [L.text] };
    } else if (cur) cur.l.push(...L.cells);
  }
  flush();
  return rows;
}

/** The cells of a line that look like amounts. */
function pdAmtCells(cells) {
  return cells.filter(c => PD_AMT.test(c));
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
    st.open = pdNum(a.match(PD_AMT)[1]);
    st.prev = st.open;
  }
}

/** "Closing balance" / totals line: remembers the closing balance for the final check. */
function pdfReadClosing(L, st) {
  const a = pdAmtCells(L.cells).pop();
  if (a && /closing|c\/?f|carried/i.test(L.text)) st.close = pdNum(a.match(PD_AMT)[1]);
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
    if (nums[0].s == 'cr' || nums[0].v < 0) type = 'cr';
    else if (nums[0].s == 'dr') type = 'dr';
  }
  if (!type)
    type =
      /\b(cr|credit|deposit|salary|refund|reversal|interest paid|int\.?pd|received|cashback)\b/i.test(
        desc
      )
        ? 'cr'
        : 'dr';
  return { amt, bal, type };
}

/** A line that starts with a date: finishes the previous row and starts a new one (when it has an amount). */
function pdfStartRow(L, d, st) {
  pdfPushRow(st);
  const rest = L.cells.slice(1);
  const am = rest.filter(c => PD_AMT.test(c));
  const others = rest.filter(c => !PD_AMT.test(c) && !(PD_D1.test(c) && c.length <= 11));
  if (!am.length) return;
  const nums = am.map(c => {
    const m = c.match(PD_AMT);
    return { v: pdNum(m[1]), s: (m[2] || '').toLowerCase() };
  });
  const ref = (others.join(' ').match(/\b([A-Za-z]*\d{9,}[A-Za-z0-9]*)\b/) || [])[1] || '';
  const desc = others
    .filter(c => !/^[A-Za-z]*\d{9,}$/.test(c))
    .join(' ')
    .trim();
  const { amt, bal, type } = pdfAmountAndDirection(nums, st.prev, desc);
  if (nums.length >= 2) st.prev = bal;
  st.cur = [d, desc, type == 'dr' ? amt : '', type == 'cr' ? amt : '', bal, ref];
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
        t
      )
    ) {
      pdfReadClosing(L, st);
      continue;
    }
    const d = pdDate(L.cells[0] || t, yr);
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
      M(open, { show: true }) +
      ' + credits ' +
      M(cr, { show: true }) +
      ' − debits ' +
      M(dr, { show: true }) +
      ' = closing ' +
      M(close, { show: true }) +
      '.'
    );
  return (
    ' <b>Statement check failed:</b> opening + credits − debits = ' +
    M(exp, { show: true }) +
    ' but the statement closes at ' +
    M(close, { show: true }) +
    ' (difference ' +
    M(Math.abs(exp - close), { show: true }) +
    '). Some rows may be missing or misread — review carefully. Nothing was adjusted.'
  );
}

/**
 * Turns the text lines of a PDF into statement rows ([date, description, debit, credit, balance, ref]).
 * Returns {kind: 'scan' | 'mf' | 'broker'} for statements that cannot be imported, otherwise
 * {kind: 'paytm' | 'bank', rows, info} where info.msg says what was read and, for bank statements,
 * whether opening + credits - debits equals the closing balance.
 */
function pdfToRows(lines) {
  const blob = lines.map(l => l.text).join('\n');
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
    return { kind: 'paytm', rows, info: { msg: pdfReadMessage('Paytm statement', rows.length) } };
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
    onOk(sb) {
      const v = fv(sb, '#ppw');
      if (!v) return ferr(sb, 'Enter the password.');
      setTimeout(() => impPdf(f, v), 250);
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
  if (r.kind == 'scan' || r.kind == 'mf' || r.kind == 'broker') return PDF_REFUSALS[r.kind];
  if (!r.rows.length) return PDF_REFUSALS.empty;
  return null;
}

/** The account a PDF's rows are imported into: a Paytm account for Paytm, else HDFC, else the first account. */
function pdfTargetAccount(paytm) {
  const pa = S.accounts.find(a => /paytm/i.test(a.name));
  if (paytm && pa) return pa.id;
  return S.accounts.find(a => a.id == 'hdfc') ? 'hdfc' : S.accounts[0]?.id || 'cash';
}

/** Reads a chosen PDF (asking for its password if needed) and starts the import wizard with its rows. */
async function impPdf(f, pw) {
  let r;
  try {
    toast('Reading PDF…', null, 'file-text');
    const buf = await f.arrayBuffer();
    const R = await pdfLines(buf, pw);
    r = pdfToRows(R.lines);
    r.pages = R.pages;
  } catch (e) {
    if (e && (e.name == 'PasswordException' || e.code === 1 || e.code === 2)) {
      pdfPasswordSheet(f, e.code);
      return;
    }
    ask(
      'Couldn’t read this PDF',
      'The file may be damaged or not a real PDF. Try downloading the statement again, or use its CSV/Excel version.',
      'OK',
      false,
      ''
    );
    return;
  }
  const refusal = pdfRefusal(r);
  if (refusal) {
    ask(refusal[0], refusal[1], 'OK', false, '');
    return;
  }
  const paytm = r.kind == 'paytm';
  impLoad(
    { name: f.name, kind: paytm ? 'pdf' : 'csv' },
    [['Date', 'Description', 'Debit', 'Credit', 'Balance', 'Ref'], ...r.rows],
    pdfTargetAccount(paytm)
  );
  IMP.info = r.info.msg + ' Original captions are kept. Check the preview before importing.';
  rr();
}
