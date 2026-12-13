/**
 * Statement import wizard
 *
 * Pick file, map columns, review and edit every row, then save (idempotent re-import).
 */

let IMP = { step: 1 };

function sampleFiles() {
  const lm = addM(CURM, -1);
  const pt = S.txns
    .filter(
      t =>
        t.src != 'import' &&
        t.src != 'sms' &&
        mkOf(t.date) == lm &&
        t.acct == 'hdfc' &&
        (t.method == 'Paytm' || t.method == 'UPI') &&
        t.ref
    )
    .slice(0, 12);
  const f = s => {
    const d = pd(s);
    return pad(d.getDate()) + ' ' + MN[d.getMonth()] + ' ' + d.getFullYear();
  };
  const extra = [
    ['Rahul K', 650, '634700112233', 6],
    ['Chaayos', 240, '634700112234', 9],
    ['Blinkit', 1186, '634700112235', 14],
    ['Apollo Pharmacy', 412, '634700112236', 21],
  ];
  const prow = [
    ['Date', 'Time', 'Transaction Details', 'UPI Ref No.', 'Amount', 'Status'],
    ...pt.map(t => [f(t.date), t.time, 'Paid to ' + t.mer, t.ref, '- Rs.' + t.amt, 'Success']),
    ...extra.map(([m, a, r, d]) => [
      f(dayK(lm, d)),
      '19:2' + (d % 10),
      'Paid to ' + m,
      r,
      '- Rs.' + a,
      'Success',
    ]),
    [f(dayK(lm, 17)), '11:05', 'Paid to Local Store', '634700112299', '- Rs.—', 'Failed'],
  ];
  const ht = S.txns
    .filter(
      t =>
        t.src != 'import' &&
        t.src != 'sms' &&
        mkOf(t.date) == lm &&
        (t.acct == 'hdfc' || t.to == 'hdfc')
    )
    .slice()
    .reverse();
  const hf = s => {
    const d = pd(s);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + String(d.getFullYear()).slice(2);
  };
  const hrow = [
    ['Date', 'Narration', 'Chq./Ref.No.', 'Withdrawal Amt.', 'Deposit Amt.'],
    ...ht.map(t => {
      const inc = t.type == 'income' || t.to == 'hdfc';
      return [
        hf(t.date),
        t.mer,
        t.ref || '',
        inc ? '' : t.amt.toFixed(2),
        inc ? t.amt.toFixed(2) : '',
      ];
    }),
    [hf(dayK(lm, 25)), 'SMS alert charges', '', '17.70', ''],
    [hf(dayK(lm, 26)), 'NEFT from Priya Sharma · rent share', '', '', '8000.00'],
    [hf(dayK(lm, 27)), 'Swiggy Instamart', '', '538.00', ''],
  ];
  const ct = S.txns
    .filter(
      t =>
        t.src != 'import' &&
        t.src != 'sms' &&
        mkOf(t.date) == lm &&
        (t.acct == 'icicicc' || t.to == 'icicicc')
    )
    .slice()
    .reverse();
  const crow = [
    ['Transaction Date', 'Details', 'Reference Number', 'Amount (INR)', 'Type'],
    ...ct.map(t => [
      f(t.date),
      t.mer,
      '',
      t.amt.toFixed(2),
      t.to == 'icicicc' || t.type == 'income' ? 'CR' : 'DR',
    ]),
    [f(dayK(lm, 22)), 'Zomato', '', '486.00', 'DR'],
    [f(dayK(lm, 24)), 'Uber India', '', '312.00', 'DR'],
  ];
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

SC.import = () => {
  const s = IMP.step;
  const names = [
    'Select file',
    'Preview',
    'Map columns',
    'Review & edit',
    'Check duplicates',
    'Confirm',
    'Summary',
  ];
  let b =
    [
      `<div class="steps">`,
      names.map((_, i) => `<i class="${i < s ? 'on' : ''}"></i>`).join(''),
      `</div>`,
      `<div class="small sub" style="margin:-6px 0 12px">Step ${s} of 7 · ${names[s - 1]}`,
      `</div>`,
    ].join('') + (IMP.info && s < 7 ? note(IMP.info, 'file-text') : '');
  if (s == 1) {
    const sf = isDemo() ? sampleFiles() : [];
    b += [
      `<div class="list">`,
      sf
        .map((f, i) =>
          li({
            icon: ibx(
              f.kind == 'pdf' ? 'file-text' : f.kind == 'card' ? 'credit-card' : 'file-spreadsheet',
              f.kind == 'pdf' ? '#00b9f1' : f.kind == 'card' ? '#232f3e' : '#1b3a6b'
            ),
            t1: esc(f.name),
            t2:
              f.desc +
              (S.files.some(x => x.hash == hash(JSON.stringify(f.rows)))
                ? ' · imported before'
                : ''),
            act: 'impPick',
            ds: `data-i="${i}"`,
            chev: 1,
          })
        )
        .join(''),
      `</div>\n  <label class="drop" style="display:block">`,
      ic('upload'),
      `<div style="font-weight:600;color:var(--ink);margin-top:6px">Upload your own file</div>`,
      `<div class="small">Excel (.xlsx, .xls) or CSV from your bank, card or UPI app</div>`,
      `<input type="file" accept=".csv,text/csv,.txt,.xlsx,.xls,.pdf" data-ch="impFile"`,
      ` style="display:none">`,
      `</label>\n  `,
      note(
        isDemo()
          ? 'PDF statements are read with Apple’s PDFKit in the iPhone app (including password-protected ones). In this preview, use the sample PDF or upload a CSV. Files are processed only on your device.'
          : 'Upload a CSV, Excel or PDF statement from your bank, card or UPI app. A password-protected PDF will ask for its password. Files are read only on your device.',
        'file-lock'
      ),
      `\n  <div class="sh">`,
      `<span>Import history</span>`,
      `<span>${S.files.length}</span>`,
      `</div>`,
      `<div class="list">`,
      S.files.length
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
        : empty('file', 'No imports yet'),
      `</div>`,
    ].join('');
  } else if (s == 2) {
    const r = IMP.rows;
    b += [
      `<div class="card">`,
      `<b>${esc(IMP.file.name)}</b>`,
      `<div class="small sub">`,
      `${r.length - 1} rows found`,
      IMP.seen
        ? [
            ` · <span class="warn">This file was imported on ${dlab(IMP.seen.at)}. Re-importing won’t add duplicates.</span>`,
          ].join('')
        : '',
      `</div>`,
      `</div>`,
      `<div class="card" style="padding:6px 10px;overflow-x:auto">`,
      `<table class="tb" style="font-size:11.5px">`,
      `<thead>`,
      `<tr>`,
      r[0].map(h => `<th style="text-align:left">${esc(h)}</th>`).join(''),
      `</tr>`,
      `</thead>`,
      `<tbody>`,
      r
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
        .join(''),
      `</tbody>`,
      `</table>`,
      r.length > 9
        ? `<div class="tiny sub" style="padding:6px 0">…and ${r.length - 9} more</div>`
        : '',
      `</div>`,
      `<button class="btn" data-act="impNext">Continue</button>`,
    ].join('');
  } else if (s == 3) {
    const h = IMP.rows[0];
    const mp = IMP.map;
    const sel = (k, l, opt) =>
      [
        `<label>`,
        `<span>${l}</span>`,
        `<select data-ch="impMap" data-k="${k}">`,
        `<option value="-1">${opt ? 'Not used' : 'Choose'}</option>`,
        h
          .map((x, i) => `<option value="${i}" ${mp[k] == i ? 'selected' : ''}>${esc(x)}</option>`)
          .join(''),
        `</select>`,
        `</label>`,
      ].join('');
    b += [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Account</span>`,
      `<select data-ch="impAcct">${acctOpts(IMP.acct)}</select>`,
      `</label>`,
      `</div>`,
      `<div class="fl">`,
      `${sel('date', 'Date')}${sel('desc', 'Description')}${sel('ref', 'Reference', 1)}`,
      `</div>`,
      `<div class="fl">`,
      `${sel('amt', 'Amount (±)', 1)}${sel('wd', 'Withdrawal', 1)}${sel('dep', 'Deposit', 1)}`,
      `</div>`,
      `</div>`,
      `<p`,
      ` class="hint">Use either one signed Amount column, or separate Withdrawal and Deposit columns. Columns were matched automatically; check them.</p>`,
      `<div class="err" style="display:none">`,
      `</div>`,
      `<button class="btn" data-act="impNext">Continue</button>`,
    ].join('');
  } else if (s == 4) {
    const P = IMP.parsed.filter(r => r.ok);
    const rv = P.filter(r => r.review).length;
    b += [
      rv ? note(rv + ' rows need a category — they’re marked below. ', 'tag') : '',
      P.length ? '' : empty('inbox', 'Nothing left to import', 'You removed every row.'),
      `<div class="list">`,
      P.map(r =>
        [
          `<div class="li">`,
          `<span>${ib(r.cat)}</span>`,
          `<div class="mid">`,
          `<div class="t1">${esc(r.mer)}</div>`,
          `<div class="t2">`,
          `${dshort(r.date)} · ${r.type == 'income' ? '+' : '−'}${M(r.amt, { show: true })} · ${esc(r.by)}`,
          `</div>`,
          `<div class="t2" style="margin-top:4px;display:flex;gap:16px">`,
          `<a data-act="impEdit" data-i="${r.i}" style="color:var(--acc);font-weight:600">Edit</a>`,
          `<a data-act="impDel" data-i="${r.i}" style="color:var(--neg);font-weight:600">Delete</a>`,
          `</div>`,
          `</div>`,
          `<select class="inp" style="width:130px;font-size:14px;color:${r.review ? 'var(--warn)' : 'var(--acc)'};direction:rtl" data-ch="impCat" data-i="${r.i}" aria-label="Category">`,
          (r.type == 'income' ? INCCATS : EXPCATS)
            .map(c => `<option ${c == r.cat ? 'selected' : ''}>${c}</option>`)
            .join(''),
          `</select>`,
          `</div>`,
        ].join('')
      ).join(''),
      `</div>`,
      `<button class="btn" data-act="impNext">Check for duplicates</button>`,
    ].join('');
  } else if (s == 5) {
    const P = IMP.parsed;
    const c = { new: 0, dup: 0, maybe: 0, fail: 0 };
    P.forEach(r => c[r.st]++);
    b += [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">New</div>`,
      `<div class="v pos">${c.new}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Already in Finora</div>`,
      `<div class="v">${c.dup}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Possible duplicates</div>`,
      `<div class="v warn">${c.maybe}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Can’t import</div>`,
      `<div class="v neg">${c.fail}</div>`,
      `</div>`,
      `</div>\n  <p class="hint"`,
      ` style="margin-top:10px">Matched by UPI/bank reference first, then by a fingerprint of account, date, amount, type and merchant. Exact matches are always skipped, so importing the same file twice never changes your totals.</p>\n  `,
      ['maybe', 'dup', 'fail']
        .map(k =>
          P.filter(r => r.st == k).length
            ? [
                `<div class="sh">`,
                `${{ maybe: 'Possible duplicates — your call', dup: 'Skipped: already recorded', fail: 'Can’t import' }[k]}`,
                `</div>`,
                `<div class="list">`,
                P.filter(r => r.st == k)
                  .map(r =>
                    [
                      `<div class="li noic">`,
                      `<div class="mid">`,
                      `<div class="t1">`,
                      `${esc(r.mer || '(blank)')} · `,
                      `${isFinite(r.amt) && r.amt ? M(r.amt, { show: true }) : '—'}`,
                      `</div>`,
                      `<div class="t2">`,
                      r.date ? dshort(r.date) : '?',
                      r.match
                        ? ' · matches ' + esc(r.match.mer) + ' on ' + dshort(r.match.date)
                        : '',
                      `${r.err ? ' · ' + r.err : ''}${r.ref ? ' · ref ' + r.ref : ''}`,
                      `</div>`,
                      `</div>`,
                      k == 'maybe'
                        ? [
                            `<span class="tg">`,
                            `<input type="checkbox" data-act="impInc" data-i="${r.i}" ${r.inc ? 'checked' : ''} aria-label="Import anyway">`,
                            `<i>`,
                            `</i>`,
                            `</span>`,
                          ].join('')
                        : '',
                      `</div>`,
                    ].join('')
                  )
                  .join(''),
                `</div>`,
              ].join('')
            : ''
        )
        .join(''),
      `<button class="btn" data-act="impNext">Continue</button>`,
    ].join('');
  } else if (s == 6) {
    const P = IMP.parsed;
    const go = P.filter(r => r.inc);
    b += [
      `<div class="card">`,
      `<div class="row">`,
      `<span>File</span>`,
      `<b style="text-align:right">${esc(IMP.file.name)}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>Into account</span>`,
      `<b>${esc(acctName(IMP.acct))}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>Transactions to add</span>`,
      `<b>${go.length}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>Money out</span>`,
      `<b class="num">`,
      `${M(
        sum(
          go.filter(r => r.type == 'expense'),
          r => r.amt
        ),
        { show: true }
      )}`,
      `</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>Money in</span>`,
      `<b class="num pos">`,
      `${M(
        sum(
          go.filter(r => r.type == 'income'),
          r => r.amt
        ),
        { show: true }
      )}`,
      `</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>Skipped</span>`,
      `<b>${P.length - go.length}</b>`,
      `</div>`,
      `</div>`,
      `<button class="btn" data-act="impGo">`,
      `${ic('download')} Import ${go.length} transactions</button>`,
    ].join('');
  } else {
    const r = IMP.result;
    b += [
      `<div style="text-align:center;padding:10px 0 16px">`,
      `<span class="ib" style="background:var(--pos);width:64px;height:64px;border-radius:32px;margin:0 auto 10px">${ic('check')}</span>`,
      `<div class="mid2">Import complete</div>`,
      `</div>`,
      `<div class="list plain">`,
      [
        ['Total transactions detected', r.total],
        ['Successfully imported', r.added],
        ['Duplicates skipped', r.dup],
        ['Need category review', r.review],
        ['Failed', r.fail],
      ]
        .map(([a, v]) => li({ t1: a, rt: '<b>' + v + '</b>', cls: 'noic' }))
        .join(''),
      `</div>`,
      `<div class="g2">`,
      `<button class="btn sec" data-act="impReview">Review imported</button>`,
      `<button class="btn" data-act="impDone">Done</button>`,
      `</div>`,
    ].join('');
  }
  return {
    title: 'Import statement',
    right:
      s > 1 && s < 7
        ? `<button class="lnk" style="padding:8px;font-size:16px" data-act="impBack">Back</button>`
        : '',
    body: b,
  };
};

A.impPick = d => {
  const f = sampleFiles()[+d.i];
  impLoad({ name: f.name, kind: f.kind }, f.rows, f.acct);
};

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
    const rd = new FileReader();
    rd.onload = async () => {
      try {
        const X = await loadXLSX();
        const wb = X.read(new Uint8Array(rd.result), { type: 'array', cellDates: false });
        const ws = wb.Sheets[wb.SheetNames[0]];
        let rows = X.utils
          .sheet_to_json(ws, { header: 1, raw: false, defval: '' })
          .map(r => r.map(c => String(c).trim()))
          .filter(r => r.some(Boolean));
        const hi = rows.findIndex(
          r =>
            r.some(c => /date/i.test(c)) &&
            r.some(c => /amount|withdraw|debit|credit|deposit/i.test(c))
        );
        if (hi > 0) rows = rows.slice(hi);
        if (rows.length < 2) throw 0;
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
    return;
  }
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
};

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

function impStat(row) {
  const { acct, date, type, mer, ref } = row;
  const fp = ref ? 'ref:' + ref : 'fp:' + hash([acct, date, row.amt, type, normMer(mer)].join('|'));
  row.fp = fp;
  const exact =
    S.txns.find(t => t.fp == fp) ||
    (!ref &&
      S.txns.find(
        t =>
          (t.acct == acct || t.to == acct) &&
          t.amt == row.amt &&
          t.date == date &&
          normMer(t.mer) == normMer(mer)
      ));
  const fd = !exact && findDup({ type, amt: row.amt, date, acct, to: '', mer, ref });
  const fuzzy = fd && fd.tx;
  row.st = exact ? 'dup' : fuzzy ? 'maybe' : 'new';
  row.match = exact || fuzzy;
  row.inc = row.st == 'new';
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

A.impEdit = d => {
  const r = IMP.parsed.find(x => x.i == +d.i);
  if (!r) return;
  sheet({
    title: 'Edit transaction',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<label>`,
      `<span>Caption</span>`,
      `<input class="inp" id="ie_m" value="${esc(r.mer)}" maxlength="120">`,
      `</label>`,
      `<div class="fl">`,
      `<label>`,
      `<span>Amount (₹)</span>`,
      `<input class="inp" id="ie_a" type="number" inputmode="decimal" min="0" step="0.01" value="${r.amt}">`,
      `</label>`,
      `<label>`,
      `<span>Date</span>`,
      `<input class="inp" id="ie_d" type="date" value="${r.date}" max="${addD(TD, 365)}">`,
      `</label>`,
      `</div>`,
      `<div class="fl">`,
      `<label>`,
      `<span>Type</span>`,
      `<select class="inp" id="ie_t">`,
      `<option value="expense" ${r.type == 'expense' ? 'selected' : ''}>Money out</option>`,
      `<option value="income" ${r.type == 'income' ? 'selected' : ''}>Money in</option>`,
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Category</span>`,
      `<select class="inp" id="ie_c">`,
      (r.type == 'income' ? INCCATS : EXPCATS)
        .map(c => `<option ${c == r.cat ? 'selected' : ''}>${c}</option>`)
        .join(''),
      `</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
      `<p class="hint">The original statement text is kept: ${esc(r.cap || '')}`,
      `</p>`,
    ].join(''),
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
  if (
    IMP.step == 2 &&
    IMP.map.date >= 0 &&
    IMP.map.desc >= 0 &&
    (IMP.map.amt >= 0 || IMP.map.wd >= 0)
  ) {
  }
  IMP.step++;
  rr();
};

A.impGo = () => {
  const P = IMP.parsed;
  const go = P.filter(r => r.inc && !txErr({ type: r.type, amt: r.amt, date: r.date, mer: r.mer }));
  const ids = [];
  go.forEach(r => {
    const t = {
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
