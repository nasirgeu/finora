/**
 * Auto-lock
 *
 * Hides contents in the app switcher and locks after inactivity.
 */

// hide the app contents in the iPhone app switcher
function setPrivacyCover(on) {
    let c = document.getElementById('cover');
    if (on) {
        if (c || !appState || !appState.set.lock || !appState.set.pinSet) return;
        c = document.createElement('div');
        c.id = 'cover';
        c.className = 'lock';
        c.innerHTML = [
            `<div class="pkl" style="width:84px;height:84px;border-radius:24px">${iconSvg('wallet')}</div>`,
            `<div class="pkt">Finora</div>`,
        ].join('');
        phoneElement.appendChild(c);
    } else if (c) c.remove();
}

document.addEventListener('visibilitychange', () => {
    if (!appState) return;
    if (document.hidden) {
        hiddenAt = Date.now();
        setPrivacyCover(true);
    } else {
        if (appState.set.lock && hiddenAt && Date.now() - hiddenAt >= appState.set.auto * 60000)
            lockNow();
        setPrivacyCover(false);
    }
});

let lastActivityAt = Date.now();

['pointerdown', 'keydown'].forEach((ev) =>
    document.addEventListener(ev, () => (lastActivityAt = Date.now())),
);

setInterval(() => {
    if (
        appState &&
        appState.set.lock &&
        appState.set.pinSet &&
        appState.set.auto > 0 &&
        Date.now() - lastActivityAt > appState.set.auto * 60000
    )
        lockNow();
}, 5000);
