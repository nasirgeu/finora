/**
 * Automatic SIP entries
 *
 * A SIP has a known fund, amount, date and account, so Finora records the purchase itself on the
 * SIP date, or the next time the app is opened. `sip.upTo` is the date dealt with so far: nothing
 * on or before it is recorded again, so a deleted entry stays deleted and nothing older than the
 * SIP (or than this feature) is added.
 */

/** Monthly SIPs run every month; quarterly ones every third month from their first date. */
function isSipMonth(sip, month) {
	if (sip.freq !== 'Quarterly') return true;
	const first = nextDate(sip.day, sip.start || appState.start + '-01');
	const since = monthsBetween(monthKeyOf(first), month);
	return since >= 0 && since % 3 === 0;
}

/** The dates a SIP falls due after `after`, up to and including `upTo`. */
function sipDueDates(sip, after, upTo) {
	const dates = [];
	for (let month = monthKeyOf(after); month <= monthKeyOf(upTo); month = addMonths(month, 1)) {
		const date = dateInMonth(month, sip.day);
		if (date > after && date <= upTo && isSipMonth(sip, month)) dates.push(date);
	}
	return dates;
}

/**
 * The transfer that already covers the instalment due on `date`: one this SIP recorded, or one of
 * the same amount (within 1%) entered by hand, in that month or within three days of the date.
 */
function sipEntryFor(sip, date) {
	return appState.txns.find(
		(transaction) =>
			transaction.to === 'mf:' + sip.fund &&
			(transaction.sip
				? transaction.sip === sip.id
				: Math.abs(transaction.amt - sip.amt) <= Math.max(1, sip.amt / 100)) &&
			(monthKeyOf(transaction.date) === monthKeyOf(date) ||
				Math.abs(daysBetween(transaction.date, date)) <= 3),
	);
}

/** The recorded SIP entry a statement debit would repeat: same account and amount, within 3 days. */
function sipEntryForDebit(acct, amt, date) {
	return appState.txns.find(
		(transaction) =>
			transaction.sip &&
			transaction.acct === acct &&
			transaction.amt === amt &&
			Math.abs(daysBetween(transaction.date, date)) <= 3,
	);
}

/** The purchase for one instalment. A hand-added fund keeps the NAV entered now as an estimate. */
function newSipEntry(sip, date) {
	const entry = {
		id: generateId('t'),
		date,
		time: '09:00',
		amt: Math.round(sip.amt),
		type: 'transfer',
		cat: 'Investment',
		sub: '',
		mer: 'SIP · ' + findById(FUND_DEFINITIONS, sip.fund).name,
		method: 'Bank transfer',
		acct: sip.acct,
		to: 'mf:' + sip.fund,
		note: '',
		tags: [],
		ref: '',
		src: 'recurring',
		receipt: '',
		loan: '',
		rec: '',
		recId: '',
		sip: sip.id,
	};
	const nav = appState.mf.nav[sip.fund];
	if (isHandAddedFund(sip.fund) && nav > 0) entry.nav = nav;
	// the NAV of this date may not be out yet: it is put right when AMFI publishes it
	if (isHandAddedFund(sip.fund)) entry.navEst = 1;
	entry.fp = fingerprintOf(entry);
	return entry;
}

/**
 * Records every instalment that has fallen due since the last look and returns the new entries.
 * SIPs that are off, or do not record themselves, move on too, so switching one on adds no past.
 */
function recordDueSips() {
	const added = [];
	for (const sip of appState.sips) {
		const after = sip.upTo;
		const records = sip.on && sip.auto !== false;
		const usable =
			findById(appState.accounts, sip.acct) && findById(FUND_DEFINITIONS, sip.fund);
		// its account or fund is gone: keep the date so nothing is lost once that is put right
		if (records && !usable) continue;
		sip.upTo = after > TODAY_KEY ? after : TODAY_KEY;
		if (!after || !records) continue;
		for (const date of sipDueDates(sip, after, TODAY_KEY)) {
			if (sipEntryFor(sip, date)) continue;
			const entry = newSipEntry(sip, date);
			appState.txns.unshift(entry);
			added.push(entry);
			logAudit('Recorded SIP', entry.mer + ' ' + entry.amt);
		}
	}
	if (added.length) sortTransactions(appState);
	return added;
}
