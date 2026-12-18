/**
 * Page and status bar colour at first paint
 *
 * Runs as its own <script> in the page head, right after the theme-color tags. iOS takes the colour of the
 * Home Screen app's status bar from the page as it loads, so the app's own Light / Dark choice has to be
 * known here, before the app bundle runs: it sets the theme-color tags and the page's colour scheme.
 * With "System" the tags keep their light / dark values and the page follows the phone.
 * The choice comes from the small key finora.theme (written by applyTheme()), or, on the first launch after
 * that key was introduced, from the saved settings.
 */
(function () {
	try {
		let theme = localStorage.getItem('finora.theme');
		if (!theme) {
			const saved = (localStorage.getItem('finora.v1') || '').match(
				/"theme":"(light|dark|system)"/,
			);
			theme = saved ? saved[1] : 'system';
		}
		if (theme !== 'light' && theme !== 'dark') return;
		const colour = theme === 'dark' ? '#0B1220' : '#F2F2F7';
		document.querySelectorAll('meta[name="theme-color"]').forEach((tag) => {
			tag.setAttribute('content', colour);
		});
		document.documentElement.dataset.theme = theme;
	} catch (error) {}
})();
