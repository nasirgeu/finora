/**
 * Automatic prices
 *
 * NAVs from AMFI's daily file, copied to this app's own repository (tools/nav-data.js). The whole
 * list is downloaded and nothing is sent, so nobody learns what the owner holds. It covers funds,
 * ETFs and, as an estimate, the gold rate. Nothing is fetched until something is linked, and a
 * price the owner types stays until AMFI publishes a newer one.
 */

const LIVE_URL = 'https://raw.githubusercontent.com/nasirgeu/finora/nav-data/';
const LIVE_CHECK_EVERY_MS = 3 * 36e5;
/** Older than this (a long weekend is four days) means the updates have stopped. */
const LIVE_STALE_DAYS = 5;

async function liveFile(name) {
	const response = await fetch(LIVE_URL + name, { cache: 'no-cache' });
	if (!response.ok) throw new Error('Not available');
	return response.json();
}

let liveListRequest = null;
let liveListAt = 0;

/** AMFI's list ({days, s: {code: [name, nav, date]}}), fetched at most every ten minutes. */
function liveList() {
	if (!liveListRequest || Date.now() - liveListAt > 6e5) {
		liveListAt = Date.now();
		liveListRequest = liveFile('navs.json');
		liveListRequest.catch(() => (liveListRequest = null));
	}
	return liveListRequest;
}

/** The NAVs ({code: nav}) of one past day. */
const liveDay = (date) => liveFile(`days/${date}.json`);

/** Linked own funds: {fundId: {code, name}}. */
const fundLinks = () => appState.mf.amfi || {};

function hasLiveLinks() {
	return (
		Object.keys(fundLinks()).length > 0 ||
		appState.stocks.some((holding) => holding.amfi) ||
		!!appState.goldRate.amfi
	);
}

/** True when AMFI's newest NAV seen is old: the daily job stopped, or the phone can't reach it. */
const isLiveStale = () =>
	hasLiveLinks() &&
	!!appState.liveDate &&
	daysBetween(appState.liveDate, TODAY_KEY) > LIVE_STALE_DAYS;

/** Keeps a NAV the owner typed: an official one replaces it only with a later date. */
function setTypedNav(fund, nav, date) {
	if (nav === appState.mf.nav[fund]) return;
	appState.mf.nav[fund] = nav;
	appState.mf.navDates = { ...appState.mf.navDates, [fund]: date };
}

/** The newest NAV date among the linked funds, or '' before the first update. */
function fundLiveDate() {
	const dates = Object.keys(fundLinks()).map((id) => (appState.mf.navDates || {})[id] || '');
	return dates.sort().pop() || '';
}

/** The newest NAV date among the linked ETFs, or ''. */
function etfLiveDate() {
	const dates = appState.stocks.filter((h) => h.amfi).map((h) => h.priceOn || '');
	return dates.sort().pop() || '';
}

function applyFundNavs(schemes) {
	const dates = (appState.mf.navDates = appState.mf.navDates || {});
	let changed = false;
	for (const [fund, link] of Object.entries(fundLinks())) {
		const [, nav, date] = schemes[link.code] || [];
		if (!(nav > 0) || date <= (dates[fund] || '')) continue;
		appState.mf.nav[fund] = nav;
		dates[fund] = date;
		if (date > (appState.mf.navDate || '')) {
			appState.mf.navDate = date;
			appState.mf.navAt = dateLabel(date);
		}
		changed = true;
	}
	return changed;
}

function applyEtfPrices(schemes) {
	let changed = false;
	for (const holding of appState.stocks.filter((h) => h.amfi)) {
		const [, nav, date] = schemes[holding.amfi.code] || [];
		if (!(nav > 0) || date <= (holding.priceOn || '')) continue;
		holding.price = nav;
		holding.priceOn = date;
		appState.stockAt = dateLabel(date);
		changed = true;
	}
	return changed;
}

/** The NAV of a scheme on a date, or the last one before it; 0 when the files have none. */
async function navBefore(list, code, date) {
	const days = list.days.filter((day) => day <= date).reverse();
	for (const day of days.slice(0, 6)) {
		const nav = (await liveDay(day))[code];
		if (nav > 0) return nav;
	}
	return 0;
}

/** Once a later NAV is out, the estimate is measured from the NAV of the day the rate was typed. */
async function calibrateGold(list) {
	const rate = appState.goldRate;
	if (!rate.amfi || !rate.calibrate || !(list.days.at(-1) > rate.calibrate)) return;
	const nav = await navBefore(list, rate.amfi.code, rate.calibrate);
	if (!nav) return;
	const { calibrate, ...kept } = appState.goldRate;
	appState.goldRate = { ...kept, nav, ratio: kept.k24 / nav };
}

/** A rate the owner types keeps its link and becomes the new starting point of the estimate. */
function typedGoldRate(k24) {
	const rate = appState.goldRate;
	const typed = { k24, at: TODAY_KEY, src: 'Entered by you on ' + dateLabel(TODAY_KEY) };
	if (!rate.amfi) return typed;
	return {
		...typed,
		amfi: rate.amfi,
		nav: rate.nav,
		ratio: k24 / rate.nav,
		calibrate: TODAY_KEY,
	};
}

/** The gold rate moves with the linked gold ETF, from the rate the owner last typed. */
function applyGoldRate(schemes) {
	const rate = appState.goldRate;
	const [, nav, date] = (rate.amfi && schemes[rate.amfi.code]) || [];
	if (!(nav > 0) || !(rate.ratio > 0) || date <= rate.at) return false;
	appState.goldRate = {
		...rate,
		k24: Math.round(nav * rate.ratio),
		nav,
		at: date,
		src: 'Estimated from a gold ETF on ' + dateLabel(date),
	};
	return true;
}

/** Copies newer NAVs into the linked funds, ETFs and gold rate; true when anything changed. */
function applyLivePrices(schemes) {
	const changed = [applyFundNavs(schemes), applyEtfPrices(schemes), applyGoldRate(schemes)];
	return changed.includes(true);
}

/** A SIP entry recorded before its day's NAV was out gets the first NAV published from its date. */
async function fixSipNavs(days) {
	let changed = false;
	for (const entry of appState.txns.filter((t) => t.navEst)) {
		const link = fundLinks()[String(entry.to).slice(3)];
		if (!link || !days.length || days[0] > entry.date) continue;
		for (const day of days.filter((d) => d >= entry.date)) {
			const nav = (await liveDay(day))[link.code];
			if (!(nav > 0)) continue;
			entry.nav = nav;
			delete entry.navEst;
			changed = true;
			break;
		}
	}
	return changed;
}

/** Saves fetched prices without counting them as the owner's changes (the backup reminder). */
function saveFetched() {
	const changedAt = appState.changedAt;
	saveState();
	appState.changedAt = changedAt;
}

/** Looks for newer prices. Quiet when offline, when nothing is linked or when it just looked. */
async function refreshLivePrices() {
	if (!hasLiveLinks() || Date.now() - (appState.liveCheckedAt || 0) < LIVE_CHECK_EVERY_MS) return;
	try {
		const list = await liveList();
		const wasStale = isLiveStale();
		appState.liveDate = list.days.at(-1);
		await calibrateGold(list);
		const newer = applyLivePrices(list.s);
		const fixed = await fixSipNavs(list.days);
		appState.liveCheckedAt = Date.now();
		saveFetched();
		if ((newer || fixed || wasStale !== isLiveStale()) && !openSheets.length) rerender();
	} catch (error) {
		// offline, or nothing published yet: the last prices stay, and the screens show their date
	}
}
