/**
 * Spending calendar
 *
 * The Calendar view of Transactions: one month with each day's spending under its date, and the
 * expenses of the tapped day. It shares the month switcher with the timeline.
 */

let spendCalendarDay = TODAY_KEY;

/** What was spent on each date of a month, keyed by date. Only expenses count as spending. */
function spendByDate(month) {
	const spent = {};
	for (const transaction of appState.txns) {
		if (transaction.type === 'expense' && monthKeyOf(transaction.date) === month) {
			spent[transaction.date] = (spent[transaction.date] || 0) + transaction.amt;
		}
	}
	return spent;
}

/** The day listed under the grid: the tapped one, else today, else the last day with spending. */
function spendCalendarSelected(spent) {
	if (monthKeyOf(spendCalendarDay) === timelineMonth) return spendCalendarDay;
	if (timelineMonth === CURRENT_MONTH_KEY) return TODAY_KEY;
	return Object.keys(spent).sort().pop() || timelineMonth + '-01';
}

/** One date: its number and, when money was spent, the amount. */
function spendCalendarCell(date, amount, selected) {
	const classes = [
		amount ? 'has' : '',
		date === TODAY_KEY ? 'td' : '',
		date > TODAY_KEY && !amount ? 'o' : '',
		date === selected ? 'sel' : '',
	]
		.filter(Boolean)
		.join(' ');
	const spoken = amount ? formatMoney(amount) + ' spent' : 'nothing spent';
	return [
		`<button class="${classes}" data-act="spcDay" data-d="${date}"`,
		` aria-label="${dateLabel(date)}, ${spoken}" aria-pressed="${date === selected}">`,
		`${+date.slice(8)}<small>${amount ? formatMoneyCell(amount) : ''}</small>`,
		`</button>`,
	].join('');
}

/** Weekday headings (Monday first), blanks up to the 1st, then every date of the month. */
function spendCalendarGrid(spent, selected) {
	const heads = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
		.map((day) => `<div class="dh">${day}</div>`)
		.join('');
	const blanks = '<span></span>'.repeat((parseDateKey(timelineMonth + '-01').getDay() + 6) % 7);
	const cells = Array.from({ length: daysInMonth(timelineMonth) }, (_, i) => {
		const date = dateInMonth(timelineMonth, i + 1);
		return spendCalendarCell(date, spent[date], selected);
	}).join('');
	return `<div class="cal spend">${heads}${blanks}${cells}</div>`;
}

/** The month's total, the average per day so far and the days with no spending at all. */
function spendCalendarStats(spent) {
	const elapsed =
		timelineMonth === CURRENT_MONTH_KEY ? TODAY.getDate() : daysInMonth(timelineMonth);
	const soFar = Object.keys(spent).filter((date) => date <= TODAY_KEY);
	return [
		`<div class="spend-stats small sub">`,
		`<span>Spent <b>${formatMoney(sumBy(Object.values(spent)))}</b></span>`,
		`<span>Avg/day <b>${formatMoney(sumBy(soFar, (date) => spent[date]) / elapsed)}</b></span>`,
		`<span>No-spend days <b>${elapsed - soFar.length}</b></span>`,
		`</div>`,
	].join('');
}

/** The heading with the tapped day's total, and that day's expenses. */
function spendCalendarDayList(date, amount) {
	const rows = appState.txns
		.filter((transaction) => transaction.date === date && transaction.type === 'expense')
		.map((transaction) => transactionRow(transaction, { date: false }))
		.join('');
	return [
		`<div class="sh"><span>${txDayLabel(date)}</span>`,
		`<span class="num">${amount ? '−' + formatMoney(amount) : ''}</span></div>`,
		`<div class="list">${rows || emptyView('wallet', 'Nothing spent on this day')}</div>`,
	].join('');
}

/** The calendar view body: month switcher, the month grid with its totals and the tapped day. */
function spendCalendarHTML() {
	const spent = spendByDate(timelineMonth);
	const selected = spendCalendarSelected(spent);
	return [
		timelineMonthNav(),
		`<div class="card">${spendCalendarGrid(spent, selected)}${spendCalendarStats(spent)}</div>`,
		spendCalendarDayList(selected, spent[selected]),
	].join('\n ');
}

actions.spcDay = (dataset) => {
	spendCalendarDay = dataset.d;
	rerender();
};
