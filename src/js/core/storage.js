/**
 * State and persistence
 *
 * The global state object `appState`, localStorage as the primary store, IndexedDB as a safety
 * copy, debounced saving.
 */

let appState = null;
let aggregatesCache = null;

const STORAGE_KEY = 'finora.v1';

function loadState() {
    try {
        const j = localStorage.getItem(STORAGE_KEY);
        if (j) {
            const o = JSON.parse(j);
            if (o && o.v == 1 && o.txns) return o;
        }
    } catch (error) {}
    return null;
}

let saveTimer = 0;

// Primary store: localStorage (synchronous). Safety copy: IndexedDB, used to recover if iOS clears localStorage.
let idbPromise = null;
let storageWarnedAt = 0;
const STORAGE_WARNING_GAP_MS = 60 * 1000;

function openIdb() {
    if (!idbPromise)
        idbPromise = new Promise((res, rej) => {
            try {
                const r = indexedDB.open('finora', 1);
                r.onupgradeneeded = () => r.result.createObjectStore('kv');
                r.onsuccess = () => res(r.result);
                r.onerror = () => rej(r.error);
            } catch (error) {
                rej(error);
            }
        });
    return idbPromise;
}

function idbPut(j) {
    return openIdb()
        .then(
            (d) =>
                new Promise((res, rej) => {
                    const tx = d.transaction('kv', 'readwrite');
                    tx.objectStore('kv').put(j, 'state');
                    tx.oncomplete = res;
                    tx.onerror = () => rej(tx.error);
                }),
        )
        .catch(() => {});
}

function idbGet() {
    return openIdb()
        .then(
            (d) =>
                new Promise((res, rej) => {
                    const r = d.transaction('kv').objectStore('kv').get('state');
                    r.onsuccess = () => res(r.result || null);
                    r.onerror = () => rej(r.error);
                }),
        )
        .catch(() => null);
}

function idbSetK(k, v) {
    return openIdb()
        .then(
            (d) =>
                new Promise((res, rej) => {
                    const tx = d.transaction('kv', 'readwrite');
                    tx.objectStore('kv').put(v, k);
                    tx.oncomplete = () => res(true);
                    tx.onerror = () => rej(tx.error);
                }),
        )
        .catch(() => false);
}

function idbGetK(k) {
    return openIdb()
        .then(
            (d) =>
                new Promise((res, rej) => {
                    const r = d.transaction('kv').objectStore('kv').get(k);
                    r.onsuccess = () => res(r.result || null);
                    r.onerror = () => rej(r.error);
                }),
        )
        .catch(() => null);
}

function idbDelK(k) {
    return openIdb()
        .then(
            (d) =>
                new Promise((res) => {
                    const tx = d.transaction('kv', 'readwrite');
                    tx.objectStore('kv').delete(k);
                    tx.oncomplete = res;
                    tx.onerror = res;
                }),
        )
        .catch(() => {});
}

/** Every stored entry whose key starts with `prefix`, as [{ key, value }]. Empty when storage is unavailable. */
function idbListPrefixed(prefix) {
    return openIdb()
        .then(
            (d) =>
                new Promise((res, rej) => {
                    const store = d.transaction('kv').objectStore('kv');
                    const range = IDBKeyRange.bound(prefix, prefix + '￿');
                    const keys = store.getAllKeys(range);
                    const values = store.getAll(range);
                    values.onsuccess = () =>
                        res(keys.result.map((key, i) => ({ key, value: values.result[i] })));
                    values.onerror = () => rej(values.error);
                }),
        )
        .catch(() => []);
}

/** Erases the safety copy and everything kept next to it (undo copy, snapshots, receipt photos). */
function idbDel() {
    return openIdb()
        .then(
            (d) =>
                new Promise((res) => {
                    const tx = d.transaction('kv', 'readwrite');
                    tx.objectStore('kv').clear();
                    tx.oncomplete = res;
                    tx.onerror = res;
                }),
        )
        .catch(() => {});
}

/** Erases everything kept next to the safety copy (undo copy, snapshots, receipt photos) but not the copy itself. */
function idbDelSideCopies() {
    return openIdb()
        .then(
            (d) =>
                new Promise((res) => {
                    const tx = d.transaction('kv', 'readwrite');
                    const store = tx.objectStore('kv');
                    const cursor = store.openKeyCursor();
                    cursor.onsuccess = () => {
                        const position = cursor.result;
                        if (!position) return;
                        if (position.key !== 'state') store.delete(position.key);
                        position.continue();
                    };
                    tx.oncomplete = res;
                    tx.onerror = res;
                }),
        )
        .catch(() => {});
}

function flushSave() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (!appState) return;
    let j;
    try {
        j = JSON.stringify(appState);
    } catch (error) {
        return;
    }
    try {
        localStorage.setItem(STORAGE_KEY, j);
    } catch (error) {
        warnStorageFull();
    }
    idbPut(j);
}

/**
 * Tells the owner that saving failed. The offer stays up for 30 s, a tap opens Backup, and it
 * comes back (at most once a minute) for as long as saving keeps failing.
 */
function warnStorageFull() {
    const now = Date.now();
    if (now - storageWarnedAt < STORAGE_WARNING_GAP_MS) return;
    storageWarnedAt = now;
    setTimeout(() => {
        try {
            toast(
                'Couldn’t save to this phone’s storage. Back up now.',
                () => goToTab('more', 'backup'),
                'triangle-alert',
                'Back up',
            );
        } catch (error) {}
    }, 0);
}

function saveState() {
    aggregatesCache = null;
    syncCats();
    if (appState) appState.changedAt = Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 250);
}

addEventListener('pagehide', () => {
    if (saveTimer) flushSave();
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden && saveTimer) flushSave();
});
