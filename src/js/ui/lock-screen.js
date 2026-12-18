/**
 * Lock screen
 *
 * Locks the app, shows the passcode screen and unlocks.
 */

const APP_VERSION = '2.2';

let appLocked = false;
let hiddenAt = 0;

function tryBiometricUnlock(api) {
    if (biometricBusy || !document.getElementById('lock')) return;
    biometricBusy = true;
    api.msg('');
    verifyBiometric()
        .then((ok) => {
            biometricBusy = false;
            if (ok) {
                failedAttempts = 0;
                saveLockout();
                unlocked();
            }
        })
        .catch((e) => {
            biometricBusy = false;
            api.msg(
                e && e.name === 'NotAllowedError'
                    ? 'Tap the Face ID button to try again, or enter your passcode.'
                    : 'Face ID isn’t available right now. Enter your passcode.',
            );
        });
}

function lockNow() {
    if (appLocked || !appState.set.pinSet) return;
    appLocked = true;
    const bio = isBiometricEnabled();
    passPad({
        title: 'Welcome back',
        sub: bio ? 'Tap Face ID or enter your passcode' : 'Enter your passcode',
        len: appState.set.pinLen || 4,
        bio,
        forgot: true,
        onBio: tryBiometricUnlock,
        onForgot: forgotPin,
        async onDone(c) {
            const wait = Math.ceil((lockoutUntil - Date.now()) / 1000);
            if (wait > 0) return 'Too many attempts. Try again in ' + wait + 's';
            if (await pinCheck(c)) {
                failedAttempts = 0;
                saveLockout();
                unlocked();
                return true;
            }
            failedAttempts++;
            saveLockout();
            if (failedAttempts >= 5) {
                lockoutUntil = Date.now() + 30000 * Math.pow(2, Math.min(failedAttempts - 5, 4));
                saveLockout();
                return (
                    'Too many attempts. Try again in ' +
                    Math.ceil((lockoutUntil - Date.now()) / 1000) +
                    's'
                );
            }
            return (
                'Wrong passcode. ' +
                (5 - failedAttempts) +
                (5 - failedAttempts === 1 ? ' try' : ' tries') +
                ' left.'
            );
        },
    });
}

function unlocked() {
    const l = document.getElementById('lock');
    if (l) {
        l.id = 'lock-out';
        l.classList.add('out');
        setTimeout(() => l.remove(), 240);
    }
    appLocked = false;
    setTimeout(() => {
        askForBiometric() || backupNudge();
    }, 800);
}
