/**
 * Passcode storage
 *
 * Salted passcode hash, failed-attempt counter and lockout that survives closing the app.
 */

// ---------- Passcode + lock screen (iOS-app style keypad) ----------
let lockoutUntil = 0;
let failedAttempts = 0;
let biometricBusy = false;

try {
    const lk = JSON.parse(localStorage.getItem('finora.lk') || '{}');
    failedAttempts = +lk.f || 0;
    lockoutUntil = +lk.u || 0;
} catch (error) {}

const saveLockout = () => {
    try {
        if (failedAttempts || lockoutUntil > Date.now())
            localStorage.setItem(
                'finora.lk',
                JSON.stringify({ f: failedAttempts, u: lockoutUntil }),
            );
        else localStorage.removeItem('finora.lk');
    } catch (error) {}
};

async function pinHash(p, salt) {
    try {
        return toBase64Url(
            await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + p)),
        );
    } catch (error) {
        return 'p:' + p;
    }
}

async function pinCheck(p) {
    const s = appState.set;
    if (s.pinH) return (await pinHash(p, s.pinS)) === s.pinH;
    return !!s.pin && p == s.pin;
}

async function pinSave(p) {
    const salt = toBase64Url(crypto.getRandomValues(new Uint8Array(12)));
    appState.set.pinS = salt;
    appState.set.pinH = await pinHash(p, salt);
    appState.set.pinLen = p.length;
    appState.set.pin = '';
    appState.set.pinSet = true;
    saveState();
}
