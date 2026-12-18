/**
 * Error log
 *
 * Catches errors nothing else handled, so a failing button is not silent. Each error is written to a
 * short log kept only on this device (its own localStorage key, never part of a backup and never
 * sent anywhere), and the owner gets a small notice that opens the log from Settings.
 */

const ERROR_LOG_KEY = 'finora.errors';
const ERROR_LOG_MAX_ENTRIES = 20;
const ERROR_MESSAGE_MAX_CHARS = 300;
const ERROR_NOTICE_GAP_MS = 15000;

// Browser noise that is not a fault in Finora.
const HARMLESS_ERRORS = /ResizeObserver loop/;

let lastErrorNoticeAt = 0;

/** The saved errors, oldest first. */
function readErrorLog() {
    try {
        const entries = JSON.parse(localStorage.getItem(ERROR_LOG_KEY));
        return Array.isArray(entries) ? entries : [];
    } catch (error) {
        return [];
    }
}

function clearErrorLog() {
    try {
        localStorage.removeItem(ERROR_LOG_KEY);
    } catch (error) {}
}

/** Adds one error to the log (keeping the newest 20). Returns false for errors that are ignored. */
function recordError(message, where) {
    const text = String(message || 'Unknown error').slice(0, ERROR_MESSAGE_MAX_CHARS);
    if (HARMLESS_ERRORS.test(text)) return false;
    try {
        const entries = readErrorLog();
        entries.push({ at: Date.now(), message: text, where: String(where || '').slice(0, 120) });
        localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(entries.slice(-ERROR_LOG_MAX_ENTRIES)));
    } catch (error) {}
    return true;
}

/** Logs an error and, at most every 15 s, tells the owner with an offer that opens the log. */
function noticeError(message, where) {
    if (!recordError(message, where)) return;
    const now = Date.now();
    if (now - lastErrorNoticeAt < ERROR_NOTICE_GAP_MS) return;
    lastErrorNoticeAt = now;
    try {
        toast('Something didn’t work. Tap for details.', openErrorLog, 'triangle-alert', 'Details');
    } catch (error) {}
}

addEventListener('error', (event) => {
    const where = event.lineno ? 'line ' + event.lineno + ':' + event.colno : '';
    noticeError(event.message, where);
});

addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    noticeError(reason && reason.message ? reason.message : String(reason), 'promise');
});
