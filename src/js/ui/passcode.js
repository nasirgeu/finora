/**
 * Passcode storage
 *
 * Salted passcode hash, failed-attempt counter and lockout that survives closing the app.
 */

// ---------- Passcode + lock screen (iOS-app style keypad) ----------
let LOCK_UNTIL = 0;
let FAILS = 0;
let BIOBUSY = false;

try {
  const lk = JSON.parse(localStorage.getItem('finora.lk') || '{}');
  FAILS = +lk.f || 0;
  LOCK_UNTIL = +lk.u || 0;
} catch (e) {}

const lkSave = () => {
  try {
    if (FAILS || LOCK_UNTIL > Date.now())
      localStorage.setItem('finora.lk', JSON.stringify({ f: FAILS, u: LOCK_UNTIL }));
    else localStorage.removeItem('finora.lk');
  } catch (e) {}
};

async function pinHash(p, salt) {
  try {
    return b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + p)));
  } catch (e) {
    return 'p:' + p;
  }
}

async function pinCheck(p) {
  const s = S.set;
  if (s.pinH) return (await pinHash(p, s.pinS)) === s.pinH;
  return !!s.pin && p == s.pin;
}

async function pinSave(p) {
  const salt = b64u(crypto.getRandomValues(new Uint8Array(12)));
  S.set.pinS = salt;
  S.set.pinH = await pinHash(p, salt);
  S.set.pinLen = p.length;
  S.set.pin = '';
  S.set.pinSet = true;
  save();
}
