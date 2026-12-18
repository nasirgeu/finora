/**
 * Transactions list
 *
 * List and timeline views with filters and pagination.
 */

/** A filter state with nothing applied. */
function blankTransactionFilters() {
	return {
		q: '',
		type: 'all',
		cats: [],
		meths: [],
		accts: [],
		tags: [],
		sort: 'new',
		from: '',
		to: '',
		min: '',
		max: '',
		lim: 60,
	};
}

let transactionFilters = blankTransactionFilters();

/** True when a transaction passes the type, category, method, account, tag, date and amount filters. */
function txMatchesFilters(transaction, f) {
	const tags = f.tags || [];
	return (
		(f.type === 'all' || transaction.type == f.type) &&
		(!f.cats.length || f.cats.includes(mainCategoryOfTx(transaction))) &&
		(!f.meths.length || f.meths.includes(transaction.method)) &&
		(!f.accts.length ||
			f.accts.includes(transaction.acct) ||
			f.accts.includes(transaction.to)) &&
		(!tags.length || (transaction.tags || []).some((tag) => tags.includes(tag))) &&
		(!f.from || transaction.date >= f.from) &&
		(!f.to || transaction.date <= f.to) &&
		(!f.min || transaction.amt >= +f.min) &&
		(!f.max || transaction.amt <= +f.max)
	);
}

/** True when the search text appears in the merchant, category, note, method, tags, amount or reference. */
function txMatchesSearch(transaction, q) {
	if (!q) return true;
	return (
		transaction.mer +
		' ' +
		mainCategoryOfTx(transaction) +
		' ' +
		transaction.cat +
		' ' +
		transaction.note +
		' ' +
		transaction.method +
		' ' +
		(transaction.tags || []).join(' ') +
		' ' +
		transaction.amt +
		' ' +
		(transaction.ref || '')
	)
		.toLowerCase()
		.includes(q);
}

/** Transactions that match the search and the filters (the applied ones unless a draft is given), in the chosen order. */
function txFilter(f = transactionFilters) {
	const q = f.q.toLowerCase();
	let r = appState.txns.filter(
		(transaction) => txMatchesFilters(transaction, f) && txMatchesSearch(transaction, q),
	);
	if (f.sort === 'old') r = r.slice().reverse();
	if (f.sort === 'hi') r = r.slice().sort((a, b) => b.amt - a.amt);
	if (f.sort === 'lo') r = r.slice().sort((a, b) => a.amt - b.amt);
	return r;
}

/** How many filters are applied (a date range or an amount range counts as one each). */
function txActiveFilterCount(f) {
	return (
		f.cats.length +
		f.meths.length +
		f.accts.length +
		(f.tags || []).length +
		(f.from || f.to ? 1 : 0) +
		(f.min || f.max ? 1 : 0)
	);
}

/** "Today", "Yesterday" or a short date, shown above one day's transactions. */
function txDayLabel(date) {
	if (date == TODAY_KEY) return 'Today';
	if (date == addDays(TODAY_KEY, -1)) return 'Yesterday';
	return parseDateKey(date).toLocaleDateString('en-IN', {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		year: date.slice(0, 4) == TODAY_KEY.slice(0, 4) ? undefined : 'numeric',
	});
}

/** Opens one day group: the day label, what was spent that day, and the start of its list. */
function txDayHeader(r, date) {
	const day = sumBy(
		r.filter((x) => x.date == date && x.type === 'expense'),
		(x) => x.amt,
	);
	return [
		`<div class="sh day">`,
		`<span>${txDayLabel(date)}</span>`,
		`<span class="num">${day ? '−' + formatMoney(day) : ''}</span>`,
		`</div>`,
		`<div class="list">`,
	].join('');
}

/** The rows under a header per day (used when the list is sorted by date). */
function txRowsByDay(r, shown) {
	let html = '';
	let last = '';
	shown.forEach((t) => {
		if (t.date != last) {
			if (last) html += '</div>';
			html += txDayHeader(r, t.date);
			last = t.date;
		}
		html += transactionRow(t, { date: false });
	});
	if (last) html += '</div>';
	return html;
}

/** The rows as one flat list (used when the list is sorted by amount). */
function txRowsFlat(shown) {
	return `<div class="list">${shown.map((t) => transactionRow(t)).join('')}</div>`;
}

/** The "N transactions / In ... Out ..." line above the list. */
function txSummaryRow(r, s) {
	return [
		`<div class="flex small sub" style="justify-content:space-between;margin:2px 4px 6px">`,
		`<span>`,
		`${r.length.toLocaleString('en-IN')} ${r.length === 1 ? 'transaction' : 'transactions'}</span>`,
		`<span>In <b class="pos">${formatMoneyShort(s.inc)}</b> · Out <b>${formatMoneyShort(s.exp)}</b>`,
		`</span>`,
		`</div>`,
	].join('');
}

/** The "Show N more" button under the list, when more transactions match than are shown. */
function txShowMoreButton(r) {
	if (r.length <= transactionFilters.lim) return '';
	return [
		`<button class="btn plain" data-act="more" style="margin-top:6px">Show ${Math.min(60, r.length - transactionFilters.lim)} more</button>`,
	].join('');
}

/** The list view body: summary line, rows (grouped by day when sorted by date) and the "show more" button. */
function txListHTML() {
	const r = txFilter();
	const s = summariseTransactions(r);
	const shown = r.slice(0, transactionFilters.lim);
	const byDay = transactionFilters.sort === 'new' || transactionFilters.sort === 'old';
	const rows = byDay ? txRowsByDay(r, shown) : txRowsFlat(shown);
	const body = r.length
		? rows
		: emptyView(
				'search-x',
				'No matching transactions',
				'Try a different search or clear the filters.',
			);
	return txSummaryRow(r, s) + body + txShowMoreButton(r);
}

let transactionsView = 'list';
let timelineMonth = CURRENT_MONTH_KEY;

/** Month switcher at the top of the timeline (the next-month button is disabled in the current month). */
function timelineMonthNav() {
	const nextOff = timelineMonth >= CURRENT_MONTH_KEY ? 'disabled style="opacity:.3"' : '';
	return [
		[
			`<div class="card flex" style="justify-content:space-between;padding:8px 10px">`,
			`<button class="nbtn" data-act="tlm" data-d="-1" aria-label="Previous month">${iconSvg('chevron-left')}</button>`,
		].join(''),
		[
			`<b>${monthLabelLong(timelineMonth)}</b>`,
			`<button class="nbtn" data-act="tlm" data-d="1" aria-label="Next month" ${nextOff}>`,
			iconSvg('chevron-right'),
			`</button>`,
			`</div>`,
		].join(''),
	].join('');
}

/** Daily spending bar chart with the month's spent, average per day and peak day. */
function timelineChart(days, de, n) {
	const chart = barChart({
		labels: days.map((d) => String(+d.slice(8))),
		series: [{ name: 'Spent', col: 'var(--acc)', vals: de }],
		h: 120,
		maxLabels: 8,
	});
	return [
		`<div class="card">${chart}<div class="flex small sub" style="justify-content:space-between">`,
		`<span>Spent <b>${formatMoney(sumBy(de))}</b></span><span>Avg/day <b>${formatMoney(sumBy(de) / n)}</b></span>`,
		`<span>Peak <b>${formatMoney(Math.max(0, ...de))}</b></span></div></div>`,
	].join('');
}

/** One day on the timeline: its date, the day's spending and running month total, and its rows. */
function timelineDay(d, tx, cum) {
	const L = tx.filter((t) => t.date == d);
	const dayLabel = parseDateKey(d).toLocaleDateString('en-IN', {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
	});
	const spent = sumBy(
		L.filter((t) => t.type === 'expense'),
		(t) => t.amt,
	);
	return [
		`<div style="position:relative;margin-bottom:10px"><span class="dot" style="top:4px"></span>`,
		`<div class="flex small" style="justify-content:space-between;margin:0 4px 6px"><b>${dayLabel}</b>`,
		`<span class="sub">Day ${formatMoney(spent)} · month so far ${formatMoney(cum[d])}</span></div>`,
		`<div class="list">${L.map((t) => transactionRow(t, { date: false })).join('')}</div></div>`,
	].join('');
}

/** The timeline view body: month switcher, daily spending chart and one block per day with spending. */
function timelineHTML() {
	const tx = appState.txns.filter(
		(transaction) =>
			monthKeyOf(transaction.date) == timelineMonth &&
			transaction.type !== 'transfer' &&
			(!transactionFilters.cats.length ||
				transactionFilters.cats.includes(mainCategoryOfTx(transaction))),
	);
	const n = timelineMonth == CURRENT_MONTH_KEY ? TODAY.getDate() : daysInMonth(timelineMonth);
	const days = Array.from({ length: n }, (_, i) => dateInMonth(timelineMonth, i + 1));
	const de = days.map((d) =>
		sumBy(
			tx.filter((t) => t.date == d && t.type === 'expense'),
			(t) => t.amt,
		),
	);
	let run = 0;
	const rows = days
		.slice()
		.reverse()
		.filter((d) => tx.some((t) => t.date == d));
	const cum = {};
	days.forEach((d, i) => {
		run += de[i];
		cum[d] = run;
	});
	const dayRows =
		rows.map((d) => timelineDay(d, tx, cum)).join('') ||
		emptyView('calendar', 'No spending this month');
	// The three parts are joined with a newline and a space, exactly as the old single template did.
	return [
		timelineMonthNav(),
		timelineChart(days, de, n),
		`<div class="tl">${dayRows}</div>`,
	].join('\n ');
}

const TX_TYPE_CHIPS = [
	['all', 'All'],
	['expense', 'Expenses'],
	['income', 'Income'],
	['transfer', 'Transfers'],
];

const TX_SORT_LABELS = { new: 'Newest', old: 'Oldest', hi: 'Highest', lo: 'Lowest' };

/** Header buttons: select mode, SMS inbox (with a count of new messages) and import. */
function txnsHeaderButtons(nm) {
	const selecting = [
		`<button class="nbtn" data-act="selMode" aria-label="${selectMode ? 'Done selecting' : 'Select transactions'}">`,
		iconSvg(selectMode ? 'x' : 'list-checks'),
		`</button>`,
	].join('');
	const inbox = [
		`<button class="nbtn" ${navAttrs('inbox')} aria-label="SMS inbox" style="margin-left:6px">`,
		`${iconSvg('inbox')}${nm ? `<span class="dot">${nm}</span>` : ''}`,
		`</button>`,
	].join('');
	const importBtn = [
		`<button class="nbtn" ${navAttrs('import')} aria-label="Import statement" style="margin-left:6px">`,
		iconSvg('file-up'),
		`</button>`,
	].join('');
	return selecting + inbox + importBtn;
}

/** Search box with a clear button once something is typed. */
function txSearchBox() {
	const clear = transactionFilters.q
		? `<button class="lnk" data-act="txclr" aria-label="Clear">${iconSvg('x')}</button>`
		: '';
	return [
		`<div class="search">`,
		iconSvg('search'),
		`<input placeholder="Search merchant, category, amount, tag" value="${escapeHtml(transactionFilters.q)}" data-in="txq" aria-label="Search transactions">`,
		`${clear}`,
		`</div>`,
	].join('');
}

/** Type chips (All / Expenses / Income / Transfers) plus the Filters and Sort chips. */
function txTypeChips(nf) {
	const types = TX_TYPE_CHIPS.map(
		([v, l]) =>
			`<button class="chip ${transactionFilters.type == v ? 'on' : ''}" data-act="txtype" data-v="${v}">${l}</button>`,
	).join('');
	const filters = [
		`<button class="chip ${nf ? 'on' : ''}" data-act="txfilt">`,
		`${iconSvg('filter')}Filters${nf ? ' · ' + nf : ''}`,
		`</button>`,
	].join('');
	const sort = `<button class="chip" data-act="txsort">${iconSvg('arrow-down-up')}${TX_SORT_LABELS[transactionFilters.sort]}</button>`;
	return `<div class="chips">${types}${filters}${sort}</div>`;
}

/** "N selected / Select all shown / Clear" line, only while selecting. */
function txSelectBar() {
	if (!selectMode) return '';
	return [
		[
			`<div class="flex small" style="justify-content:space-between;margin:0 4px 6px">`,
			`<span>`,
			`<b>${selectedIds.size}</b> selected</span>`,
		].join(''),
		[
			`<span>`,
			`<button class="lnk" data-act="selAll">Select all shown</button> · <button class="lnk"`,
			` data-act="selNone">Clear</button>`,
			`</span>`,
			`</div>`,
		].join(''),
	].join('');
}

/** Bulk-action bar pinned under the list while selecting. */
function txBulkBar() {
	if (!selectMode) return '';
	return [
		`<div class="bulk" id="bulk"><b class="small bulk-count"><span>${selectedIds.size}</span> selected</b>`,
		`<button class="btn sm sec" data-act="bulkCat">${iconSvg('tag')}Category</button>`,
		`<button class="btn sm sec" data-act="bulkTag">${iconSvg('hash')}Tag</button>`,
		`<button class="btn sm sec" data-act="bulkMeth">${iconSvg('credit-card')}Method</button>`,
		`<button class="btn sm danger" data-act="bulkDel">${iconSvg('trash-2')}Delete</button></div>`,
	].join('');
}

/** The List view: search, chips, selection bar, the list itself and the bulk bar. */
function txListView(nf) {
	// The parts are joined with a newline and a space, exactly as the old single template did.
	return [
		txSearchBox(),
		txTypeChips(nf),
		txActiveFilterChips(transactionFilters),
		txSelectBar(),
		`<div id="txl">${txListHTML()}</div>${txBulkBar()}`,
	].join('\n ');
}

screens.txns = () => {
	const nf = txActiveFilterCount(transactionFilters);
	const nm = appState.inbox.filter((message) => message.st === 'new').length;
	const switcher = segmentedControl(
		'txv',
		[
			['list', 'List'],
			['timeline', 'Timeline'],
		],
		transactionsView,
	);
	return {
		title: 'Transactions',
		right: txnsHeaderButtons(nm),
		body: switcher + (transactionsView === 'timeline' ? timelineHTML() : txListView(nf)),
	};
};

actions.txv = (dataset) => {
	transactionsView = dataset.v;
	rerender();
};

actions.tlm = (dataset) => {
	const n = addMonths(timelineMonth, +dataset.d);
	if (n <= CURRENT_MONTH_KEY && n >= appState.start) {
		timelineMonth = n;
		rerender();
	}
};
