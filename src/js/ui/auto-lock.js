/**
 * Auto-lock
 *
 * Hides contents in the app switcher, locks after inactivity and refreshes after time away.
 */

/** Away this long or more, and returning checks the date and redraws; less, and nothing moves. */
const RESUME_REFRESH_MS = 60000;

// hide the app contents in the iPhone app switcher: a blur over the screen with the app mark
function setPrivacyCover(on) {
	let c = document.getElementById('cover');
	if (on) {
		if (c || !appState || !appState.set.lock || !appState.set.pinSet) return;
		c = document.createElement('div');
		c.id = 'cover';
		c.innerHTML = `<div class="mk">${iconSvg('wallet')}</div>`;
		phoneElement.appendChild(c);
	} else if (c) c.remove();
}

/** After a minute or more away: a new day restarts the app on today's date; the same day redraws the pace. */
function refreshAfterAway() {
	if (openSheets.length || appLocked) return;
	if (toDateKey(new Date()) !== TODAY_KEY) {
		location.reload();
		return;
	}
	rerender();
	refreshLivePrices();
}

document.addEventListener('visibilitychange', () => {
	if (!appState) return;
	if (document.hidden) {
		hiddenAt = Date.now();
		setPrivacyCover(true);
	} else {
		const away = hiddenAt ? Date.now() - hiddenAt : 0;
		hiddenAt = 0;
		if (appState.set.lock && away && away >= appState.set.auto * 60000) lockNow();
		setPrivacyCover(false);
		if (away >= RESUME_REFRESH_MS) refreshAfterAway();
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
