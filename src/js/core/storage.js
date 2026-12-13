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
  } catch (e) {}
  return null;
}

let saveTimer = 0;

// Primary store: localStorage (synchronous). Safety copy: IndexedDB, used to recover if iOS clears localStorage.
let idbPromise = null;
let storageError = false;

function openIdb() {
  if (!idbPromise)
    idbPromise = new Promise((res, rej) => {
      try {
        const r = indexedDB.open('finora', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) {
        rej(e);
      }
    });
  return idbPromise;
}

function idbPut(j) {
  return openIdb()
    .then(
      d =>
        new Promise((res, rej) => {
          const tx = d.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(j, 'state');
          tx.oncomplete = res;
          tx.onerror = () => rej(tx.error);
        })
    )
    .catch(() => {});
}

function idbGet() {
  return openIdb()
    .then(
      d =>
        new Promise((res, rej) => {
          const r = d.transaction('kv').objectStore('kv').get('state');
          r.onsuccess = () => res(r.result || null);
          r.onerror = () => rej(r.error);
        })
    )
    .catch(() => null);
}

function idbSetK(k, v) {
  return openIdb()
    .then(
      d =>
        new Promise((res, rej) => {
          const tx = d.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(v, k);
          tx.oncomplete = () => res(true);
          tx.onerror = () => rej(tx.error);
        })
    )
    .catch(() => false);
}

function idbGetK(k) {
  return openIdb()
    .then(
      d =>
        new Promise((res, rej) => {
          const r = d.transaction('kv').objectStore('kv').get(k);
          r.onsuccess = () => res(r.result || null);
          r.onerror = () => rej(r.error);
        })
    )
    .catch(() => null);
}

function idbDel() {
  return openIdb()
    .then(
      d =>
        new Promise(res => {
          const tx = d.transaction('kv', 'readwrite');
          tx.objectStore('kv').delete('state');
          tx.objectStore('kv').delete('prev');
          tx.oncomplete = res;
          tx.onerror = res;
        })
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
  } catch (e) {
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, j);
    storageError = false;
  } catch (e) {
    if (!storageError) {
      storageError = true;
      setTimeout(() => {
        try {
          toast(
            'Couldn’t save to this phone’s storage. Export a backup now.',
            null,
            'triangle-alert'
          );
        } catch (x) {}
      }, 0);
    }
  }
  idbPut(j);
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
