/**
 * Backup reminder
 *
 * Reminds the owner to back up, because iOS gives no uninstall hook.
 */

function bkDays() {
  return S.lastBackupTs ? Math.floor((Date.now() - S.lastBackupTs) / 864e5) : null;
}

function bkNeeded() {
  return false; /* backup reminders switched off on request; delete this line to bring them back */
  if (!S || !S.txns.length) return false;
  const last = S.lastBackupTs || 0;
  return last == 0 || (S.changedAt || 0) > last;
}

/** Sheet body: how long since the last backup, why it matters, and the Back up now button. */
function backupNudgeBody(days) {
  const when = days == null ? 'You haven’t backed up yet' : 'Last backup was ' + days + ' days ago';
  // The three parts are joined with a newline and a space, exactly as the old single template did.
  return [
    [
      `<div style="text-align:center;margin:6px 0 14px">`,
      `<span class="ib" style="width:60px;height:60px;border-radius:18px;margin:0 auto 10px;background:#c8352c">${ic('triangle-alert')}</span>`,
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
      `${ic('download')} Back up now</button>`,
      `<p class="hint"`,
      ` style="margin-top:10px;text-align:center">Save the file to iCloud Drive or Files. You can restore it any time.</p>`,
    ].join(''),
  ].join('\n ');
}

function backupNudge(force) {
  if (LOCKED || SHEETS.length || !S) return;
  if (!force && !bkNeeded()) return;
  const d = bkDays();
  sheet({
    title: 'Back up your data',
    cancel: 'Later',
    body: backupNudgeBody(d),
    mount(sb, ov) {
      sb.querySelector('[data-x=bk]').onclick = () => {
        closeSheet(ov);
        goTab('more', 'backup');
      };
    },
  });
}

A.bkNow = () => backupNudge(true);
