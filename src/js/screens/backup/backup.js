/**
 * Backup screen
 *
 * Export an encrypted or plain backup, choose a file to restore.
 */

/** Tip about keeping backups in a Files folder (a web app cannot create the folder itself). */
function backupFolderTip() {
    return noteBox(
        'Tip: in the Files app make a folder called <b>Finora</b> (best inside iCloud Drive). Save your first backup there with <b>Save to Files</b>; iOS then opens that folder again next time. A web app can’t choose or create the folder itself.',
        'database-backup',
    );
}

/** Card describing the full backup: what it holds, its size and when it was last made. */
function backupSummaryCard() {
    return [
        [
            `<div class="card">`,
            `<div class="flex" style="gap:12px">`,
            actionChip('database-backup', '#3E9B5B'),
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
            `${(JSON.stringify(appState).length / 1024).toFixed(0)} KB · ${appState.txns.length.toLocaleString('en-IN')} transactions</span>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row small">`,
            `<span class="sub">Last backup</span>`,
            `<span class="${isBackupNeeded() ? 'neg' : ''}">`,
            appState.lastBackup ? dateLabel(appState.lastBackup) : 'Never',
            `</span>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Warning that removing the app from the Home Screen deletes its data. */
function backupRemovalWarning() {
    return noteBox(
        '<b>Removing Finora from the Home Screen deletes all its data.</b> iPhone doesn’t warn apps before removal, so keep a recent backup in iCloud Drive or Files.',
        'triangle-alert',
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
            `${iconSvg('download')} Export backup (.json)</button>`,
            `<div style="height:10px">`,
            `</div>`,
        ].join(''),
        [
            `<button class="btn sec" data-act="expXLS" data-k="everything">`,
            `${iconSvg('file-spreadsheet')} Export everything to Excel</button>`,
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
              `${iconSvg('rotate-ccw')} Undo last restore (${dateLabel(prevAt)})</button>`,
          ].join('')
        : '';
    return [
        `${undo}`,
        `<label class="btn sec" style="cursor:pointer">`,
        `${iconSvg('upload')} Restore from file<input type="file" accept=".json,application/json" data-ch="bkFile" style="display:none">`,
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
        listItem({
            icon: actionChip('file-spreadsheet', '#3A7BD5'),
            t1: n,
            act: 'expCSV',
            ds: `data-k="${k}"`,
            chev: 1,
        }),
    ).join('');
    const goals = listItem({
        icon: actionChip('target', '#A25BD0'),
        t1: 'Goals (JSON)',
        act: 'expGoals',
        chev: 1,
    });
    return `<div class="sh">Export pieces</div><div class="list">${csv}${goals}</div>`;
}

screens.backup = () => ({
    title: 'Backup and restore',
    // The sections are joined with a newline and a space, exactly as the old single template did
    // (the empty last part is the newline and space the old template ended with).
    body: [
        backupIntro(),
        backupPasswordField(),
        backupExportButtons(),
        backupRestoreButtons(),
        backupSnapshotsRow(),
        backupExportPieces(),
        '',
    ].join('\n '),
});

actions.bkExp = async () => {
    const pw = document.getElementById('bpw').value;
    const state = await stateWithReceiptPhotos();
    const raw = JSON.stringify({ finora: 'backup', v: 1, at: TODAY_KEY, state });
    let out = raw;
    if (pw) {
        if (pw.length < 6) {
            toast('Use at least 6 characters', null, 'x');
            return;
        }
        try {
            out = await encryptBackup(raw, pw);
        } catch (error) {
            toast('Encryption isn’t available here', null, 'x');
            return;
        }
    }
    const ok = await saveFile('finora-backup-' + TODAY_KEY + '.json', out, 'application/json');
    if (ok === false) return;
    appState.lastBackup = TODAY_KEY;
    appState.lastBackupTs = Date.now();
    logAudit('Exported backup', pw ? 'encrypted' : 'unencrypted');
    saveState();
    appState.lastBackupTs = Math.max(appState.lastBackupTs, appState.changedAt);
    saveState();
    rerender();
};

actions.expGoals = () =>
    saveFile(
        'finora-goals-' + TODAY_KEY + '.json',
        JSON.stringify(appState.goals.map(goalInfo), null, 1),
        'application/json',
    );

/** Asks for the password of an encrypted backup and restores it once it decrypts. */
function backupPasswordSheet(o) {
    sheet({
        title: 'Backup password',
        ok: 'Unlock',
        body: '<div class="err" style="display:none"></div><input type="password" id="rpw" class="inp box" placeholder="Password" autofocus>',
        onOk(sheetBody) {
            decryptBackup(o, fieldValue(sheetBody, '#rpw'))
                .then((t) => {
                    closeSheet();
                    restore(JSON.parse(t));
                })
                .catch(() => showFormError(sheetBody, 'Wrong password, or the file is damaged.'));
            return false;
        },
    });
}

fieldHandlers.bkFile = (element) => {
    const f = element.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = async () => {
        let o;
        try {
            o = JSON.parse(String(rd.result));
        } catch (error) {
            confirmDialog('Not a Finora backup', 'The file isn’t valid JSON.', 'OK', false, '');
            return;
        }
        if (o.finora === 'encrypted-backup') {
            backupPasswordSheet(o);
            return;
        }
        restore(o);
    };
    rd.readAsText(f);
};
