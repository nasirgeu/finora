/**
 * Entry point
 *
 * initApp() runs once when the page loads. Each step below is a small named function, in the
 * order they must run.
 */

const LAUNCH_SCREEN_MIN_MS = 1500;
const LAUNCH_SCREEN_FADE_MS = 480;

async function initApp() {
    const recovered = await restoreSavedState();
    requestPersistentStorage();
    const savedJson = appState ? JSON.stringify(appState) : null;
    if (!appState) startWithFreshState();
    const launchScreen = document.getElementById('boot');

    appState = migrate(appState);
    takeStartupSnapshots(savedJson, savedJson !== null && JSON.stringify(appState) !== savedJson);
    syncCats();
    applyTax();
    buildNav();
    shell();
    applyTheme();
    saveState();
    renderScreen('');
    nativeInit();

    noticeRemovedSamples();
    moveReceiptsToStorage();
    watchForAppUpdates();
    if (launchScreen) dismissLaunchScreen(launchScreen);
    startFirstScreenFlow();
    openQuickAddIfRequested();
    if (recovered) announceRecovery();
    exposeTestHooks();
}

/**
 * Loads `appState` from localStorage. If that is empty, falls back to the IndexedDB safety copy.
 * Resolves true when the data was recovered from the safety copy.
 */
async function restoreSavedState() {
    appState = loadState();
    if (appState) return false;
    const json = await idbGet();
    if (!json) return false;
    try {
        const saved = JSON.parse(json);
        if (saved && saved.v == 1 && Array.isArray(saved.txns)) {
            appState = saved;
            return true;
        }
    } catch (error) {}
    return false;
}

/** Asks the browser not to evict Finora's storage under pressure. Best effort. */
function requestPersistentStorage() {
    try {
        navigator.storage && navigator.storage.persist && navigator.storage.persist();
    } catch (error) {}
}

/** First launch: demo data only when the URL is #demo, otherwise an empty app with onboarding. */
function startWithFreshState() {
    const demo = location.hash === '#demo';
    appState = demo ? generateDemoState() : emptyState();
    if (!demo) appState.set.onboarded = false;
}

/** Tells the owner once if migrate() removed sample holdings an older version had added. */
function noticeRemovedSamples() {
    if (!appState.seedGone) return;
    const removed = appState.seedGone;
    delete appState.seedGone;
    saveState();
    const names = removed.slice(0, 3).join(', ') + (removed.length > 3 ? '…' : '');
    const plural = removed.length === 1 ? '' : 's';
    const message = `Removed ${removed.length} sample item${plural} an older version had added: ${names}`;
    setTimeout(() => toast(message, null, 'trash-2'), 3200);
}

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Offers to reload when a new service worker takes over, so the new version is used. The Home Screen
 * app can stay open in the background for days, so it also looks for a new version whenever it is
 * brought back to the front (at most every 30 minutes). Only the app's own sw.js is requested.
 */
function watchForAppUpdates() {
    try {
        if (!('serviceWorker' in navigator && location.protocol.startsWith('http'))) return;
        const hadController = !!navigator.serviceWorker.controller;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (hadController) {
                toast('Finora has an update', () => location.reload(), 'refresh-cw', 'Update now');
            }
        });
        let lastCheck = Date.now();
        document.addEventListener('visibilitychange', () => {
            if (
                document.visibilityState !== 'visible' ||
                Date.now() - lastCheck < UPDATE_CHECK_INTERVAL_MS
            )
                return;
            lastCheck = Date.now();
            navigator.serviceWorker
                .getRegistration()
                .then((registration) => registration && registration.update())
                .catch(() => {});
        });
    } catch (error) {}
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
    if (!appState.set.onboarded) {
        onboard();
    } else if (appState.set.lock && appState.set.pinSet) {
        lockNow();
    } else {
        setTimeout(() => {
            askForBiometric() || backupNudge();
        }, 1200);
    }
}

/** The #add shortcut (Home Screen quick action) opens the Add transaction form straight away. */
function openQuickAddIfRequested() {
    const lockIsOff = !(appState.set.lock && appState.set.pinSet);
    if (location.hash !== '#add' || !appState.set.onboarded || !lockIsOff) return;
    setTimeout(() => {
        try {
            actions.add();
        } catch (error) {}
    }, 300);
}

function announceRecovery() {
    setTimeout(
        () => toast('Restored your data from Finora’s safety copy', null, 'database-backup'),
        1500,
    );
}

initApp();
