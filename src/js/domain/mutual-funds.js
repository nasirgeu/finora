/**
 * Mutual funds
 *
 * NAV history, unit holdings, XIRR and portfolio totals. NAVs are whatever the owner types
 * in.
 */

function isFundUsed(id) {
	return (
		(appState.sips || []).some((sip) => sip.fund == id) ||
		appState.txns.some((transaction) => transaction.to == 'mf:' + id)
	);
}

function visibleFunds(sel) {
	return FUND_DEFINITIONS.filter((f) => f.custom || isDemo() || isFundUsed(f.id) || f.id == sel);
}

// NAV / mutual funds
let navCache = {};

function syncFunds() {
	for (let i = FUND_DEFINITIONS.length - 1; i >= 0; i--)
		if (FUND_DEFINITIONS[i].custom) FUND_DEFINITIONS.splice(i, 1);
	(appState.cfunds || []).forEach((customFund) =>
		FUND_DEFINITIONS.push({
			id: customFund.id,
			name: customFund.name,
			plan: customFund.plan || '',
			cat: customFund.cat || 'Other',
			amc: customFund.amc || '',
			col: paletteColor(customFund.col || FUND_SWATCHES[0]),
			custom: true,
			n0: 1,
			mu: 0,
			sd: 0,
		}),
	);
}

function buildNav() {
	syncFunds();
	navCache = {};
	const R = seededRandom(appState.navSeed || 1357);
	const n = monthsBetween(appState.start, CURRENT_MONTH_KEY) + 1;
	for (const f of FUND_DEFINITIONS) {
		if (f.custom) continue;
		let v = f.n0;
		const a = [];
		for (let i = 0; i < n; i++) {
			a.push(v);
			const z = (R() + R() + R() - 1.5) * 2;
			v = v * Math.exp(f.mu / 12 - (f.sd * f.sd) / 2 + f.sd * z);
		}
		navCache[f.id] = a;
		if (!appState.mf.nav[f.id]) appState.mf.nav[f.id] = +a[n - 1].toFixed(4);
	}
}

/** True for a fund the owner added by hand: Finora knows only the NAV typed last. */
function isHandAddedFund(id) {
	return (appState.cfunds || []).some((customFund) => customFund.id == id);
}

/**
 * A purchase recorded into a hand-added fund keeps the NAV it was bought at, so its units do not move
 * when the NAV is updated. Purchases saved without one take the NAV entered now, which leaves their
 * value as it shows today.
 */
function lockFundPurchases(savedState) {
	const funds = new Set((savedState.cfunds || []).map((customFund) => 'mf:' + customFund.id));
	for (const transaction of savedState.txns || []) {
		if (!funds.has(transaction.to) || transaction.nav > 0) continue;
		const nav =
			savedState.mf && savedState.mf.nav && savedState.mf.nav[transaction.to.slice(3)];
		if (nav > 0) transaction.nav = nav;
	}
}

function navAt(fid, date) {
	const a = navCache[fid];
	if (!a) return appState.mf.nav[fid] || 0;
	const i = clamp(monthsBetween(appState.start, monthKeyOf(date)), 0, a.length - 1);
	return monthKeyOf(date) >= CURRENT_MONTH_KEY ? appState.mf.nav[fid] : a[i];
}

function xirr(cf) {
	if (cf.length < 2) return 0;
	let r = 0.1;
	for (let k = 0; k < 80; k++) {
		let f = 0;
		let df = 0;
		for (const [d, a] of cf) {
			const t = daysBetween(cf[0][0], d) / 365;
			f += a / (1 + r) ** t;
			df += (-t * a) / (1 + r) ** (t + 1);
		}
		if (!df) break;
		const nr = r - f / df;
		if (!isFinite(nr)) break;
		if (Math.abs(nr - r) < 1e-8) {
			r = nr;
			break;
		}
		r = Math.max(-0.95, nr);
	}
	return r * 100;
}

function fundHoldings(fid, upto) {
	const lots = appState.txns
		.filter(
			(transaction) => transaction.to == 'mf:' + fid && (!upto || transaction.date <= upto),
		)
		.sort((a, b) => a.date.localeCompare(b.date))
		.map((t) => ({ date: t.date, amt: t.amt, t }));
	lots.forEach((l) => {
		l.nav = l.t.nav || navAt(fid, l.date);
		l.units = l.nav ? l.amt / l.nav : 0;
	});
	const cf = (appState.cfunds || []).find((customFund) => customFund.id == fid);
	if (cf && (!upto || cf.since <= upto))
		lots.unshift({
			date: cf.since,
			amt: cf.inv,
			units: cf.units,
			nav: cf.units ? cf.inv / cf.units : 0,
		});
	const units = sumBy(lots, (l) => l.units);
	const inv = sumBy(lots, (l) => l.amt);
	const nav = upto ? navAt(fid, upto) : appState.mf.nav[fid];
	const val = units * nav;
	const x = upto ? 0 : xirr([...lots.map((l) => [l.date, -l.amt]), [TODAY_KEY, val]]);
	return {
		units,
		inv,
		val,
		gain: val - inv,
		ret: inv ? ((val - inv) / inv) * 100 : 0,
		xirr: x,
		lots,
		nav,
		avg: units ? inv / units : 0,
	};
}

function mutualFundSummary() {
	const fs = FUND_DEFINITIONS.map((f) => ({ ...f, ...fundHoldings(f.id) })).filter(
		(f) => f.units > 0,
	);
	const inv = sumBy(fs, (f) => f.inv);
	const val = sumBy(fs, (f) => f.val);
	const lots = fs.flatMap((f) => f.lots.map((l) => [l.date, -l.amt]));
	lots.sort((a, b) => a[0].localeCompare(b[0]));
	return {
		fs,
		inv,
		val,
		gain: val - inv,
		ret: inv ? ((val - inv) / inv) * 100 : 0,
		xirr: xirr([...lots, [TODAY_KEY, val]]),
	};
}
