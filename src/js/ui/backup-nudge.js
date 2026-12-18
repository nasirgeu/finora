/**
 * Backup reminder
 *
 * Reminds the owner to back up, because iOS gives no uninstall hook.
 */

function daysSinceBackup() {
    return appState.lastBackupTs ? Math.floor((Date.now() - appState.lastBackupTs) / 864e5) : null;
}

function isBackupNeeded() {
    return false; /* backup reminders switched off on request; delete this line to bring them back */
    if (!appState || !appState.txns.length) return false;
    const last = appState.lastBackupTs || 0;
    return last == 0 || (appState.changedAt || 0) > last;
}

/** Sheet body: how long since the last backup, why it matters, and the Back up now button. */
function backupNudgeBody(days) {
    const when =
        days == null ? 'You haven’t backed up yet' : 'Last backup was ' + days + ' days ago';
    // The three parts are joined with a newline and a space, exactly as the old single template did.
    return [
        [
            `<div style="text-align:center;margin:6px 0 14px">`,
            `<span class="ib" style="width:60px;height:60px;border-radius:18px;margin:0 auto 10px;background:#c8352c">${iconSvg('triangle-alert')}</span>`,
            `<div class="mid2">${when}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="card small" style="line-height:1.55">`,
            `<b>Your data lives only inside this app on this iPhone.</b>`,
            `<br>If you remove Finora from the Home Screen, change phones, or clear Safari data, everything in it is deleted for good. iPhone doesn’t give apps a warning before removal, so back up regularly.</div>`,
        ].join(''),
        [
            `<button class="btn" data-x="bk" style="margin-top:4px">`,
            `${iconSvg('download')} Back up now</button>`,
            `<p class="hint"`,
            ` style="margin-top:10px;text-align:center">Save the file to iCloud Drive or Files. You can restore it any time.</p>`,
        ].join(''),
    ].join('\n ');
}

function backupNudge(force) {
    if (appLocked || openSheets.length || !appState) return;
    if (!force && !isBackupNeeded()) return;
    const d = daysSinceBackup();
    sheet({
        title: 'Back up your data',
        cancel: 'Later',
        body: backupNudgeBody(d),
        mount(sheetBody, overlay) {
            sheetBody.querySelector('[data-x=bk]').onclick = () => {
                closeSheet(overlay);
                goToTab('more', 'backup');
            };
        },
    });
}

actions.bkNow = () => backupNudge(true);
