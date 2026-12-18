/**
 * Import wizard screens
 *
 * The wizard state and one render function per step: select, preview, map columns, review,
 * duplicates, confirm and summary.
 */

let importState = { step: 1 };

const IMPORT_STEP_NAMES = [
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
    const dots = IMPORT_STEP_NAMES.map((_, i) => `<i class="${i < s ? 'on' : ''}"></i>`).join('');
    return (
        [
            `<div class="steps">${dots}</div>`,
            `<div class="small sub" style="margin:-6px 0 12px">Step ${s} of 7 · ${IMPORT_STEP_NAMES[s - 1]}`,
            `</div>`,
        ].join('') + (importState.info && s < 7 ? noteBox(importState.info, 'file-text') : '')
    );
}

/** Icon and colour of a sample file row. */
function sampleFileIcon(kind) {
    if (kind === 'pdf') return ['file-text', '#00b9f1'];
    if (kind === 'card') return ['credit-card', '#232f3e'];
    return ['file-spreadsheet', '#1b3a6b'];
}

/** One sample file row (demo mode); marked when the same rows were imported before. */
function importSampleRow(f, i) {
    const [icon, color] = sampleFileIcon(f.kind);
    const before = appState.files.some(
        (importedFile) => importedFile.hash == hashString(JSON.stringify(f.rows)),
    )
        ? ' · imported before'
        : '';
    return listItem({
        icon: actionChip(icon, color),
        t1: escapeHtml(f.name),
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
            iconSvg('upload'),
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
    return noteBox(
        isDemo()
            ? 'PDF statements are read with Apple’s PDFKit in the iPhone app (including password-protected ones). In this preview, use the sample PDF or upload a CSV. Files are processed only on your device.'
            : 'Upload a CSV, Excel or PDF statement from your bank, card or UPI app. A password-protected PDF will ask for its password. Files are read only on your device.',
        'file-lock',
    );
}

/** Import history: the last 20 files, or an empty state. */
function importHistory() {
    const rows = appState.files.length
        ? appState.files
              .slice(0, 20)
              .map((f) =>
                  listItem({
                      icon: actionChip('file-check', '#16803f'),
                      t1: escapeHtml(f.name),
                      t2:
                          dateLabel(f.at) +
                          ' · ' +
                          f.added +
                          ' added, ' +
                          f.dup +
                          ' duplicates skipped',
                      cls: '',
                  }),
              )
              .join('')
        : emptyView('file', 'No imports yet');
    return [
        `<div class="sh">`,
        `<span>Import history</span>`,
        `<span>${appState.files.length}</span>`,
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
    const seen = importState.seen
        ? [
              ` · <span class="warn">This file was imported on ${dateLabel(importState.seen.at)}. Re-importing won’t add duplicates.</span>`,
          ].join('')
        : '';
    return [
        `<div class="card">`,
        `<b>${escapeHtml(importState.file.name)}</b>`,
        `<div class="small sub">`,
        `${r.length - 1} rows found${seen}`,
        `</div>`,
        `</div>`,
    ].join('');
}

/** Step 2: table of the header and the first 8 rows. */
function importPreviewTable(r) {
    const head = r[0].map((h) => `<th style="text-align:left">${escapeHtml(h)}</th>`).join('');
    const body = r
        .slice(1, 9)
        .map((x) =>
            [
                `<tr>`,
                x
                    .map(
                        (c) =>
                            `<td style="text-align:left;max-width:140px;overflow:hidden;text-overflow:ellipsis">${escapeHtml(c)}</td>`,
                    )
                    .join(''),
                `</tr>`,
            ].join(''),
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
    const r = importState.rows;
    return [
        `${importFileCard(r)}${importPreviewTable(r)}`,
        `<button class="btn" data-act="impNext">Continue</button>`,
    ].join('');
}

/** One column picker of the mapping step; `optional` adds a "Not used" choice instead of "Choose". */
function importMapSelect(h, mp, k, l, optional) {
    const options = h
        .map(
            (x, i) =>
                `<option value="${i}" ${mp[k] == i ? 'selected' : ''}>${escapeHtml(x)}</option>`,
        )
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
    const h = importState.rows[0];
    const mp = importState.map;
    const sel = (k, l, optional) => importMapSelect(h, mp, k, l, optional);
    return [
        [
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Account</span>`,
            `<select data-ch="impAcct">${acctOpts(importState.acct)}</select>`,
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
function importCatOptions(r) {
    return (r.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)
        .map((c) => `<option ${c == r.cat ? 'selected' : ''}>${c}</option>`)
        .join('');
}

/** Step 4: one row to review, with Edit, Delete and a category picker. */
function importReviewRow(transaction) {
    const sign = transaction.type === 'income' ? '+' : '−';
    const links = [
        `<a data-act="impEdit" data-i="${transaction.i}" style="color:var(--acc);font-weight:600">Edit</a>`,
        `<a data-act="impDel" data-i="${transaction.i}" style="color:var(--neg);font-weight:600">Delete</a>`,
    ].join('');
    return [
        `<div class="li"><span>${categoryChip(transaction.cat)}</span><div class="mid"><div class="t1">${escapeHtml(transaction.mer)}</div>`,
        `<div class="t2">${dateLabelShort(transaction.date)} · ${sign}${formatMoney(transaction.amt, { show: true })} · ${escapeHtml(transaction.by)}</div>`,
        `<div class="t2" style="margin-top:4px;display:flex;gap:16px">${links}</div></div>`,
        [
            `<select class="inp" style="width:130px;font-size:14px;color:${transaction.review ? 'var(--warn)' : 'var(--acc)'};direction:rtl" data-ch="impCat" data-i="${transaction.i}" aria-label="Category">`,
            importCatOptions(transaction),
            `</select>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Step 4: review and edit every readable row. */
function importStepReview() {
    const P = importState.parsed.filter((r) => r.ok);
    const rv = P.filter((r) => r.review).length;
    const needCat = rv ? noteBox(rv + ' rows need a category — they’re marked below. ', 'tag') : '';
    const none = P.length
        ? ''
        : emptyView('inbox', 'Nothing left to import', 'You removed every row.');
    return [
        `${needCat}${none}`,
        `<div class="list">${P.map(importReviewRow).join('')}</div>`,
        `<button class="btn" data-act="impNext">Check for duplicates</button>`,
    ].join('');
}

const IMPORT_DUP_GROUP_TITLES = {
    maybe: 'Possible duplicates — your call',
    dup: 'Skipped: already recorded',
    fail: 'Can’t import',
};

/** Step 5: one row of a duplicate / failed group; possible duplicates get an "Import anyway" switch. */
function importDupRow(transaction, k) {
    const amount =
        isFinite(transaction.amt) && transaction.amt
            ? formatMoney(transaction.amt, { show: true })
            : '—';
    const match = transaction.match
        ? ' · matches ' +
          escapeHtml(transaction.match.mer) +
          ' on ' +
          dateLabelShort(transaction.match.date)
        : '';
    const detail = `${transaction.date ? dateLabelShort(transaction.date) : '?'}${match}${transaction.err ? ' · ' + transaction.err : ''}${transaction.ref ? ' · ref ' + transaction.ref : ''}`;
    const anyway =
        k === 'maybe'
            ? [
                  `<span class="tg">`,
                  `<input type="checkbox" data-act="impInc" data-i="${transaction.i}" ${transaction.inc ? 'checked' : ''} aria-label="Import anyway">`,
                  `<i>`,
                  `</i>`,
                  `</span>`,
              ].join('')
            : '';
    return [
        `<div class="li noic">`,
        `<div class="mid">`,
        `<div class="t1">`,
        `${escapeHtml(transaction.mer || '(blank)')} · ${amount}`,
        `</div>`,
        `<div class="t2">${detail}</div>`,
        `</div>`,
        `${anyway}`,
        `</div>`,
    ].join('');
}

/** Step 5: a heading and list for the rows with status `k`, or nothing when there are none. */
function importDupGroup(P, k) {
    if (!P.filter((r) => r.st == k).length) return '';
    const rows = P.filter((r) => r.st == k)
        .map((r) => importDupRow(r, k))
        .join('');
    return `<div class="sh">${IMPORT_DUP_GROUP_TITLES[k]}</div><div class="list">${rows}</div>`;
}

/** Step 5: counts of new, already saved, possible duplicate and unreadable rows. */
function importDupStats(P) {
    const c = { new: 0, dup: 0, maybe: 0, fail: 0 };
    P.forEach((r) => c[r.st]++);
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
    const P = importState.parsed;
    const groups = ['maybe', 'dup', 'fail'].map((k) => importDupGroup(P, k)).join('');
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
    const P = importState.parsed;
    const go = P.filter((r) => r.inc);
    const out = sumBy(
        go.filter((r) => r.type === 'expense'),
        (r) => r.amt,
    );
    const inn = sumBy(
        go.filter((r) => r.type === 'income'),
        (r) => r.amt,
    );
    return [
        [
            `<div class="card">`,
            `<div class="row">`,
            `<span>File</span>`,
            `<b style="text-align:right">${escapeHtml(importState.file.name)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><span>Into account</span><b>${escapeHtml(accountName(importState.acct))}</b></div>`,
        `<div class="row"><span>Transactions to add</span><b>${go.length}</b></div>`,
        `<div class="row"><span>Money out</span><b class="num">${formatMoney(out, { show: true })}</b></div>`,
        `<div class="row"><span>Money in</span><b class="num pos">${formatMoney(inn, { show: true })}</b></div>`,
        `<div class="row"><span>Skipped</span><b>${P.length - go.length}</b></div></div>`,
        `<button class="btn" data-act="impGo">${iconSvg('download')} Import ${go.length} transactions</button>`,
    ].join('');
}

/** Step 7: "Import complete" with the totals and the Review / Done buttons. */
function importStepSummary() {
    const r = importState.result;
    const rows = [
        ['Total transactions detected', r.total],
        ['Successfully imported', r.added],
        ['Duplicates skipped', r.dup],
        ['Need category review', r.review],
        ['Failed', r.fail],
    ]
        .map(([a, v]) => listItem({ t1: a, rt: '<b>' + v + '</b>', cls: 'noic' }))
        .join('');
    return [
        [
            `<div style="text-align:center;padding:10px 0 16px">`,
            `<span class="ib" style="background:var(--pos);width:64px;height:64px;border-radius:32px;margin:0 auto 10px">${iconSvg('check')}</span>`,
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

screens.import = () => {
    const s = importState.step;
    return {
        title: 'Import statement',
        right:
            s > 1 && s < 7
                ? `<button class="lnk" style="padding:8px;font-size:16px" data-act="impBack">Back</button>`
                : '',
        body: importProgress(s) + importStepBody(s),
    };
};

actions.impPick = (dataset) => {
    const f = sampleFiles()[+dataset.i];
    importLoad({ name: f.name, kind: f.kind }, f.rows, f.acct);
};
