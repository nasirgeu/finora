// iphone-layout.js — iPhone 15 Home Screen layout: onboarding fits (Continue and Skip fully visible above
// the bottom edge), shell fills the screen, no horizontal scroll. Prints ALL IPHONE CHECKS PASSED
const { chromium } = require('playwright');
let bad = 0;
const ok = (c, m) => {
	console.log((c ? 'ok   ' : 'FAIL ') + m);
	if (!c) bad++;
};
/** Opens the demo app and returns the page; `standalone` mocks a Home Screen app, `sat` the top safe-area inset. */
async function openDemo(b, { w, h, standalone, sat, desktop }) {
	const ctx = await b.newContext({
		viewport: { width: w, height: h },
		screen: { width: w, height: h },
		deviceScaleFactor: 2,
		isMobile: !desktop,
		hasTouch: !desktop,
	});
	if (standalone)
		await ctx.addInitScript(() =>
			Object.defineProperty(navigator, 'standalone', { value: true }),
		);
	const p = await ctx.newPage();
	await p.goto('file://' + process.cwd() + '/index.html#demo');
	await p.waitForTimeout(500);
	for (let i = 0; i < 3; i++) await p.click('#obn', { timeout: 1500 }).catch(() => {});
	// the launch re-measures (300 ms, 1.2 s, 3 s) would reset a mocked inset: let them finish first
	await p.waitForTimeout(3300);
	await p.evaluate((top) => document.documentElement.style.setProperty('--sat', top + 'px'), sat);
	await p.waitForTimeout(100);
	return p;
}

/** Header gap and tab bar in Safari, on a Home Screen app, on a small phone and in the desktop frame. */
async function headerAndTabBarChecks(b) {
	const cases = [
		[
			'Safari (browser bars outside the page)',
			{ w: 393, h: 760, standalone: false, sat: 0 },
			8,
		],
		[
			'Home Screen app, iPhone 15 (inset 59)',
			{ w: 393, h: 852, standalone: true, sat: 59 },
			53,
		],
		[
			'Home Screen app, small phone (inset 20)',
			{ w: 375, h: 667, standalone: true, sat: 20 },
			14,
		],
		['desktop iPhone frame', { w: 1280, h: 900, standalone: false, sat: 0, desktop: true }, 52],
	];
	for (const [label, opts, gap] of cases) {
		const p = await openDemo(b, opts);
		const r = await p.evaluate(() => {
			const header = document.querySelector('.scr:last-child .nb');
			const bar = document.querySelector('.tabbar').getBoundingClientRect();
			const labels = [...document.querySelectorAll('.tabbar .tab span')].map(
				(e) => e.getBoundingClientRect().bottom,
			);
			return {
				pad: parseFloat(getComputedStyle(header).paddingTop),
				barH: Math.round(bar.height),
				labelsInside: Math.max(...labels) <= bar.bottom,
			};
		});
		ok(
			Math.abs(r.pad - gap) <= 1,
			label + ': header top gap is ' + r.pad + ' (expected ' + gap + ')',
		);
		if (!opts.desktop)
			ok(
				r.barH === 56 && r.labelsInside,
				label + ': tab bar is 56 tall and holds its labels',
			);
		await p.context().close();
	}
}

(async () => {
	const b = await chromium.launch();
	for (const [w, h, label] of [
		[393, 852, 'iPhone 15'],
		[375, 667, 'small (SE)'],
		[430, 932, 'Pro Max'],
	]) {
		for (const short of [0, 59]) {
			const ctx = await b.newContext({
				viewport: { width: w, height: h - short },
				screen: { width: w, height: h },
				deviceScaleFactor: 2,
				isMobile: true,
				hasTouch: true,
			});
			await ctx.addInitScript(() => {
				Object.defineProperty(navigator, 'standalone', { value: true });
			});
			const p = await ctx.newPage();
			const errs = [];
			p.on('pageerror', (e) => errs.push(e.message));
			await p.goto('file://' + process.cwd() + '/index.html');
			await p.waitForTimeout(600);
			const r = await p.evaluate(() => {
				const q = (s) => document.querySelector(s).getBoundingClientRect();
				const ph = q('.phone'),
					sk = q('#obs'),
					cn = q('#obn');
				return {
					ph: ph.height,
					skB: sk.bottom,
					cnB: cn.bottom,
					skT: sk.top,
					over: document.documentElement.scrollWidth > innerWidth,
					sa: document.body.classList.contains('sa'),
					short: document.body.classList.contains('short'),
					ih: innerHeight,
				};
			});
			if (true) {
				await p.evaluate(() => {
					FIN.state().set.onboarded = true;
					document.querySelector('.ob') && document.querySelector('.ob').remove();
				});
				await p.waitForTimeout(100);
				const tb = await p.evaluate(() => {
					const t = document.querySelector('.tabbar').getBoundingClientRect(),
						l = document.querySelector(
							'.tabbar .tab span, .tabbar .tab .lb, .tabbar .tab:last-child',
						);
					const ph = document.querySelector('.phone').getBoundingClientRect();
					return {
						tb: t.bottom,
						th: t.height,
						ph: ph.bottom,
						bg: getComputedStyle(document.documentElement).backgroundColor,
						tbg: getComputedStyle(document.querySelector('.tabbar')).backgroundColor,
					};
				});
				const LL = label + (short ? ' short window' : '');
				ok(
					Math.abs(tb.tb - tb.ph) <= 1,
					LL +
						': tab bar sits on the shell bottom (' +
						Math.round(tb.tb) +
						' vs ' +
						Math.round(tb.ph) +
						')',
				);
				ok(
					short ? r.short : !r.short,
					LL + ': short-window mode ' + (short ? 'on' : 'off'),
				);
			}
			const L = label + (short ? ' (window short by ' + short + ')' : '');
			ok(r.sa, L + ': Home Screen mode detected');
			ok(
				Math.abs(r.ph - (h - short)) <= 1,
				L + ': app shell matches the window (' + r.ph + ' for ' + (h - short) + ')',
			);
			ok(
				r.cnB <= r.ph && r.skT >= 0 && r.skB <= r.ph - 8,
				L +
					': Continue and Skip fully visible (Skip bottom ' +
					Math.round(r.skB) +
					' of ' +
					Math.round(r.ph) +
					')',
			);
			ok(!r.over, L + ': no horizontal scroll');
			ok(!errs.length, L + ': no JS errors');
			await ctx.close();
		}
	}
	await headerAndTabBarChecks(b);
	await b.close();
	console.log(bad ? 'IPHONE CHECKS FAILED' : 'ALL IPHONE CHECKS PASSED');
	process.exit(bad ? 1 : 0);
})();
