/**
 * Backup screen
 *
 * Export an encrypted or plain backup, choose a file to restore.
 */

/** Tip about keeping backups in a Files folder (a web app cannot create the folder itself). */
function backupFolderTip() {
  return note(
    'Tip: in the Files app make a folder called <b>Finora</b> (best inside iCloud Drive). Save your first backup there with <b>Save to Files</b>; iOS then opens that folder again next time. A web app can’t choose or create the folder itself.',
    'database-backup'
  );
}

/** Card describing the full backup: what it holds, its size and when it was last made. */
function backupSummaryCard() {
  return [
    [
      `<div class="card">`,
      `<div class="flex" style="gap:12px">`,
      ibx('database-backup', '#3E9B5B'),
      `<div class="grow">`,
      `<b>Full backup</b>`,
    ].join(''),
    [
      `<div`,
      ` class="small sub">Accounts, transactions, salary, investments, budgets, goals, loans, rules and settings</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row small" style="margin-top:8px">`,
      `<span class="sub">Size</span>`,
      `<span>`,
      `${(JSON.stringify(S).length / 1024).toFixed(0)} KB · ${S.txns.length.toLocaleString('en-IN')} transactions</span>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row small">`,
      `<span class="sub">Last backup</span>`,
      `<span class="${bkNeeded() ? 'neg' : ''}">`,
      S.lastBackup ? dlab(S.lastBackup) : 'Never',
      `</span>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Warning that removing the app from the Home Screen deletes its data. */
function backupRemovalWarning() {
  return note(
    '<b>Removing Finora from the Home Screen deletes all its data.</b> iPhone doesn’t warn apps before removal, so keep a recent backup in iCloud Drive or Files.',
    'triangle-alert'
  );
}

/** Tip, backup card and removal warning, one after the other. */
function backupIntro() {
  return backupFolderTip() + backupSummaryCard() + backupRemovalWarning();
}

/** Optional password field for encrypting the backup, with what it does. */
function backupPasswordField() {
  return [
    [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Encrypt with password</span>`,
      `<input type="password" id="bpw" placeholder="Optional" autocomplete="new-password"`,
      ` style="text-align:right">`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<p`,
      ` class="hint">With a password the backup is encrypted with AES-256-GCM before export. Without it, anyone with the file can read your data.</p>`,
    ].join(''),
  ].join('');
}

/** Buttons that export the backup file and the Excel workbook. */
function backupExportButtons() {
  return [
    [
      `<button class="btn" data-act="bkExp">`,
      `${ic('download')} Export backup (.json)</button>`,
      `<div style="height:10px">`,
      `</div>`,
    ].join(''),
    [
      `<button class="btn sec" data-act="expXLS" data-k="everything">`,
      `${ic('file-spreadsheet')} Export everything to Excel</button>`,
      `<div style="height:10px">`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** "Undo last restore" (when there is one to undo) and the "Restore from file" picker. */
function backupRestoreButtons() {
  const prevAt = localStorage.getItem('finora.prevAt');
  const undo = prevAt
    ? [
        `<button class="btn sec" data-act="undoRestore" style="margin-bottom:10px">`,
        `${ic('rotate-ccw')} Undo last restore (${dlab(prevAt)})</button>`,
      ].join('')
    : '';
  return [
    `${undo}`,
    `<label class="btn sec" style="cursor:pointer">`,
    `${ic('upload')} Restore from file<input type="file" accept=".json,application/json" data-ch="bkFile" style="display:none">`,
    `</label>`,
  ].join('');
}

// The CSV exports offered under "Export pieces": report kind and row title.
const BACKUP_CSV_PIECES = [
  ['all', 'Transactions (CSV)'],
  ['salary', 'Salary records (CSV)'],
  ['investment', 'Investments (CSV)'],
  ['budget', 'Budgets (CSV)'],
  ['loan', 'Loans (CSV)'],
];

/** The "Export pieces" heading and list: one CSV per report kind, plus goals as JSON. */
function backupExportPieces() {
  const csv = BACKUP_CSV_PIECES.map(([k, n]) =>
    li({
      icon: ibx('file-spreadsheet', '#3A7BD5'),
      t1: n,
      act: 'expCSV',
      ds: `data-k="${k}"`,
      chev: 1,
    })
  ).join('');
  const goals = li({
    icon: ibx('target', '#A25BD0'),
    t1: 'Goals (JSON)',
    act: 'expGoals',
    chev: 1,
  });
  return `<div class="sh">Export pieces</div><div class="list">${csv}${goals}</div>`;
}

SC.backup = () => ({
  title: 'Backup and restore',
  // The sections are joined with a newline and a space, exactly as the old single template did
  // (the empty last part is the newline and space the old template ended with).
  body: [
    backupIntro(),
    backupPasswordField(),
    backupExportButtons(),
    backupRestoreButtons(),
    backupExportPieces(),
    '',
  ].join('\n '),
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

/** Asks for the password of an encrypted backup and restores it once it decrypts. */
function bkPasswordSheet(o) {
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
}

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
      bkPasswordSheet(o);
      return;
    }
    restore(o);
  };
  rd.readAsText(f);
};
