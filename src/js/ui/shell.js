/**
 * App shell
 *
 * Navigation items, layout mode (phone / framed / sidebar), theme and screen fitting.
 */

const SIDEBAR_ITEMS = [
	['Dashboard', 'house', 'home', 'home'],
	['Transactions', 'list', 'txns', 'txns'],
	['Income', 'briefcase', 'more', 'salary'],
	['Investments', 'chart-pie', 'inv', 'inv'],
	['Loans', 'hand-coins', 'more', 'loans'],
	['Net worth', 'scale', 'more', 'networth'],
	['Analytics', 'chart-column', 'an', 'an'],
	['Credit cards', 'credit-card', 'more', 'cards'],
	['Accounts', 'landmark', 'more', 'accounts'],
	['Import center', 'file-up', 'more', 'import'],
	['Reports', 'file-chart-column', 'more', 'reports'],
	['Settings', 'settings', 'more', 'settings'],
];

/** Reads env(safe-area-inset-<side>) in pixels (0 when the browser reports none). */
function readInset(side) {
	const probe = document.createElement('div');
	probe.style.cssText = `position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-${side})`;
	document.body.appendChild(probe);
	const inset = parseFloat(getComputedStyle(probe).paddingTop) || 0;
	probe.remove();
	return inset;
}

/* Home Screen app: iOS can report a window shorter than the screen. Measure it so the strip left below the window can be painted like the tab bar (portrait only).
   With the opaque status bar (top inset 0) the window is shorter than the screen by the status bar, and it still reaches the bottom edge, where the bottom inset is non-zero: that is not a short window. */
function fitScreen() {
	const B = document.body;
	if (!B) return;
	const sa = !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
	const full = B.classList.contains('full');
	const gap = screen.height - innerHeight;
	const reachesBottom = readInset('top') === 0 && readInset('bottom') > 0;
	B.classList.toggle('sa', sa && full);
	B.classList.toggle(
		'short',
		sa &&
			full &&
			!reachesBottom &&
			matchMedia('(orientation:portrait)').matches &&
			gap > 24 &&
			gap < 120,
	);
}

/** Measures the real top inset: it is 0 when iOS draws the status bar above the page, so the page does not pad for it again. */
function fitInsets() {
	if (!document.body) return;
	const top = readInset('top');
	const under = top > 0;
	/* env() is only non-zero when content really sits under the status bar / Dynamic Island */ document.documentElement.style.setProperty(
		'--sat',
		(under ? top : 0) + 'px',
	);
}

/** True on a phone, whichever way it is held: its screen is under 500 px wide in portrait (iOS keeps screen.width fixed). */
function isPhone() {
	return Math.min(screen.width, screen.height) < 500;
}

function setLayout() {
	fitInsets();
	const w = window.innerWidth;
	/* A phone always gets the full-screen app, also in landscape; the iPhone frame and the sidebar are for computers */
	const wide = w >= 760 && !isPhone();
	const desk = wide && appState && appState.set.view !== 'phone';
	const was = document.body.classList.contains('desk');
	document.body.classList.toggle('desk', desk);
	document.body.classList.toggle('full', !wide);
	document.body.classList.toggle('framed', wide && !desk);
	fitScreen();
	if (stageElement && was != desk) rerender();
}

/** The page markup: sidebar (desktop layout), status bar, stage for screens, tab bar and tooltip. */
function shellMarkup() {
	// The two parts are joined with a newline and a space, exactly as the old single template did.
	return [
		`<button class="vbtn" data-vw="auto">`,
		`${iconSvg('panel-left')} Sidebar view</button>`,
		`<div class="phone" id="ph">`,
		shellSidebar(),
		`<div class="phone-in">`,
		shellStatusBar(),
		`<div class="stage" id="stage">`,
		`</div>\n ${shellTabBar()}`,
		`<div class="tip" id="tip">`,
		`</div>`,
		`</div>`,
		`</div>`,
	].join('');
}

/** Desktop sidebar: logo, Add transaction, the NAV items and the view / lock buttons. */
function shellSidebar() {
	const items = SIDEBAR_ITEMS.map(([l, i, t, s]) =>
		[
			`<button class="sn" data-act="goTab" data-t="${t}" data-s="${s}" data-p="{}">`,
			iconSvg(i),
			`<span>${l}</span>`,
			`</button>`,
		].join(''),
	).join('');
	return [
		[
			`<aside class="side" aria-label="Sections">`,
			`<div class="logo">`,
			`<span class="lg">${iconSvg('wallet')}</span>`,
			`<b>Finora</b>`,
			`<span class="demo" style="margin-left:auto">Demo</span>`,
			`</div>`,
		].join(''),
		[
			`<button class="btn" data-act="add" style="margin:4px 0 10px">`,
			`${iconSvg('plus')} Add transaction</button>`,
			`<nav>${items}</nav>`,
		].join(''),
		[
			`<div class="sfoot">`,
			`<button class="sn" data-act="viewPhone">`,
			iconSvg('smartphone'),
			`<span>iPhone view</span>`,
			`</button>`,
			`<button class="sn" data-act="lockNow">`,
			iconSvg('lock'),
			`<span>Lock</span>`,
			`</button>`,
			`</div>`,
			`</aside>`,
		].join(''),
	].join('');
}

/** The fake iPhone status bar shown in the framed layout: clock, island and signal icons. */
function shellStatusBar() {
	return [
		`<div class="sbar" aria-hidden="true">`,
		`<span id="clk">`,
		`</span>`,
		`<span class="isl">`,
		`</span>`,
		`<span class="r">`,
		`${iconSvg('signal')}${iconSvg('wifi')}${iconSvg('battery-full')}`,
		`</span>`,
		`</div>`,
	].join('');
}

function shellTab(t) {
	return `<button class="tab" data-t="${t[0]}" data-act="tab">${iconSvg(t[2])}<span>${t[1]}</span></button>`;
}

/** Bottom tab bar: two tabs, the round add button, then the rest. */
function shellTabBar() {
	const left = TAB_DEFINITIONS.slice(0, 2).map(shellTab).join('');
	const right = TAB_DEFINITIONS.slice(2).map(shellTab).join('');
	return [
		`<nav class="tabbar" aria-label="Main">`,
		`${left}`,
		`<button class="fab" data-act="add" aria-label="Add transaction">${iconSvg('plus')}</button>`,
		`${right}`,
		`</nav>`,
	].join('');
}

/** Keeps the layout in step with window size, orientation and the safe-area insets. */
function wireLayoutListeners() {
	window.addEventListener('pageshow', () => {
		try {
			setLayout();
		} catch (error) {}
	});
	window.addEventListener('resize', setLayout);
	initKeyboard();
	addEventListener('pageshow', setLayout);
	addEventListener('orientationchange', () => setTimeout(setLayout, 300));
	/* iOS can report a short window or a zero safe area for the first moments after a cold launch, and again on
	   resume: measure again a few times and whenever the app becomes visible */
	[300, 1200, 3000].forEach((t) => setTimeout(setLayout, t));
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') setLayout();
	});
	/* With the theme set to System, the status bar follows the phone when its Light / Dark setting changes */
	matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
		if (appState && appState.set.theme === 'system') syncThemeColor('system');
	});
	document.querySelector('.vbtn').onclick = () => {
		appState.set.view = 'auto';
		saveState();
		setLayout();
	};
}

/** Shows the time in the fake status bar and refreshes it every 20 seconds. */
function startStatusClock() {
	const clk = () => {
		const d = new Date();
		document.getElementById('clk').textContent =
			d.getHours() + ':' + padTwoDigits(d.getMinutes());
	};
	clk();
	setInterval(clk, 20000);
}

/** One click, input and change listener for the whole app: runs actions.<name> / fieldHandlers.<name> from data attributes. */
function wireDelegatedEvents() {
	phoneElement.addEventListener('click', (event) => {
		const a = event.target.closest('[data-act]');
		if (!a || !phoneElement.contains(a)) return;
		const isCheckbox = a.tagName === 'INPUT' && a.type === 'checkbox';
		if (a.tagName === 'SELECT' || (a.tagName === 'INPUT' && !isCheckbox)) return;
		const f = actions[a.dataset.act];
		if (f) {
			f(a.dataset, a, event);
		} else console.warn('no action', a.dataset.act);
	});
	phoneElement.addEventListener('input', (event) => {
		const a = event.target.closest('[data-in]');
		if (a && fieldHandlers[a.dataset.in]) fieldHandlers[a.dataset.in](a, event);
	});
	phoneElement.addEventListener('change', (event) => {
		const a = event.target.closest('[data-ch]');
		if (a && fieldHandlers[a.dataset.ch]) fieldHandlers[a.dataset.ch](a, event);
	});
}

/** Chart tooltips: shows the data-tip text above the touched element and hides it again. */
function wireTooltip() {
	const tip = document.getElementById('tip');
	const showTip = (event) => {
		const el = event.target.closest && event.target.closest('[data-tip]');
		if (!el) {
			tip.style.display = 'none';
			return;
		}
		const r = el.getBoundingClientRect();
		const pr = tip.parentElement.getBoundingClientRect();
		tip.textContent = el.dataset.tip;
		tip.style.display = 'block';
		let x = r.left + r.width / 2 - pr.left;
		x = clamp(x, tip.offsetWidth / 2 + 6, pr.width - tip.offsetWidth / 2 - 6);
		tip.style.left = x + 'px';
		tip.style.top = r.top - pr.top - 4 + 'px';
	};
	phoneElement.addEventListener('pointerover', showTip);
	phoneElement.addEventListener('pointerdown', showTip);
	phoneElement.addEventListener('pointerout', (event) => {
		if (
			event.target.closest &&
			event.target.closest('[data-tip]') &&
			event.pointerType === 'mouse'
		)
			tip.style.display = 'none';
	});
	phoneElement.addEventListener('scroll', () => (tip.style.display = 'none'), true);
}

function shell() {
	document.body.innerHTML = shellMarkup();
	phoneElement = document.getElementById('ph');
	stageElement = document.getElementById('stage');
	setLayout();
	wireLayoutListeners();
	startStatusClock();
	wireDelegatedEvents();
	wireTooltip();
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			const d = phoneElement.querySelector('.dlg');
			if (d) return;
			if (openSheets.length) dismissSheet(openSheets[openSheets.length - 1]);
		}
	});
}

function applyTheme() {
	const t = appState.set.theme;
	const r = document.documentElement;
	if (t === 'system') {
		phoneElement.removeAttribute('data-mode');
		r.removeAttribute('data-theme');
	} else {
		phoneElement.dataset.mode = t;
		r.dataset.theme = t;
	}
	syncThemeColor(t);
	try {
		localStorage.setItem('finora.theme', t);
	} catch (error) {}
}

/**
 * Colour of the Home Screen status bar (and the browser toolbar): navy for a dark app, light grey for a light one,
 * whatever the phone's own setting is when the app's theme is set. iOS does not notice a change to the content of
 * a tag it already has (the bar kept its old colour until the app was reopened), so the tags are replaced by one
 * new tag each time, which iOS does pick up while the app is open.
 */
function syncThemeColor(theme) {
	const dark =
		theme === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : theme === 'dark';
	const colour = dark ? '#0B1220' : '#F2F2F7';
	const tags = document.querySelectorAll('meta[name="theme-color"]');
	if (tags.length === 1 && !tags[0].media && tags[0].content === colour) return;
	tags.forEach((tag) => tag.remove());
	const tag = document.createElement('meta');
	tag.name = 'theme-color';
	tag.content = colour;
	document.head.appendChild(tag);
}

actions.tab = (dataset) => switchTab(dataset.t);

actions.back = () => goBack();

actions.go = (dataset) => {
	if (openSheets.length) closeSheet();
	navigate(dataset.s, JSON.parse(dataset.p || '{}'));
};

actions.goTab = (dataset) => {
	if (openSheets.length) closeSheet();
	goToTab(
		dataset.t,
		dataset.s == dataset.t ? undefined : dataset.s,
		JSON.parse(dataset.p || '{}'),
	);
};

actions.viewPhone = () => {
	appState.set.view = 'phone';
	saveState();
	setLayout();
	toast('iPhone view · use “Sidebar view” at the top right for the wide layout');
};
