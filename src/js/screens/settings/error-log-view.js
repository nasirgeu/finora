/**
 * Error log screen
 *
 * The sheet behind Settings › Error log (and behind the "Something didn’t work" notice): the
 * errors recorded by core/error-log.js, newest first, with a button to clear them.
 */

/** One row of the log: when it happened, what went wrong and where. */
function errorLogRow(entry) {
    const when = new Date(entry.at).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });
    const where = entry.where ? ` · ${escapeHtml(entry.where)}` : '';
    return [
        `<div class="li noic">`,
        `<div class="mid">`,
        `<div class="t1" style="white-space:normal;user-select:text">${escapeHtml(entry.message)}</div>`,
        `<div class="t2">${escapeHtml(when)}${where}</div>`,
        `</div>`,
        `</div>`,
    ].join('');
}

/** Body of the error log sheet: the newest errors first, or a note that there are none. */
function errorLogBody(entries) {
    if (!entries.length) {
        return emptyView('circle-check', 'No errors', 'Nothing has gone wrong on this phone.');
    }
    const rows = entries.slice().reverse().map(errorLogRow).join('');
    return [
        `<p class="hint" style="margin:0 0 10px">Kept only on this phone. Nothing here is sent anywhere or included in a backup.</p>`,
        `<div class="list">${rows}</div>`,
        `<button class="btn sec" data-act="clearErrorLog" style="margin-top:12px">Clear the log</button>`,
    ].join('');
}

function openErrorLog() {
    sheet({ title: 'Error log', body: errorLogBody(readErrorLog()), cancel: 'Close' });
}

actions.openErrorLog = openErrorLog;

actions.clearErrorLog = () => {
    clearErrorLog();
    closeSheet();
    toast('Error log cleared');
};
