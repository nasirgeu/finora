/**
 * Home quick add
 *
 * Pills for the usual expenses and the one-time new-look note.
 */

/** The three expenses entered most often in the last 90 days (three times or more), each with its latest entry. */
function quickAddPicks() {
	const since = addDays(TODAY_KEY, -90);
	const groups = {};
	appState.txns.forEach((t) => {
		if (t.type !== 'expense' || t.date < since || t.date > TODAY_KEY) return;
		if (!t.mer || t.loan || t.rec || t.recId) return;
		const key = normaliseMerchant(t.mer);
		if (!key) return;
		const group = groups[key] || (groups[key] = { key, count: 0, last: t });
		group.count++;
		if (t.date + t.time > group.last.date + group.last.time) group.last = t;
	});
	return Object.values(groups)
		.filter((group) => group.count >= 3)
		.sort((a, b) => b.count - a.count)
		.slice(0, 3);
}

function quickAddPill({ key, last }) {
	const [icon, color] = CATS[mainCategoryOfTx(last)] || CATS.Other;
	return [
		`<button class="chip" data-act="quickPick" data-k="${key}">`,
		`<span style="color:${color}">${iconSvg(icon)}</span>`,
		`${escapeHtml(last.mer)} <span class="num sub">${formatMoney(last.amt)}</span></button>`,
	].join('');
}

/** Pills for the usual expenses. Each opens the form already filled in; nothing is saved until Save. */
function homeQuickAdd() {
	const picks = quickAddPicks();
	if (!picks.length) return '';
	return [
		`<div class="chips qa" role="group" aria-label="Quick add">`,
		picks.map(quickAddPill).join(''),
		`<button class="chip" data-act="add" aria-label="New transaction">${iconSvg('plus')}</button>`,
		`</div>`,
	].join('');
}

/** One-time note for people who used Finora before this look. */
function homeNewLookNote() {
	if (appState.set.seenLook || !appState.txns.length) return '';
	return [
		`<div class="newlook"><span>Fresh new look · Same data</span>`,
		`<button data-act="seenLook" aria-label="Dismiss">${iconSvg('x')}</button></div>`,
	].join('');
}

actions.seenLook = () => {
	appState.set.seenLook = true;
	saveState();
	rerender();
};

actions.quickPick = (dataset) => {
	const pick = quickAddPicks().find((group) => group.key === dataset.k);
	if (!pick) return;
	const { mer, amt, cat, sub, acct, method } = pick.last;
	txForm({ ...blankTxDraft(), mer, amt, cat, sub, acct, method });
};
