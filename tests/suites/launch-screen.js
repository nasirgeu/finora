// launch-screen.js — launch screen: shown immediately, stays ~1.5 s with animation, then fades into the
// app. Prints ALL SPLASH CHECKS PASSED
const { chromium } = require('playwright');
let bad = 0;
const ok = (c, m) => {
	console.log((c ? 'ok   ' : 'FAIL ') + m);
	if (!c) bad++;
};
(async () => {
	const b = await chromium.launch();
	const ctx = await b.newContext({
		viewport: { width: 393, height: 852 },
		deviceScaleFactor: 2,
		isMobile: true,
		hasTouch: true,
		colorScheme: 'dark',
	});
	await ctx.addInitScript(() => {
		Object.defineProperty(navigator, 'webdriver', { get: () => false });
	});
	const p = await ctx.newPage();
	const errs = [];
	p.on('pageerror', (e) => errs.push(e.message));
	const t0 = Date.now();
	await p.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'commit' });
	await p.waitForSelector('#boot', { state: 'attached', timeout: 3000 });
	ok(true, 'launch screen is in the page right away (' + (Date.now() - t0) + ' ms)');
	const nm = await p.evaluate(() => ({
		name: document.querySelector('#boot b').textContent,
		logo: !!document.querySelector('#boot svg'),
		bg: getComputedStyle(document.getElementById('boot')).backgroundColor,
	}));
	ok(nm.name == 'Finora' && nm.logo, 'shows the Finora logo and name');
	ok(nm.bg == 'rgb(11, 18, 32)', 'launch screen is navy on a dark phone (' + nm.bg + ')');
	await p.screenshot({ path: process.env.SPLASH_SHOT || 'splash_test.png' });
	await p.waitForTimeout(900);
	ok(
		await p.evaluate(
			() =>
				!!document.getElementById('boot') &&
				!document.getElementById('boot').classList.contains('out'),
		),
		'still showing after ~1 s',
	);
	await p.waitForTimeout(1100);
	const gone = await p
		.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 4000 })
		.then(() => true)
		.catch(() => false);
	const el = Date.now() - t0;
	ok(gone, 'launch screen removed after it fades out (' + el + ' ms after start)');
	ok(el >= 1450, 'it stayed up for about 1.5 s (' + el + ' ms)');
	ok(el < 3200, 'and not much longer');
	ok(await p.evaluate(() => !!document.querySelector('.phone')), 'the app is underneath');
	ok(!errs.length, 'no JS errors ' + errs.join('|'));
	/* A light phone (theme System) or a saved Light choice gets a light launch screen, so the status bar above it matches */
	for (const [scheme, saved] of [
		['light', null],
		['dark', 'light'],
	]) {
		const lightCtx = await b.newContext({
			viewport: { width: 393, height: 852 },
			isMobile: true,
			colorScheme: scheme,
		});
		await lightCtx.addInitScript((saved) => {
			Object.defineProperty(navigator, 'webdriver', { get: () => false });
			if (saved) {
				localStorage.setItem('finora.theme', saved);
				/* the app keeps the theme from its saved settings, which the small key mirrors */
				localStorage.setItem(
					'finora.v1',
					JSON.stringify({ v: 1, txns: [], set: { theme: saved } }),
				);
			}
		}, saved);
		const lp = await lightCtx.newPage();
		await lp.goto('file://' + process.cwd() + '/index.html', { waitUntil: 'commit' });
		await lp.waitForSelector('#boot', { state: 'attached', timeout: 3000 });
		const lightBg = await lp.evaluate(
			() => getComputedStyle(document.getElementById('boot')).backgroundColor,
		);
		ok(
			lightBg == 'rgb(242, 242, 247)',
			'launch screen is light on a ' +
				scheme +
				' phone' +
				(saved ? ' with the Light theme' : '') +
				' (' +
				lightBg +
				')',
		);
		await lightCtx.close();
	}
	await b.close();
	console.log(bad ? 'SPLASH CHECKS FAILED' : 'ALL SPLASH CHECKS PASSED');
	process.exit(bad ? 1 : 0);
})();
