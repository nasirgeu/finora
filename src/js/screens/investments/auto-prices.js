/**
 * Automatic updates
 *
 * The sheet where the owner links each fund, ETF and the gold rate to its AMFI scheme.
 */

/** What can be linked: {kind: 'mf'|'etf'|'gold', id, name, link, date}. */
function autoPriceItems() {
	const funds = (appState.cfunds || []).map((fund) => ({
		kind: 'mf',
		id: fund.id,
		name: fund.name,
		link: fundLinks()[fund.id],
		date: (appState.mf.navDates || {})[fund.id],
	}));
	const etfs = appState.stocks
		.filter((holding) => holding.type === 'ETF')
		.map((holding) => ({
			kind: 'etf',
			id: holding.id,
			name: holding.name,
			link: holding.amfi,
			date: holding.priceOn,
		}));
	const gold = appState.gold.length
		? [
				{
					kind: 'gold',
					id: '',
					name: 'Gold rate',
					link: appState.goldRate.amfi,
					date: appState.goldRate.at,
				},
			]
		: [];
	return [...funds, ...etfs, ...gold];
}

function autoPriceItemRow(item) {
	const status = item.link
		? `${escapeHtml(item.link.name)}${item.date ? ' · ' + dateLabel(item.date) : ''}`
		: 'Typed by you · tap to choose its scheme';
	return listItem({
		icon: actionChip(item.link ? 'refresh-cw' : 'pencil'),
		t1: escapeHtml(item.name),
		t2: status,
		act: 'pickScheme',
		ds: `data-kind="${item.kind}" data-id="${item.id}"`,
		chev: 1,
	});
}

/** The row on the Mutual funds, Stocks and Gold screens that opens the sheet. */
function autoPricesRow() {
	const linked = autoPriceItems().filter((item) => item.link).length;
	const row = listItem({
		icon: actionChip('refresh-cw'),
		t1: 'Automatic updates',
		t2: linked ? `${linked} updating from AMFI each day` : 'Off · prices are typed by you',
		act: 'autoPrices',
		chev: 1,
	});
	return `<div class="list">${row}</div>`;
}

/** Shown when the daily update has stopped, so old prices are not mistaken for today's. */
function staleNote() {
	if (!isLiveStale()) return '';
	return noteBox(
		`<b>Prices haven’t updated since ${dateLabel(appState.liveDate)}.</b> Check you are online. You can still type prices until the updates come back.`,
		'triangle-alert',
	).replace('class="note"', 'class="note warn"');
}

actions.autoPrices = () => {
	const items = autoPriceItems();
	sheet({
		title: 'Automatic updates',
		nocancel: true,
		ok: 'Done',
		full: true,
		body: [
			items.length
				? `<div class="list">${items.map(autoPriceItemRow).join('')}</div>`
				: emptyView('refresh-cw', 'Nothing to update', 'Add a fund, an ETF or gold first.'),
			`<p class="hint">Once a day Finora downloads AMFI’s whole NAV list. Nothing about you is sent. `,
			`The gold rate is an estimate: it moves with a gold ETF from the rate you last typed. `,
			`You can still type any price; it stays until a newer NAV is published.</p>`,
		].join(''),
	});
};

/** How to tell the right scheme from its look-alikes: its NAV is close to the one already typed. */
function pickerHint(item) {
	const price =
		item.kind === 'mf'
			? appState.mf.nav[item.id]
			: item.kind === 'etf' && findById(appState.stocks, item.id).price;
	const now = price > 0 ? ` Yours is now ₹${price}, so its NAV should be close to that.` : '';
	return 'Pick the one you hold: Direct or Regular, Growth or IDCW.' + now;
}

/** The item whose scheme is being chosen. */
let pickingItem = null;

/** Schemes whose names hold the most of the words searched; Direct Growth first among equals. */
function matchSchemes(schemes, query) {
	const clean = (text) => ' ' + text.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
	const words = clean(query).split(' ').filter(Boolean);
	if (!words.length) return [];
	return Object.entries(schemes)
		.map(([code, [name, nav, date]]) => {
			const text = clean(name);
			const hits = words.filter((word) => text.includes(' ' + word)).length;
			const liked = (text.includes(' direct') ? 1 : 0) + (text.includes(' growth') ? 1 : 0);
			// the shortest name first: “Nifty 50” before “Nifty Next 50”
			const length = clean(name.split(' · ')[0]).split(' ').length;
			return { code, name, nav, date, hits, liked, length };
		})
		.filter((scheme) => scheme.hits >= Math.max(1, words.length - 1))
		.sort(
			(a, b) =>
				b.hits - a.hits ||
				b.liked - a.liked ||
				a.length - b.length ||
				a.name.localeCompare(b.name),
		)
		.slice(0, 30);
}

function schemeRow(scheme) {
	return listItem({
		t1: escapeHtml(scheme.name),
		t2: 'NAV of ' + dateLabel(scheme.date),
		rt: '₹' + Number(scheme.nav).toFixed(4),
		act: 'linkScheme',
		ds: `data-code="${escapeHtml(scheme.code)}"`,
	});
}

async function showSchemes(sheetBody) {
	const results = sheetBody.querySelector('#asr');
	try {
		const list = await liveList();
		const found = matchSchemes(list.s, sheetBody.querySelector('#asq').value);
		results.innerHTML = found.length
			? `<div class="list">${found.map(schemeRow).join('')}</div>`
			: '<p class="hint">No scheme matches. Try fewer words.</p>';
	} catch (error) {
		results.innerHTML =
			'<p class="hint">Couldn’t load AMFI’s list. Check you are online and try again.</p>';
	}
}

fieldHandlers.amfiSearch = (input) => showSchemes(input.closest('.sb'));

actions.pickScheme = (dataset) => {
	pickingItem = autoPriceItems().find(
		(item) => item.kind === dataset.kind && item.id === dataset.id,
	);
	const query = pickingItem.kind === 'gold' ? 'gold etf' : pickingItem.name;
	const stop = pickingItem.link
		? '<button class="btn sec" data-act="unlinkScheme">Stop updating this one</button>'
		: '';
	sheet({
		title: 'Choose scheme',
		cancel: 'Back',
		full: true,
		body: [
			`<div class="search">${iconSvg('search')}`,
			`<input id="asq" data-in="amfiSearch" value="${escapeHtml(query)}" aria-label="Search AMFI schemes">`,
			`</div>${stop}`,
			`<p class="hint">${pickerHint(pickingItem)}</p>`,
			`<div id="asr"><p class="hint">Loading…</p></div>`,
		].join(''),
		mount: showSchemes,
	});
};

/** The gold estimate starts from the typed rate and the ETF's NAV of that same day. */
async function linkGoldRate(link, list, latestNav) {
	const rate = appState.goldRate;
	const nav = (await navBefore(list, link.code, rate.at)) || latestNav;
	appState.goldRate = { ...rate, amfi: link, nav, ratio: rate.k24 / nav, calibrate: rate.at };
}

/** Why the gold rate can't be linked yet, or ''. */
function goldLinkProblem() {
	const rate = appState.goldRate;
	const typed = /^(Entered|Estimated)/.test(rate.src || '');
	if (typed && daysBetween(rate.at, TODAY_KEY) <= 30) return '';
	return 'Type today’s gold rate first, so the estimate starts right';
}

/** Saves the link and applies the official NAV straight away. */
async function linkItem(item, code) {
	const list = await liveList();
	const [name, nav] = list.s[code];
	const link = { code, name };
	if (item.kind === 'mf') {
		appState.mf.amfi = { ...fundLinks(), [item.id]: link };
		delete (appState.mf.navDates || {})[item.id];
	} else if (item.kind === 'etf') {
		const holding = findById(appState.stocks, item.id);
		holding.amfi = link;
		delete holding.priceOn;
	} else await linkGoldRate(link, list, nav);
	appState.liveDate = list.days.at(-1);
	await calibrateGold(list);
	applyLivePrices(list.s);
	await fixSipNavs(list.days);
	logAudit('Linked automatic price', item.name + ' → ' + name);
	saveState();
}

/** Closes the picker and its list, then shows the list again with the new state. */
function reopenAutoPrices(message) {
	closeSheet();
	closeSheet();
	rerender();
	actions.autoPrices();
	toast(message);
}

actions.linkScheme = async (dataset) => {
	const item = pickingItem;
	if (!item) return;
	const problem = item.kind === 'gold' ? goldLinkProblem() : '';
	if (problem) {
		toast(problem);
		return;
	}
	pickingItem = null;
	try {
		await linkItem(item, dataset.code);
		reopenAutoPrices('Now updating by itself');
	} catch (error) {
		pickingItem = item;
		toast('Couldn’t link it. Check you are online.');
	}
};

actions.unlinkScheme = () => {
	const item = pickingItem;
	if (!item) return;
	if (item.kind === 'mf') delete appState.mf.amfi[item.id];
	else if (item.kind === 'etf') delete findById(appState.stocks, item.id).amfi;
	else {
		const { amfi, ratio, nav, calibrate, ...typed } = appState.goldRate;
		appState.goldRate = typed;
	}
	saveState();
	reopenAutoPrices('You type this one now');
};
