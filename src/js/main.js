/**
 * Entry point
 *
 * init() runs once when the page loads. Each step below is a small named function, in the
 * order they must run.
 */

const LAUNCH_SCREEN_MIN_MS = 1500;
const LAUNCH_SCREEN_FADE_MS = 480;

async function init() {
  const recovered = await restoreSavedState();
  requestPersistentStorage();
  if (!S) startWithFreshState();
  const launchScreen = document.getElementById('boot');

  S = migrate(S);
  syncCats();
  applyTax();
  buildNav();
  shell();
  applyTheme();
  save();
  render('');
  nativeInit();

  noticeRemovedSamples();
  watchForAppUpdates();
  if (launchScreen) dismissLaunchScreen(launchScreen);
  startFirstScreenFlow();
  openQuickAddIfRequested();
  if (recovered) announceRecovery();
  exposeTestHooks();
}

/**
 * Loads S from localStorage. If that is empty, falls back to the IndexedDB safety copy.
 * Resolves true when the data was recovered from the safety copy.
 */
async function restoreSavedState() {
  S = load();
  if (S) return false;
  const json = await idbGet();
  if (!json) return false;
  try {
    const saved = JSON.parse(json);
    if (saved && saved.v == 1 && Array.isArray(saved.txns)) {
      S = saved;
      return true;
    }
  } catch (e) {}
  return false;
}

/** Asks the browser not to evict Finora's storage under pressure. Best effort. */
function requestPersistentStorage() {
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist();
  } catch (e) {}
}

/** First launch: demo data only when the URL is #demo, otherwise an empty app with onboarding. */
function startWithFreshState() {
  const demo = location.hash == '#demo';
  S = demo ? gen() : emptyState();
  if (!demo) S.set.onboarded = false;
}

/** Tells the owner once if migrate() removed sample holdings an older version had added. */
function noticeRemovedSamples() {
  if (!S.seedGone) return;
  const removed = S.seedGone;
  delete S.seedGone;
  save();
  const names = removed.slice(0, 3).join(', ') + (removed.length > 3 ? '…' : '');
  const plural = removed.length == 1 ? '' : 's';
  const message = `Removed ${removed.length} sample item${plural} an older version had added: ${names}`;
  setTimeout(() => toast(message, null, 'trash-2'), 3200);
}

/** When a new service worker takes over, offers to reload so the new version is used. */
function watchForAppUpdates() {
  try {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController) {
          toast('Finora has an update', () => location.reload(), 'refresh-cw', 'Update now');
        }
      });
    }
  } catch (e) {}
}

/**
 * Keeps the launch screen up for a calm ~1.5 s like a native app, then fades it out.
 * The minimum wait is skipped when an automated test drives the page.
 */
function dismissLaunchScreen(launchScreen) {
  document.body.appendChild(launchScreen);
  const minimum = navigator.webdriver ? 0 : LAUNCH_SCREEN_MIN_MS;
  const alreadyShownFor = Date.now() - (window.__t0 || Date.now());
  const wait = Math.max(0, minimum - alreadyShownFor);
  setTimeout(() => {
    launchScreen.classList.add('out');
    setTimeout(() => launchScreen.remove(), LAUNCH_SCREEN_FADE_MS);
  }, wait);
}

/** Decides what the owner sees first: welcome pages, the lock screen, or Home with a gentle nudge. */
function startFirstScreenFlow() {
  if (!S.set.onboarded) {
    onboard();
  } else if (S.set.lock && S.set.pinSet) {
    lockNow();
  } else {
    setTimeout(() => {
      bioAsk() || backupNudge();
    }, 1200);
  }
}

/** The #add shortcut (Home Screen quick action) opens the Add transaction form straight away. */
function openQuickAddIfRequested() {
  const lockIsOff = !(S.set.lock && S.set.pinSet);
  if (location.hash != '#add' || !S.set.onboarded || !lockIsOff) return;
  setTimeout(() => {
    try {
      A.add();
    } catch (e) {}
  }, 300);
}

function announceRecovery() {
  setTimeout(
    () => toast('Restored your data from Finora’s safety copy', null, 'database-backup'),
    1500
  );
}

init();
