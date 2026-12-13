/**
 * Statement import wizard
 *
 * Pick file, map columns, review and edit every row, then save (idempotent re-import).
 */

let IMP = { step: 1 };

/** Date as "05 Feb 2026", the style of Paytm and card statements. */
function sampleLongDate(s) {
  const d = pd(s);
  return pad(d.getDate()) + ' ' + MN[d.getMonth()] + ' ' + d.getFullYear();
}

/** Date as "05/02/26", the style of bank statements. */
function sampleShortDate(s) {
  const d = pd(s);
  return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2);
}

/** Last month's saved entries (not imports or SMS) that match `keep`, used to build sample files. */
function sampleSourceTxns(lm, keep) {
  return S.txns.filter(t => t.src != 'import' && t.src != 'sms' && mkOf(t.date) == lm && keep(t));
}

/** Extra Paytm sample rows: merchant, amount, reference and day of the month. */
const SAMPLE_PAYTM_EXTRA = [
  ['Rahul K', 650, '634700112233', 6],
  ['Chaayos', 240, '634700112234', 9],
  ['Blinkit', 1186, '634700112235', 14],
  ['Apollo Pharmacy', 412, '634700112236', 21],
];

/** Rows of the sample Paytm UPI statement. */
function samplePaytmRows(lm) {
  const pt = sampleSourceTxns(
    lm,
    t => t.acct == 'hdfc' && (t.method == 'Paytm' || t.method == 'UPI') && t.ref
  ).slice(0, 12);
  return [
    ['Date', 'Time', 'Transaction Details', 'UPI Ref No.', 'Amount', 'Status'],
    ...pt.map(t => [
      sampleLongDate(t.date),
      t.time,
      'Paid to ' + t.mer,
      t.ref,
      '- Rs.' + t.amt,
      'Success',
    ]),
    ...SAMPLE_PAYTM_EXTRA.map(([m, a, r, d]) => [
      sampleLongDate(dayK(lm, d)),
      '19:2' + (d % 10),
      'Paid to ' + m,
      r,
      '- Rs.' + a,
      'Success',
    ]),
    [
      sampleLongDate(dayK(lm, 17)),
      '11:05',
      'Paid to Local Store',
      '634700112299',
      '- Rs.—',
      'Failed',
    ],
  ];
}

/** Rows of the sample HDFC bank statement. */
function sampleBankRows(lm) {
  const ht = sampleSourceTxns(lm, t => t.acct == 'hdfc' || t.to == 'hdfc')
    .slice()
    .reverse();
  return [
    ['Date', 'Narration', 'Chq./Ref.No.', 'Withdrawal Amt.', 'Deposit Amt.'],
    ...ht.map(t => {
      const inc = t.type == 'income' || t.to == 'hdfc';
      return [
        sampleShortDate(t.date),
        t.mer,
        t.ref || '',
        inc ? '' : t.amt.toFixed(2),
        inc ? t.amt.toFixed(2) : '',
      ];
    }),
    [sampleShortDate(dayK(lm, 25)), 'SMS alert charges', '', '17.70', ''],
    [sampleShortDate(dayK(lm, 26)), 'NEFT from Priya Sharma · rent share', '', '', '8000.00'],
    [sampleShortDate(dayK(lm, 27)), 'Swiggy Instamart', '', '538.00', ''],
  ];
}

/** Rows of the sample credit card statement. */
function sampleCardRows(lm) {
  const ct = sampleSourceTxns(lm, t => t.acct == 'icicicc' || t.to == 'icicicc')
    .slice()
    .reverse();
  return [
    ['Transaction Date', 'Details', 'Reference Number', 'Amount (INR)', 'Type'],
    ...ct.map(t => [
      sampleLongDate(t.date),
      t.mer,
      '',
      t.amt.toFixed(2),
      t.to == 'icicicc' || t.type == 'income' ? 'CR' : 'DR',
    ]),
    [sampleLongDate(dayK(lm, 22)), 'Zomato', '', '486.00', 'DR'],
    [sampleLongDate(dayK(lm, 24)), 'Uber India', '', '312.00', 'DR'],
  ];
}

/** The demo-mode sample statements (Paytm PDF, HDFC CSV, card CSV) built from last month's entries. */
function sampleFiles() {
  const lm = addM(CURM, -1);
  const prow = samplePaytmRows(lm);
  const hrow = sampleBankRows(lm);
  const crow = sampleCardRows(lm);
  return [
    {
      name: 'Paytm_UPI_Statement_' + MN[+lm.slice(5) - 1] + lm.slice(0, 4) + '.pdf',
      kind: 'pdf',
      acct: 'hdfc',
      rows: prow,
      desc: 'Paytm UPI statement · PDF · ' + (prow.length - 1) + ' rows',
    },
    {
      name: 'HDFC_Bank_XX4821_' + lm.replace('-', '') + '.csv',
      kind: 'csv',
      acct: 'hdfc',
      rows: hrow,
      desc: 'HDFC Bank statement · CSV · ' + (hrow.length - 1) + ' rows',
    },
    {
      name: 'ICICI_AmazonPay_Card_' + MN[+lm.slice(5) - 1] + lm.slice(0, 4) + '.csv',
      kind: 'card',
      acct: 'icicicc',
      rows: crow,
      desc: 'Credit card statement · CSV · ' + (crow.length - 1) + ' rows',
    },
  ].filter(f => S.accounts.some(a => a.id == f.acct) || S.cards.some(c => c.id == f.acct));
}

const IMP_STEP_NAMES = [
  'Select file',
  'Preview',
  'Map columns',
  'Review & edit',
  'Check duplicates',
  'Confirm',
  'Summary',
];

/** Progress dots, "Step N of 7" and the info note left by a PDF read (not on the last step). */
function importProgress(s) {
  const dots = IMP_STEP_NAMES.map((_, i) => `<i class="${i < s ? 'on' : ''}"></i>`).join('');
  return (
    [
      `<div class="steps">${dots}</div>`,
      `<div class="small sub" style="margin:-6px 0 12px">Step ${s} of 7 · ${IMP_STEP_NAMES[s - 1]}`,
      `</div>`,
    ].join('') + (IMP.info && s < 7 ? note(IMP.info, 'file-text') : '')
  );
}

/** Icon and colour of a sample file row. */
function sampleFileIcon(kind) {
  if (kind == 'pdf') return ['file-text', '#00b9f1'];
  if (kind == 'card') return ['credit-card', '#232f3e'];
  return ['file-spreadsheet', '#1b3a6b'];
}

/** One sample file row (demo mode); marked when the same rows were imported before. */
function importSampleRow(f, i) {
  const [icon, color] = sampleFileIcon(f.kind);
  const before = S.files.some(x => x.hash == hash(JSON.stringify(f.rows)))
    ? ' · imported before'
    : '';
  return li({
    icon: ibx(icon, color),
    t1: esc(f.name),
    t2: f.desc + before,
    act: 'impPick',
    ds: `data-i="${i}"`,
    chev: 1,
  });
}

/** Drop zone for choosing the owner's own file. */
function importUploadZone() {
  return [
    [
      `<label class="drop" style="display:block">`,
      ic('upload'),
      `<div style="font-weight:600;color:var(--ink);margin-top:6px">Upload your own file</div>`,
    ].join(''),
    `<div class="small">Excel (.xlsx, .xls) or CSV from your bank, card or UPI app</div>`,
    [
      `<input type="file" accept=".csv,text/csv,.txt,.xlsx,.xls,.pdf" data-ch="impFile"`,
      ` style="display:none">`,
      `</label>`,
    ].join(''),
  ].join('');
}

/** Note about how files are read (different wording in demo mode). */
function importPrivacyNote() {
  return note(
    isDemo()
      ? 'PDF statements are read with Apple’s PDFKit in the iPhone app (including password-protected ones). In this preview, use the sample PDF or upload a CSV. Files are processed only on your device.'
      : 'Upload a CSV, Excel or PDF statement from your bank, card or UPI app. A password-protected PDF will ask for its password. Files are read only on your device.',
    'file-lock'
  );
}

/** Import history: the last 20 files, or an empty state. */
function importHistory() {
  const rows = S.files.length
    ? S.files
        .slice(0, 20)
        .map(f =>
          li({
            icon: ibx('file-check', '#16803f'),
            t1: esc(f.name),
            t2: dlab(f.at) + ' · ' + f.added + ' added, ' + f.dup + ' duplicates skipped',
            cls: '',
          })
        )
        .join('')
    : empty('file', 'No imports yet');
  return [
    `<div class="sh">`,
    `<span>Import history</span>`,
    `<span>${S.files.length}</span>`,
    `</div>`,
    `<div class="list">${rows}</div>`,
  ].join('');
}

/** Step 1: sample files (demo only), upload zone, privacy note and history. */
function importStepSelect() {
  const sf = isDemo() ? sampleFiles() : [];
  // The parts are joined with a newline and two spaces, exactly as the old single template did.
  return [
    `<div class="list">${sf.map(importSampleRow).join('')}</div>`,
    importUploadZone(),
    importPrivacyNote(),
    importHistory(),
  ].join('\n  ');
}

/** Step 2: the file name, how many rows were found and a warning if it was imported before. */
function importFileCard(r) {
  const seen = IMP.seen
    ? [
        ` · <span class="warn">This file was imported on ${dlab(IMP.seen.at)}. Re-importing won’t add duplicates.</span>`,
      ].join('')
    : '';
  return [
    `<div class="card">`,
    `<b>${esc(IMP.file.name)}</b>`,
    `<div class="small sub">`,
    `${r.length - 1} rows found${seen}`,
    `</div>`,
    `</div>`,
  ].join('');
}

/** Step 2: table of the header and the first 8 rows. */
function importPreviewTable(r) {
  const head = r[0].map(h => `<th style="text-align:left">${esc(h)}</th>`).join('');
  const body = r
    .slice(1, 9)
    .map(x =>
      [
        `<tr>`,
        x
          .map(
            c =>
              `<td style="text-align:left;max-width:140px;overflow:hidden;text-overflow:ellipsis">${esc(c)}</td>`
          )
          .join(''),
        `</tr>`,
      ].join('')
    )
    .join('');
  const more =
    r.length > 9
      ? `<div class="tiny sub" style="padding:6px 0">…and ${r.length - 9} more</div>`
      : '';
  return [
    `<div class="card" style="padding:6px 10px;overflow-x:auto">`,
    `<table class="tb" style="font-size:11.5px">`,
    `<thead>`,
    `<tr>${head}</tr>`,
    `</thead>`,
    `<tbody>${body}</tbody>`,
    `</table>`,
    `${more}`,
    `</div>`,
  ].join('');
}

/** Step 2: preview of the file. */
function importStepPreview() {
  const r = IMP.rows;
  return [
    `${importFileCard(r)}${importPreviewTable(r)}`,
    `<button class="btn" data-act="impNext">Continue</button>`,
  ].join('');
}

/** One column picker of the mapping step; `optional` adds a "Not used" choice instead of "Choose". */
function importMapSelect(h, mp, k, l, optional) {
  const options = h
    .map((x, i) => `<option value="${i}" ${mp[k] == i ? 'selected' : ''}>${esc(x)}</option>`)
    .join('');
  return [
    `<label>`,
    `<span>${l}</span>`,
    `<select data-ch="impMap" data-k="${k}">`,
    `<option value="-1">${optional ? 'Not used' : 'Choose'}</option>`,
    `${options}`,
    `</select>`,
    `</label>`,
  ].join('');
}

/** Step 3: choose the account and map the date, description, reference and amount columns. */
function importStepMap() {
  const h = IMP.rows[0];
  const mp = IMP.map;
  const sel = (k, l, optional) => importMapSelect(h, mp, k, l, optional);
  return [
    [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Account</span>`,
      `<select data-ch="impAcct">${acctOpts(IMP.acct)}</select>`,
      `</label>`,
      `</div>`,
    ].join(''),
    [
      `<div class="fl">`,
      `${sel('date', 'Date')}${sel('desc', 'Description')}${sel('ref', 'Reference', 1)}`,
      `</div>`,
    ].join(''),
    [
      `<div class="fl">`,
      `${sel('amt', 'Amount (±)', 1)}${sel('wd', 'Withdrawal', 1)}${sel('dep', 'Deposit', 1)}`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<p`,
      ` class="hint">Use either one signed Amount column, or separate Withdrawal and Deposit columns. Columns were matched automatically; check them.</p>`,
    ].join(''),
    [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<button class="btn" data-act="impNext">Continue</button>`,
    ].join(''),
  ].join('');
}

/** Category options for an import row (income or expense categories), with the row's category picked. */
function impCatOptions(r) {
  return (r.type == 'income' ? INCCATS : EXPCATS)
    .map(c => `<option ${c == r.cat ? 'selected' : ''}>${c}</option>`)
    .join('');
}

/** Step 4: one row to review, with Edit, Delete and a category picker. */
function importReviewRow(r) {
  const sign = r.type == 'income' ? '+' : '−';
  const links = [
    `<a data-act="impEdit" data-i="${r.i}" style="color:var(--acc);font-weight:600">Edit</a>`,
    `<a data-act="impDel" data-i="${r.i}" style="color:var(--neg);font-weight:600">Delete</a>`,
  ].join('');
  return [
    `<div class="li"><span>${ib(r.cat)}</span><div class="mid"><div class="t1">${esc(r.mer)}</div>`,
    `<div class="t2">${dshort(r.date)} · ${sign}${M(r.amt, { show: true })} · ${esc(r.by)}</div>`,
    `<div class="t2" style="margin-top:4px;display:flex;gap:16px">${links}</div></div>`,
    [
      `<select class="inp" style="width:130px;font-size:14px;color:${r.review ? 'var(--warn)' : 'var(--acc)'};direction:rtl" data-ch="impCat" data-i="${r.i}" aria-label="Category">`,
      impCatOptions(r),
      `</select>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Step 4: review and edit every readable row. */
function importStepReview() {
  const P = IMP.parsed.filter(r => r.ok);
  const rv = P.filter(r => r.review).length;
  const needCat = rv ? note(rv + ' rows need a category — they’re marked below. ', 'tag') : '';
  const none = P.length ? '' : empty('inbox', 'Nothing left to import', 'You removed every row.');
  return [
    `${needCat}${none}`,
    `<div class="list">${P.map(importReviewRow).join('')}</div>`,
    `<button class="btn" data-act="impNext">Check for duplicates</button>`,
  ].join('');
}

const IMP_DUP_GROUP_TITLES = {
  maybe: 'Possible duplicates — your call',
  dup: 'Skipped: already recorded',
  fail: 'Can’t import',
};

/** Step 5: one row of a duplicate / failed group; possible duplicates get an "Import anyway" switch. */
function importDupRow(r, k) {
  const amount = isFinite(r.amt) && r.amt ? M(r.amt, { show: true }) : '—';
  const match = r.match ? ' · matches ' + esc(r.match.mer) + ' on ' + dshort(r.match.date) : '';
  const detail = `${r.date ? dshort(r.date) : '?'}${match}${r.err ? ' · ' + r.err : ''}${r.ref ? ' · ref ' + r.ref : ''}`;
  const anyway =
    k == 'maybe'
      ? [
          `<span class="tg">`,
          `<input type="checkbox" data-act="impInc" data-i="${r.i}" ${r.inc ? 'checked' : ''} aria-label="Import anyway">`,
          `<i>`,
          `</i>`,
          `</span>`,
        ].join('')
      : '';
  return [
    `<div class="li noic">`,
    `<div class="mid">`,
    `<div class="t1">`,
    `${esc(r.mer || '(blank)')} · ${amount}`,
    `</div>`,
    `<div class="t2">${detail}</div>`,
    `</div>`,
    `${anyway}`,
    `</div>`,
  ].join('');
}

/** Step 5: a heading and list for the rows with status `k`, or nothing when there are none. */
function importDupGroup(P, k) {
  if (!P.filter(r => r.st == k).length) return '';
  const rows = P.filter(r => r.st == k)
    .map(r => importDupRow(r, k))
    .join('');
  return `<div class="sh">${IMP_DUP_GROUP_TITLES[k]}</div><div class="list">${rows}</div>`;
}

/** Step 5: counts of new, already saved, possible duplicate and unreadable rows. */
function importDupStats(P) {
  const c = { new: 0, dup: 0, maybe: 0, fail: 0 };
  P.forEach(r => c[r.st]++);
  return [
    `<div class="g2"><div class="stat"><div class="l">New</div><div class="v pos">${c.new}</div></div>`,
    `<div class="stat"><div class="l">Already in Finora</div><div class="v">${c.dup}</div></div>`,
    [
      `<div class="stat">`,
      `<div class="l">Possible duplicates</div>`,
      `<div class="v warn">${c.maybe}</div>`,
      `</div>`,
    ].join(''),
    `<div class="stat"><div class="l">Can’t import</div><div class="v neg">${c.fail}</div></div></div>`,
  ].join('');
}

/** Step 5: duplicate check results. */
function importStepDuplicates() {
  const P = IMP.parsed;
  const groups = ['maybe', 'dup', 'fail'].map(k => importDupGroup(P, k)).join('');
  // The parts are joined with a newline and two spaces, exactly as the old single template did.
  return [
    importDupStats(P),
    [
      `<p class="hint"`,
      ` style="margin-top:10px">Matched by UPI/bank reference first, then by a fingerprint of account, date, amount, type and merchant. Exact matches are always skipped, so importing the same file twice never changes your totals.</p>`,
    ].join(''),
    `${groups}<button class="btn" data-act="impNext">Continue</button>`,
  ].join('\n  ');
}

/** Step 6: summary of what will be imported, and the Import button. */
function importStepConfirm() {
  const P = IMP.parsed;
  const go = P.filter(r => r.inc);
  const out = sum(
    go.filter(r => r.type == 'expense'),
    r => r.amt
  );
  const inn = sum(
    go.filter(r => r.type == 'income'),
    r => r.amt
  );
  return [
    [
      `<div class="card">`,
      `<div class="row">`,
      `<span>File</span>`,
      `<b style="text-align:right">${esc(IMP.file.name)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><span>Into account</span><b>${esc(acctName(IMP.acct))}</b></div>`,
    `<div class="row"><span>Transactions to add</span><b>${go.length}</b></div>`,
    `<div class="row"><span>Money out</span><b class="num">${M(out, { show: true })}</b></div>`,
    `<div class="row"><span>Money in</span><b class="num pos">${M(inn, { show: true })}</b></div>`,
    `<div class="row"><span>Skipped</span><b>${P.length - go.length}</b></div></div>`,
    `<button class="btn" data-act="impGo">${ic('download')} Import ${go.length} transactions</button>`,
  ].join('');
}

/** Step 7: "Import complete" with the totals and the Review / Done buttons. */
function importStepSummary() {
  const r = IMP.result;
  const rows = [
    ['Total transactions detected', r.total],
    ['Successfully imported', r.added],
    ['Duplicates skipped', r.dup],
    ['Need category review', r.review],
    ['Failed', r.fail],
  ]
    .map(([a, v]) => li({ t1: a, rt: '<b>' + v + '</b>', cls: 'noic' }))
    .join('');
  return [
    [
      `<div style="text-align:center;padding:10px 0 16px">`,
      `<span class="ib" style="background:var(--pos);width:64px;height:64px;border-radius:32px;margin:0 auto 10px">${ic('check')}</span>`,
      `<div class="mid2">Import complete</div>`,
      `</div>`,
    ].join(''),
    `<div class="list plain">${rows}</div>`,
    [
      `<div class="g2">`,
      `<button class="btn sec" data-act="impReview">Review imported</button>`,
      `<button class="btn" data-act="impDone">Done</button>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** The body of wizard step `s` (1 to 7). */
function importStepBody(s) {
  if (s == 1) return importStepSelect();
  if (s == 2) return importStepPreview();
  if (s == 3) return importStepMap();
  if (s == 4) return importStepReview();
  if (s == 5) return importStepDuplicates();
  if (s == 6) return importStepConfirm();
  return importStepSummary();
}

SC.import = () => {
  const s = IMP.step;
  return {
    title: 'Import statement',
    right:
      s > 1 && s < 7
        ? `<button class="lnk" style="padding:8px;font-size:16px" data-act="impBack">Back</button>`
        : '',
    body: importProgress(s) + importStepBody(s),
  };
};

A.impPick = d => {
  const f = sampleFiles()[+d.i];
  impLoad({ name: f.name, kind: f.kind }, f.rows, f.acct);
};

/** Rows of the first sheet of an Excel workbook, starting at the header row (the first row with a date and an amount column). */
function excelStatementRows(X, buffer) {
  const wb = X.read(new Uint8Array(buffer), { type: 'array', cellDates: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  let rows = X.utils
    .sheet_to_json(ws, { header: 1, raw: false, defval: '' })
    .map(r => r.map(c => String(c).trim()))
    .filter(r => r.some(Boolean));
  const hi = rows.findIndex(
    r =>
      r.some(c => /date/i.test(c)) && r.some(c => /amount|withdraw|debit|credit|deposit/i.test(c))
  );
  if (hi > 0) rows = rows.slice(hi);
  if (rows.length < 2) throw 0;
  return rows;
}

/** Reads an Excel file (SheetJS is loaded on demand) and starts the wizard with its rows. */
function impReadExcel(f) {
  const rd = new FileReader();
  rd.onload = async () => {
    try {
      const X = await loadXLSX();
      const rows = excelStatementRows(X, rd.result);
      impLoad({ name: f.name, kind: 'csv' }, rows, S.accounts[0]?.id || 'cash');
    } catch (e) {
      ask(
        'Couldn’t read this Excel file',
        'Make sure it has a header row with Date, Description and Amount columns.',
        'OK',
        false,
        ''
      );
    }
  };
  rd.readAsArrayBuffer(f);
}

/** Reads a CSV / text file and starts the wizard with its rows. */
function impReadCsv(f) {
  const rd = new FileReader();
  rd.onload = () => {
    const rows = parseCSV(String(rd.result));
    if (rows.length < 2) {
      ask(
        'Couldn’t read this file',
        'It doesn’t look like a CSV with a header row and transactions.',
        'OK',
        false,
        ''
      );
      return;
    }
    impLoad(
      { name: f.name, kind: 'csv' },
      rows,
      S.accounts.find(a => a.id == 'hdfc') ? 'hdfc' : S.accounts[0]?.id || 'cash'
    );
  };
  rd.readAsText(f);
}

I.impFile = el => {
  const f = el.files[0];
  if (!f) return;
  if (f.size > 5e6) {
    toast('File is larger than 5 MB', null, 'x');
    return;
  }
  if (/\.pdf$/i.test(f.name)) {
    impPdf(f);
    return;
  }
  if (/\.xlsx?$/i.test(f.name)) {
    impReadExcel(f);
    return;
  }
  impReadCsv(f);
};

/** Starts the wizard at the preview step with the parsed rows of a chosen file. */
function impLoad(file, rows, acct) {
  const h = hash(JSON.stringify(rows));
  IMP = {
    step: 2,
    file: { ...file, hash: h },
    rows,
    acct,
    map: guessMap(rows[0]),
    seen: S.files.find(x => x.hash == h),
  };
  rr();
}

/** Recomputes a row's fingerprint and duplicate status after it was edited. */
function impStat(row) {
  const { acct, date, type, mer, ref } = row;
  const fp = ref ? 'ref:' + ref : 'fp:' + hash([acct, date, row.amt, type, normMer(mer)].join('|'));
  row.fp = fp;
  impClassify(row, fp, type);
}

A.impDel = d => {
  const i = IMP.parsed.findIndex(x => x.i == +d.i);
  if (i < 0) return;
  const r = IMP.parsed.splice(i, 1)[0];
  rr();
  toast(
    'Removed from this import',
    () => {
      IMP.parsed.splice(i, 0, r);
      rr();
    },
    'trash-2'
  );
};

/** Sheet body for editing one import row: caption, amount, date, type and category. */
function impEditBody(r) {
  const typeOptions = [
    `<option value="expense" ${r.type == 'expense' ? 'selected' : ''}>Money out</option>`,
    `<option value="income" ${r.type == 'income' ? 'selected' : ''}>Money in</option>`,
  ].join('');
  return [
    [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<label>`,
      `<span>Caption</span>`,
      `<input class="inp" id="ie_m" value="${esc(r.mer)}" maxlength="120">`,
      `</label>`,
    ].join(''),
    [
      `<div class="fl">`,
      `<label>`,
      `<span>Amount (₹)</span>`,
      `<input class="inp" id="ie_a" type="number" inputmode="decimal" min="0" step="0.01" value="${r.amt}">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Date</span>`,
      `<input class="inp" id="ie_d" type="date" value="${r.date}" max="${addD(TD, 365)}">`,
      `</label>`,
      `</div>`,
    ].join(''),
    [
      `<div class="fl">`,
      `<label>`,
      `<span>Type</span>`,
      `<select class="inp" id="ie_t">${typeOptions}</select>`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Category</span>`,
      `<select class="inp" id="ie_c">${impCatOptions(r)}</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
    `<p class="hint">The original statement text is kept: ${esc(r.cap || '')}</p>`,
  ].join('');
}

A.impEdit = d => {
  const r = IMP.parsed.find(x => x.i == +d.i);
  if (!r) return;
  sheet({
    title: 'Edit transaction',
    ok: 'Save',
    body: impEditBody(r),
    mount(sb) {
      const t = sb.querySelector('#ie_t');
      const c = sb.querySelector('#ie_c');
      if (t && c)
        t.onchange = () => {
          const L = t.value == 'income' ? INCCATS : EXPCATS;
          c.innerHTML = L.map(x => `<option>${x}</option>`).join('');
        };
    },
    onOk(sb) {
      const mer = fv(sb, '#ie_m').trim();
      const amt = Math.round(+fv(sb, '#ie_a'));
      const date = fv(sb, '#ie_d');
      const type = fv(sb, '#ie_t');
      const cat = fv(sb, '#ie_c');
      const e = txErr({ type, amt, date, mer });
      if (e) return ferr(sb, e);
      Object.assign(r, {
        mer,
        amt,
        date,
        type,
        cat,
        ok: true,
        err: '',
        review: false,
        by: 'Edited by you',
      });
      impStat(r);
      rr();
    },
  });
};

A.impBack = () => {
  IMP.step = Math.max(1, IMP.step - 1);
  rr();
};

I.impMap = el => {
  IMP.map[el.dataset.k] = +el.value;
};

I.impAcct = el => {
  IMP.acct = el.value;
};

I.impCat = el => {
  const r = IMP.parsed.find(x => x.i == +el.dataset.i);
  r.cat = el.value;
  r.review = false;
  r.by = 'Chosen by you';
  el.style.color = 'var(--acc)';
};

A.impInc = (d, el) => {
  IMP.parsed.find(x => x.i == +d.i).inc = el.checked;
};

A.impNext = () => {
  if (IMP.step == 3) {
    const m = IMP.map;
    if (m.date < 0 || m.desc < 0 || (m.amt < 0 && m.wd < 0 && m.dep < 0)) {
      const e = STAGE.querySelector('.err');
      e.textContent = 'Choose the date, description and amount columns.';
      e.style.display = 'block';
      return;
    }
    IMP.parsed = impParse();
  }
  IMP.step++;
  rr();
};

/** The ledger entry saved for one import row. */
function importedTxn(r) {
  return {
    id: uid('t'),
    type: r.type,
    amt: r.amt,
    mer: r.mer,
    cat: r.cat,
    sub: r.sub || autoSub(r.mer, r.cat),
    acct: IMP.acct,
    to: '',
    method: r.method,
    date: r.date,
    time: '12:00',
    tags: r.review ? ['review'] : [],
    note: 'Imported from ' + IMP.file.name,
    ref: r.ref,
    src: 'import',
    fp: r.fp,
    cap: r.cap || '',
  };
}

A.impGo = () => {
  const P = IMP.parsed;
  const go = P.filter(r => r.inc && !txErr({ type: r.type, amt: r.amt, date: r.date, mer: r.mer }));
  const ids = [];
  go.forEach(r => {
    const t = importedTxn(r);
    S.txns.push(t);
    ids.push(t.id);
  });
  S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  IMP.result = {
    total: P.length,
    added: go.length,
    dup: P.filter(r => r.st == 'dup' || (r.st == 'maybe' && !r.inc)).length,
    review: go.filter(r => r.review).length,
    fail: P.filter(r => r.st == 'fail').length,
    ids,
  };
  S.files.unshift({
    name: IMP.file.name,
    hash: IMP.file.hash,
    at: TD,
    added: go.length,
    dup: IMP.result.dup,
  });
  audit(
    'Imported statement',
    IMP.file.name + ': ' + go.length + ' added, ' + IMP.result.dup + ' duplicates skipped'
  );
  save();
  IMP.step = 7;
  rr();
};

A.impReview = () => {
  TXF = {
    q: '',
    type: 'all',
    cats: [],
    meths: [],
    accts: [],
    sort: 'new',
    from: '',
    to: '',
    lim: 60,
  };
  TXF.q = 'Imported from';
  IMP = { step: 1 };
  goTab('txns', 'txns');
};

A.impDone = () => {
  IMP = { step: 1 };
  back();
};

A.import = () => go('import');

ONGO.import = () => {
  if (IMP.step == 7) IMP = { step: 1 };
};
