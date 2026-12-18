/**
 * Status bar colour at first paint
 *
 * Runs as its own <script> in the page head, right after the theme-color tags. iOS takes the colour of the
 * Home Screen app's status bar when the page loads, so a Light or Dark choice made in Settings has to be
 * applied here, before the app bundle runs. With "System" the tags keep their light / dark values.
 * The choice is saved by applyTheme() under the small key finora.theme (not part of the financial data).
 */
(function () {
	try {
		const theme = localStorage.getItem('finora.theme');
		if (theme !== 'light' && theme !== 'dark') return;
		const colour = theme === 'dark' ? '#0B1220' : '#F2F2F7';
		document.querySelectorAll('meta[name="theme-color"]').forEach((tag) => {
			tag.setAttribute('content', colour);
		});
	} catch (error) {}
})();
