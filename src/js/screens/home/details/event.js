/**
 * Home detail sheet: upcoming event
 *
 * Opens from an upcoming bill or event, with its action buttons, and the month picker.
 */

actions.evt = (dataset) => {
	const e = JSON.parse(dataset.e);
	eventSheet(e);
};

function eventSheet(e) {
	sheet({
		title: e.kind,
		body: eventSheetBody(e),
	});
}

/** Sheet body for an event: icon, name, amount, due date and the buttons that fit its kind. */
function eventSheetBody(e) {
	// The parts are joined with a newline and a space, exactly as the old single template did
	// (including the empty line and the trailing space).
	return [eventHeadCard(e), '', eventActionButtons(e), ''].join('\n ');
}

/** The card with the event's icon, name, amount and when it is due. */
function eventHeadCard(e) {
	const due = e.paid
		? 'Paid'
		: daysBetween(TODAY_KEY, e.d) >= 0
			? 'Due in ' + daysBetween(TODAY_KEY, e.d) + ' days'
			: 'Overdue';
	return [
		[
			`<div class="card" style="text-align:center">`,
			`<span class="ib" style="--c:var(--acc);margin:0 auto 8px;width:52px;height:52px;border-radius:14px">${iconSvg(e.ic)}</span>`,
		].join(''),
		`<div style="font-weight:600;font-size:17px">${escapeHtml(e.name)}</div>`,
		`<div class="big num" style="margin:6px 0">${e.amt ? formatMoney(e.amt) : '—'}</div>`,
		`<div class="sub">${dateLabel(e.d)} · ${due}</div></div>`,
	].join('');
}

/** The buttons for an event: mark a bill paid, pay a card bill, or jump to the loan, deposits or funds. */
function eventActionButtons(e) {
	return [
		e.kind === 'Bill' && !e.paid && e.ref
			? `<button class="btn" data-act="payRec" data-id="${e.ref}">${iconSvg('check')} Mark as paid</button>`
			: '',
		e.kind === 'Card bill'
			? `<button class="btn" data-act="payCard" data-id="${e.ref}">${iconSvg('credit-card')} Pay bill</button>`
			: '',
		e.kind === 'EMI'
			? `<button class="btn sec" ${navAttrs('loan', { id: e.ref })}>View loan</button>`
			: '',
		e.kind === 'FD maturity'
			? `<button class="btn sec" ${navAttrs('fd')}>View deposits</button>`
			: '',
		e.kind === 'Salary'
			? `<button class="btn sec" data-act="editSalRem">${iconSvg('calendar')} Change salary day</button>`
			: '',
		e.kind === 'Salary'
			? `<button class="btn danger" data-act="salRemOff" style="margin-top:8px">${iconSvg('bell-off')} Turn off this reminder</button>`
			: '',
		e.kind === 'SIP'
			? `<button class="btn sec" ${navAttrs('mf')}>View mutual funds</button>`
			: '',
	].join('');
}

/* reminders are in-app only: nothing to schedule */
actions.hmk = (dataset) => {
	const c = monthlyAggregates();
	const k = addMonths(
		homeMonthPick && c.by[homeMonthPick] ? homeMonthPick : CURRENT_MONTH_KEY,
		+dataset.d,
	);
	if (k > CURRENT_MONTH_KEY || k < appState.start) return;
	homeMonthPick = k == CURRENT_MONTH_KEY ? null : k;
	rerender();
};
