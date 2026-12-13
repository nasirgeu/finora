/**
 * Auto-lock
 *
 * Hides contents in the app switcher and locks after inactivity.
 */

// hide the app contents in the iPhone app switcher
function cover(on) {
  let c = document.getElementById('cover');
  if (on) {
    if (c || !S || !S.set.lock || !S.set.pinSet) return;
    c = document.createElement('div');
    c.id = 'cover';
    c.className = 'lock';
    c.innerHTML = [
      `<div class="pkl" style="width:84px;height:84px;border-radius:24px">${ic('wallet')}</div>`,
      `<div class="pkt">Finora</div>`,
    ].join('');
    PH.appendChild(c);
    icons();
  } else if (c) c.remove();
}

document.addEventListener('visibilitychange', () => {
  if (!S) return;
  if (document.hidden) {
    HIDDEN_AT = Date.now();
    cover(true);
  } else {
    if (S.set.lock && HIDDEN_AT && Date.now() - HIDDEN_AT >= S.set.auto * 60000) lockNow();
    cover(false);
  }
});

let IDLE = Date.now();

['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => (IDLE = Date.now())));

setInterval(() => {
  if (S && S.set.lock && S.set.pinSet && S.set.auto > 0 && Date.now() - IDLE > S.set.auto * 60000)
    lockNow();
}, 5000);
