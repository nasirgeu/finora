/**
 * Face ID
 *
 * WebAuthn passkeys for unlocking in the Home Screen app.
 */

const toBase64Url = (b) => {
    let s = '';
    new Uint8Array(b).forEach((x) => (s += String.fromCharCode(x)));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (s) => {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
};

function isBiometricAvailable() {
    return !!(
        window.PublicKeyCredential &&
        navigator.credentials &&
        window.isSecureContext &&
        window.top === window &&
        (location.protocol === 'https:' || location.hostname === 'localhost')
    );
}

function isBiometricEnabled() {
    return !!(appState && appState.set.bio && isBiometricAvailable());
}

async function setUpBiometric() {
    const cred = await navigator.credentials.create({
        publicKey: {
            challenge: crypto.getRandomValues(new Uint8Array(32)),
            rp: { name: 'Finora' },
            user: {
                id: crypto.getRandomValues(new Uint8Array(16)),
                name: 'Finora app lock',
                displayName: 'Finora app lock',
            },
            pubKeyCredParams: [
                { type: 'public-key', alg: -7 },
                { type: 'public-key', alg: -257 },
            ],
            authenticatorSelection: {
                authenticatorAttachment: 'platform',
                userVerification: 'required',
                residentKey: 'preferred',
            },
            timeout: 60000,
            attestation: 'none',
        },
    });
    if (!cred) throw new Error('cancelled');
    appState.set.bio = toBase64Url(cred.rawId);
    appState.set.lock = true;
    saveState();
    return true;
}

async function verifyBiometric() {
    const r = await navigator.credentials.get({
        publicKey: {
            challenge: crypto.getRandomValues(new Uint8Array(32)),
            allowCredentials: [
                {
                    type: 'public-key',
                    id: fromBase64Url(appState.set.bio),
                    transports: ['internal'],
                },
            ],
            userVerification: 'required',
            timeout: 60000,
        },
    });
    return !!r;
}

// First-run offer: on a real iPhone (Home Screen app) ask once whether to switch on Face ID
function askForBiometric() {
    if (
        appLocked ||
        openSheets.length ||
        !appState ||
        !appState.set.onboarded ||
        !appState.set.pinSet ||
        !appState.set.lock ||
        !isBiometricAvailable() ||
        appState.set.bio ||
        appState.set.bioAsked ||
        (appState.set.bioTry || 0) >= 3
    )
        return false;
    appState.set.bioTry = (appState.set.bioTry || 0) + 1;
    saveState();
    confirmDialog(
        'Use Face ID to unlock Finora?',
        'Unlock with a glance instead of typing your passcode. Your face data stays on this iPhone and is never shared with Finora. You can change this any time in Profile → Settings.',
        'Turn on Face ID',
        false,
        'Not now',
    ).then(async (ok) => {
        if (!ok) {
            appState.set.bioAsked = true;
            saveState();
            return;
        }
        try {
            await setUpBiometric();
            appState.set.bioAsked = true;
            saveState();
            toast('Face ID is on. Finora will ask for it when it opens.', null, 'scan-face');
            setTimeout(backupNudge, 1500);
        } catch (error) {
            await confirmDialog(
                'Face ID wasn’t set up',
                error && error.name === 'NotAllowedError'
                    ? 'It was cancelled. Finora will offer again next time, or you can turn it on in Profile → Settings → Face ID.'
                    : 'This iPhone didn’t allow it. Check that Face ID is on in iPhone Settings and that Finora is opened from its Home Screen icon.',
                'OK',
                false,
                '',
            );
            backupNudge();
        }
    });
    return true;
}
