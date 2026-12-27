/**
 * Home sections: recent, due this week and insights
 *
 * Recent transactions, what is due this week and the insights list.
 */

/** The five latest transactions. */
function homeRecentSection() {
	const rows =
		appState.txns
			.slice(0, 5)
			.map((t) => transactionRow(t))
			.join('') || emptyView('list', 'No transactions yet');
	return [
		`<div class="recent">`,
		`<div class="sh">`,
		`<span>Recent transactions</span>`,
		`<a data-act="goTab" data-t="txns" data-s="txns" data-p="{}">View all</a>`,
		`</div>`,
		`<div class="list">${rows}</div>`,
		`</div>`,
	].join('');
}

/** Bills, EMIs, SIPs, card dues and reminders of the next seven days. Nothing due, no section. */
function homeUpcomingSection() {
	const due = upcoming(TODAY_KEY, addDays(TODAY_KEY, 7)).filter(
		(e) => !e.paid && !e.inflow && (e.amt > 0 || e.kind === 'Reminder'),
	);
	if (!due.length) return '';
	return [
		`<div>`,
		`<div class="sh">`,
		`<span>Due this week</span>`,
		`<a ${navAttrs('reminders')}>Reminders</a>`,
		`</div>`,
		`<div class="list">${due.map(homeUpcomingRow).join('')}</div>`,
		`</div>`,
	].join('');
}

/** Icon colour for an upcoming event: green for inflows, then a colour per kind. */
function homeEventColor(e) {
	return e.inflow
		? 'var(--pos)'
		: e.kind === 'EMI'
			? 'var(--c-brown)'
			: e.kind === 'SIP'
				? 'var(--c-indigo)'
				: e.kind === 'Reminder'
					? 'var(--warn)'
					: 'var(--c-periwinkle)';
}

/** One upcoming event row; tapping it opens the event sheet. */
function homeUpcomingRow(e) {
	return listItem({
		icon: dataChip(e.ic, homeEventColor(e)),
		t1: escapeHtml(e.name),
		t2: e.kind + ' · ' + relativeDayLabel(e.d),
		rt: e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${formatMoney(e.amt)}</span>` : '',
		act: 'evt',
		ds: `data-e="${escapeHtml(JSON.stringify(e))}"`,
	});
}

/** The Finora AI insights list (top five). */
function homeInsightsSection() {
	return [
		`<div class="span">`,
		`<div class="sh">`,
		`<span>Insights</span>`,
		`</div>`,
		`<div class="list">${insightList(5)}</div>`,
		`</div>`,
	].join('');
}
