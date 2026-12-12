/**
 * Lock screen
 *
 * Locks the app, shows the passcode screen and unlocks.
 */

// Lock & onboarding
const APPVER = '2.2';

let LOCKED = false;
let HIDDEN_AT = 0;

function tryBio(api) {
  if (BIOBUSY || !document.getElementById('lock')) return;
  BIOBUSY = true;
  api.msg('');
  bioVerify()
    .then(ok => {
      BIOBUSY = false;
      if (ok) {
        FAILS = 0;
        lkSave();
        unlocked();
      }
    })
    .catch(e => {
      BIOBUSY = false;
      api.msg(
        e && e.name == 'NotAllowedError'
          ? 'Tap the Face ID button to try again, or enter your passcode.'
          : 'Face ID isn’t available right now. Enter your passcode.'
      );
    });
}

function lockNow() {
  if (LOCKED || !S.set.pinSet) return;
  LOCKED = true;
  const bio = bioOn();
  const api = passPad({
    title: 'Welcome back',
    sub: bio ? 'Tap Face ID or enter your passcode' : 'Enter your passcode',
    len: S.set.pinLen || 4,
    bio,
    forgot: true,
    onBio: tryBio,
    onForgot: forgotPin,
    async onDone(c) {
      const wait = Math.ceil((LOCK_UNTIL - Date.now()) / 1000);
      if (wait > 0) return 'Too many attempts. Try again in ' + wait + 's';
      if (await pinCheck(c)) {
        FAILS = 0;
        lkSave();
        unlocked();
        return true;
      }
      FAILS++;
      lkSave();
      if (FAILS >= 5) {
        LOCK_UNTIL = Date.now() + 30000 * Math.pow(2, Math.min(FAILS - 5, 4));
        lkSave();
        return (
          'Too many attempts. Try again in ' + Math.ceil((LOCK_UNTIL - Date.now()) / 1000) + 's'
        );
      }
      return 'Wrong passcode. ' + (5 - FAILS) + (5 - FAILS == 1 ? ' try' : ' tries') + ' left.';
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
  LOCKED = false;
  setTimeout(() => {
    bioAsk() || backupNudge();
  }, 800);
}
