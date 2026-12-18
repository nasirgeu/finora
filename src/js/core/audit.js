/**
 * Audit trail
 *
 * Records every change to a record in appState.audit.
 */

function logAudit(a, d) {
    appState.audit.unshift({
        at: TODAY_KEY + ' ' + new Date().toTimeString().slice(0, 5),
        a,
        d: d || '',
    });
    if (appState.audit.length > 300) appState.audit.length = 300;
}
