/**
 * State and persistence
 *
 * The global state object S, localStorage as the primary store, IndexedDB as a safety
 * copy, debounced saving.
 */

// State & persistence
let S = null;
let CACHE = null;

const LSKEY = 'finora.v1';

function load() {
  try {
    const j = localStorage.getItem(LSKEY);
    if (j) {
      const o = JSON.parse(j);
      if (o && o.v == 1 && o.txns) return o;
    }
  } catch (e) {}
  return null;
}

let saveT = 0;

// Primary store: localStorage (synchronous). Safety copy: IndexedDB, used to recover if iOS clears localStorage.
let IDBP = null;
let STORE_ERR = false;

function idb() {
  if (!IDBP)
    IDBP = new Promise((res, rej) => {
      try {
        const r = indexedDB.open('finora', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) {
        rej(e);
      }
    });
  return IDBP;
}

function idbPut(j) {
  return idb()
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
  return idb()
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
  return idb()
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
  return idb()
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
  return idb()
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

function flush() {
  clearTimeout(saveT);
  saveT = 0;
  if (!S) return;
  let j;
  try {
    j = JSON.stringify(S);
  } catch (e) {
    return;
  }
  try {
    localStorage.setItem(LSKEY, j);
    STORE_ERR = false;
  } catch (e) {
    if (!STORE_ERR) {
      STORE_ERR = true;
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

function save() {
  CACHE = null;
  syncCats();
  if (S) S.changedAt = Date.now();
  clearTimeout(saveT);
  saveT = setTimeout(flush, 250);
}

addEventListener('pagehide', () => {
  if (saveT) flush();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && saveT) flush();
});
