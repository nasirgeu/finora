/**
 * Home detail sheet: overall progress
 *
 * Opens from the row under the net worth card: actual savings, family savings and debt repaid.
 */

actions.progDet = () => {
	const v = savingsInfo();
	sheet({
		title: 'Overall progress',
		ok: 'Done',
		nocancel: true,
		body: progressSheetBody(v),
	});
};

/** The total, what it is made of and the month progress tracking starts. */
function progressSheetBody(v) {
	return [
		`<div class="card" style="margin:0 0 12px">`,
		`<div class="tiny sub">Tracking progress, not money you hold</div>`,
		`<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${formatMoney(v.progress)}</div>`,
		`</div>`,
		`<div class="list">${progressRows(v)}</div>`,
		`<p class="hint" style="margin-top:10px">${progressTrackingText()}</p>`,
	].join('');
}

/** One row per part of the total, each opening its screen. */
function progressRows(v) {
	return [
		['Actual savings', 'Everything you own today', v.actual, 'scale', 'var(--acc)', 'networth'],
		[
			'Family savings',
			'Money given to family as saving',
			v.fam,
			'users',
			'var(--c-pink)',
			'given',
		],
		[
			'Debt reduction',
			'Loan principal you have repaid',
			v.debt,
			'hand-coins',
			'var(--c-teal)',
			'loans',
		],
	]
		.map(([t1, t2, amount, icon, colour, go]) =>
			listItem({ icon: dataChip(icon, colour), t1, t2, rt: formatMoney(amount), go }),
		)
		.join('');
}

/** "Progress tracking starts January 2027", or what has been saved since it started. */
function progressTrackingText() {
	const from = appState.set.trackFrom || '2027-01';
	if (CURRENT_MONTH_KEY < from) return 'Progress tracking starts ' + monthLabelLong(from);
	const c = monthlyAggregates();
	const saved = sumBy(
		c.keys.filter((k) => k >= from),
		(k) => c.by[k].sav,
	);
	return `Since ${monthLabelLong(from)} you have saved ${formatMoneyShort(saved)}`;
}
