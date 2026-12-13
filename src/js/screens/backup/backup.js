/**
 * Backup screen
 *
 * Export an encrypted or plain backup, choose a file to restore.
 */

SC.backup = () => ({
  title: 'Backup and restore',
  body: [
    note(
      'Tip: in the Files app make a folder called <b>Finora</b> (best inside iCloud Drive). Save your first backup there with <b>Save to Files</b>; iOS then opens that folder again next time. A web app can’t choose or create the folder itself.',
      'database-backup'
    ),
    `<div class="card">`,
    `<div class="flex" style="gap:12px">`,
    ibx('database-backup', '#3E9B5B'),
    `<div class="grow">`,
    `<b>Full backup</b>`,
    `<div`,
    ` class="small sub">Accounts, transactions, salary, investments, budgets, goals, loans, rules and settings</div>`,
    `</div>`,
    `</div>`,
    `<div class="row small" style="margin-top:8px">`,
    `<span class="sub">Size</span>`,
    `<span>`,
    `${(JSON.stringify(S).length / 1024).toFixed(0)} KB · ${S.txns.length.toLocaleString('en-IN')} transactions</span>`,
    `</div>`,
    `<div class="row small">`,
    `<span class="sub">Last backup</span>`,
    `<span class="${bkNeeded() ? 'neg' : ''}">`,
    S.lastBackup ? dlab(S.lastBackup) : 'Never',
    `</span>`,
    `</div>`,
    `</div>`,
    note(
      '<b>Removing Finora from the Home Screen deletes all its data.</b> iPhone doesn’t warn apps before removal, so keep a recent backup in iCloud Drive or Files.',
      'triangle-alert'
    ),
    `\n <div class="form">`,
    `<div class="fl">`,
    `<label>`,
    `<span>Encrypt with password</span>`,
    `<input type="password" id="bpw" placeholder="Optional" autocomplete="new-password"`,
    ` style="text-align:right">`,
    `</label>`,
    `</div>`,
    `</div>`,
    `<p`,
    ` class="hint">With a password the backup is encrypted with AES-256-GCM before export. Without it, anyone with the file can read your data.</p>\n <button`,
    ` class="btn" data-act="bkExp">`,
    `${ic('download')} Export backup (.json)</button>`,
    `<div style="height:10px">`,
    `</div>`,
    `<button class="btn sec" data-act="expXLS" data-k="everything">`,
    `${ic('file-spreadsheet')} Export everything to Excel</button>`,
    `<div style="height:10px">`,
    `</div>\n `,
    localStorage.getItem('finora.prevAt')
      ? [
          `<button class="btn sec" data-act="undoRestore" style="margin-bottom:10px">`,
          `${ic('rotate-ccw')} Undo last restore (${dlab(localStorage.getItem('finora.prevAt'))})</button>`,
        ].join('')
      : '',
    `<label class="btn sec" style="cursor:pointer">`,
    `${ic('upload')} Restore from file<input type="file" accept=".json,application/json" data-ch="bkFile" style="display:none">`,
    `</label>\n <div class="sh">Export pieces</div>`,
    `<div class="list">`,
    [
      ['all', 'Transactions (CSV)'],
      ['salary', 'Salary records (CSV)'],
      ['investment', 'Investments (CSV)'],
      ['budget', 'Budgets (CSV)'],
      ['loan', 'Loans (CSV)'],
    ]
      .map(([k, n]) =>
        li({
          icon: ibx('file-spreadsheet', '#3A7BD5'),
          t1: n,
          act: 'expCSV',
          ds: `data-k="${k}"`,
          chev: 1,
        })
      )
      .join(''),
    li({ icon: ibx('target', '#A25BD0'), t1: 'Goals (JSON)', act: 'expGoals', chev: 1 }),
    `</div>\n `,
  ].join(''),
});

A.bkExp = async () => {
  const pw = document.getElementById('bpw').value;
  const raw = JSON.stringify({ finora: 'backup', v: 1, at: TD, state: S });
  let out = raw;
  if (pw) {
    if (pw.length < 6) {
      toast('Use at least 6 characters', null, 'x');
      return;
    }
    try {
      out = await enc(raw, pw);
    } catch (e) {
      toast('Encryption isn’t available here', null, 'x');
      return;
    }
  }
  const ok = await saveFile('finora-backup-' + TD + '.json', out, 'application/json');
  if (ok === false) return;
  S.lastBackup = TD;
  S.lastBackupTs = Date.now();
  audit('Exported backup', pw ? 'encrypted' : 'unencrypted');
  save();
  S.lastBackupTs = Math.max(S.lastBackupTs, S.changedAt);
  save();
  rr();
};

A.expGoals = () =>
  saveFile(
    'finora-goals-' + TD + '.json',
    JSON.stringify(S.goals.map(goalInfo), null, 1),
    'application/json'
  );

I.bkFile = el => {
  const f = el.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = async () => {
    let o;
    try {
      o = JSON.parse(String(rd.result));
    } catch (e) {
      ask('Not a Finora backup', 'The file isn’t valid JSON.', 'OK', false, '');
      return;
    }
    if (o.finora == 'encrypted-backup') {
      sheet({
        title: 'Backup password',
        ok: 'Unlock',
        body: '<div class="err" style="display:none"></div><input type="password" id="rpw" class="inp box" placeholder="Password" autofocus>',
        onOk(sb) {
          dec(o, fv(sb, '#rpw'))
            .then(t => {
              closeSheet();
              restore(JSON.parse(t));
            })
            .catch(() => ferr(sb, 'Wrong password, or the file is damaged.'));
          return false;
        },
      });
      return;
    }
    restore(o);
  };
  rd.readAsText(f);
};
