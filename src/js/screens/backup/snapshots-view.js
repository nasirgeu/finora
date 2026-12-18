/**
 * Automatic snapshots screen
 *
 * Backup › Automatic snapshots: the copies kept by core/snapshots.js, each with a Restore button.
 * Restoring replaces the current data and keeps a copy of it, so it can be undone like a backup restore.
 */

/** "13 Dec, 10:42" for a snapshot's time. */
function snapshotWhen(at) {
    return new Date(at).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/** The number of transactions in a snapshot, or null when its text cannot be read. */
function snapshotTransactionCount(json) {
    try {
        return JSON.parse(json).txns.length;
    } catch (error) {
        return null;
    }
}

/** One row: what the snapshot is, when it was taken, how big it is, and its Restore button. */
function snapshotRow(snapshot) {
    const count = snapshotTransactionCount(snapshot.json);
    const details = [
        snapshotWhen(snapshot.at),
        (snapshot.json.length / 1024).toFixed(0) + ' KB',
        count == null ? 'unreadable' : count.toLocaleString('en-IN') + ' transactions',
    ].join(' · ');
    return [
        `<div class="li noic">`,
        `<div class="mid">`,
        `<div class="t1">${escapeHtml(snapshot.label)}</div>`,
        `<div class="t2">${escapeHtml(details)}</div>`,
        `</div>`,
        `<div class="rt">`,
        `<button class="lnk" style="font-size:17px;padding:10px" data-act="restoreSnapshot" data-key="${escapeHtml(snapshot.key)}">Restore</button>`,
        `</div>`,
        `</div>`,
    ].join('');
}

/** Sheet body: a short explanation and the list, or a note that there are none yet. */
function snapshotsBody(snapshots) {
    if (!snapshots.length) {
        return emptyView(
            'history',
            'No snapshots yet',
            'Finora takes one the first time you open it each day.',
        );
    }
    return [
        `<p class="hint" style="margin:0 0 10px">Copies Finora keeps on this phone, made before anything changes your data. They are not a replacement for a backup file: they disappear if the app is removed.</p>`,
        `<div class="list">${snapshots.map(snapshotRow).join('')}</div>`,
    ].join('');
}

/** The "Automatic snapshots" row on the Backup screen. */
function backupSnapshotsRow() {
    const row = listItem({
        icon: actionChip('history', '#8E8E93'),
        t1: 'Automatic snapshots',
        t2: 'Copies Finora keeps on this phone',
        act: 'openSnapshots',
        chev: 1,
    });
    return `<div class="sh">Safety net</div><div class="list">${row}</div>`;
}

actions.openSnapshots = async () => {
    const snapshots = await listSnapshots();
    sheet({ title: 'Automatic snapshots', cancel: 'Close', body: snapshotsBody(snapshots) });
};

actions.restoreSnapshot = async (dataset) => {
    const snapshot = (await listSnapshots()).find((entry) => entry.key == dataset.key);
    let saved = null;
    try {
        saved = JSON.parse(snapshot.json);
    } catch (error) {}
    if (!isRestorableState(saved)) {
        toast('This snapshot can’t be read', null, 'x');
        return;
    }
    const message = [
        `Your current data (${appState.txns.length.toLocaleString('en-IN')} transactions) will be replaced by the snapshot from `,
        `${snapshotWhen(snapshot.at)} (${saved.txns.length.toLocaleString('en-IN')}). `,
        `A copy of today’s data is kept so you can undo.`,
    ].join('');
    if (!(await confirmDialog('Go back to this snapshot?', message, 'Restore', true))) return;
    const current = JSON.stringify(appState);
    await idbSetK('prev', current);
    localStorage.setItem('finora.prevAt', TODAY_KEY);
    closeSheet();
    adoptState(keepSec(migrate(saved)), 'Restored snapshot', snapshotWhen(snapshot.at));
    toast('Snapshot restored', () => undoRestore(current));
};
