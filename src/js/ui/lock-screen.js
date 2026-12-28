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
	const api = passPad({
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
	announceLock(api, bio);
	// Ask for Face ID as soon as the launch screen has gone. If iOS wants a tap first, the Face ID key and
	// the passcode are still there.
	if (bio) setTimeout(() => tryBiometricUnlock(api), launchTimeLeft() + 250);
}

/** Tells VoiceOver that the app is locked and how to get in. */
function announceLock(api, bio) {
	const note = document.createElement('p');
	note.className = 'vh';
	note.setAttribute('role', 'status');
	api.el.appendChild(note);
	setTimeout(() => {
		note.textContent = bio
			? 'Locked. Authenticate with Face ID to view expenses.'
			: 'Locked. Enter your passcode to view expenses.';
	}, 100);
}

function unlocked() {
	haptic();
	const l = document.getElementById('lock');
	if (l) {
		l.id = 'lock-out';
		l.classList.add('out');
		setTimeout(() => l.remove(), 240);
	}
	appLocked = false;
	showSipNotice();
	setTimeout(() => {
		askForBiometric() || backupNudge();
	}, 800);
}
