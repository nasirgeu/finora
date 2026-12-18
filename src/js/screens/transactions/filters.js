/**
 * Search and filters
 *
 * Text search, type chips, active-filter chips, sort options and the Filters sheet.
 */

fieldHandlers.txq = (element) => {
	transactionFilters.q = element.value;
	transactionFilters.lim = 60;
	const l = document.getElementById('txl');
	l.innerHTML = txListHTML();
};

actions.txclr = () => {
	transactionFilters.q = '';
	rerender();
};

actions.txtype = (dataset) => {
	transactionFilters.type = dataset.v;
	transactionFilters.lim = 60;
	rerender();
};

actions.more = () => {
	transactionFilters.lim += 60;
	const l = document.getElementById('txl');
	l.innerHTML = txListHTML();
};

const TX_SORT_OPTIONS = [
	['new', 'Newest first'],
	['old', 'Oldest first'],
	['hi', 'Highest amount'],
	['lo', 'Lowest amount'],
];

/** Sheet body for "Sort by": one row per order, with a tick on the current one. */
function txSortBody() {
	const rows = TX_SORT_OPTIONS.map(([v, l]) =>
		listItem({
			t1: l,
			rt: transactionFilters.sort == v ? iconSvg('check', 'acc') : '',
			act: 'txsortv',
			ds: `data-v="${v}"`,
			cls: 'noic',
		}),
	).join('');
	return `<div class="list">${rows}</div>`;
}

actions.txsort = () => {
	sheet({
		title: 'Sort by',
		body: txSortBody(),
	});
};

actions.txsortv = (dataset) => {
	transactionFilters.sort = dataset.v;
	closeSheet();
	rerender();
};

/* ---------- date presets ---------- */

/** Shortcuts for the date range: [label, from, to]. */
function txDatePresets() {
	const month = CURRENT_MONTH_KEY;
	const lastMonth = addMonths(month, -1);
	const fyStartMonth = (appState.set && appState.set.fyStart) || 4;
	const fy = financialYearOf(month);
	const fyFrom = fy + '-' + padTwoDigits(fyStartMonth) + '-01';
	const fyTo = dateInMonth(addMonths(fyFrom.slice(0, 7), 11), 31);
	return [
		['Today', TODAY_KEY, TODAY_KEY],
		['Last 7 days', addDays(TODAY_KEY, -6), TODAY_KEY],
		['This month', month + '-01', dateInMonth(month, 31)],
		['Last month', lastMonth + '-01', dateInMonth(lastMonth, 31)],
		['Last 3 months', addMonths(month, -2) + '-01', dateInMonth(month, 31)],
		[fyStartMonth === 1 ? 'This year' : 'This FY', fyFrom, fyTo],
	];
}

/** A date in short form, with the year when it is not this year. */
function txFilterDate(date) {
	return date.slice(0, 4) === TODAY_KEY.slice(0, 4) ? dateLabelShort(date) : dateLabel(date);
}

/** The preset name when the range matches one, else "1 Dec – 15 Dec", "From 1 Dec" or "Until 15 Dec". */
function txDateRangeLabel(f) {
	const preset = txDatePresets().find(([, from, to]) => from === f.from && to === f.to);
	if (preset) return preset[0];
	if (f.from && f.to) return txFilterDate(f.from) + ' – ' + txFilterDate(f.to);
	return f.from ? 'From ' + txFilterDate(f.from) : 'Until ' + txFilterDate(f.to);
}

/** "₹500 – ₹5,000", "Over ₹500" or "Under ₹5,000". */
function txAmountRangeLabel(f) {
	const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');
	if (f.min && f.max) return rupees(f.min) + ' – ' + rupees(f.max);
	return f.min ? 'Over ' + rupees(f.min) : 'Under ' + rupees(f.max);
}

/* ---------- applied filters, shown under the chips ---------- */

/** One removable chip: tapping it takes that filter off. */
function txRemovableChip(label, key, value) {
	return [
		`<button class="chip on" data-act="txrm" data-k="${key}" data-v="${escapeHtml(value || '')}">`,
		`${escapeHtml(label)}${iconSvg('x')}`,
		`</button>`,
	].join('');
}

/** The applied filters as removable chips with a Clear all at the end (nothing when none is applied). */
function txActiveFilterChips(f) {
	const chips = [];
	if (f.from || f.to) chips.push(txRemovableChip(txDateRangeLabel(f), 'range'));
	if (f.min || f.max) chips.push(txRemovableChip(txAmountRangeLabel(f), 'amount'));
	f.cats.forEach((c) => chips.push(txRemovableChip(c, 'cats', c)));
	f.meths.forEach((m) => chips.push(txRemovableChip(m, 'meths', m)));
	f.accts.forEach((a) => chips.push(txRemovableChip(accountName(a), 'accts', a)));
	(f.tags || []).forEach((tag) => chips.push(txRemovableChip('#' + tag, 'tags', tag)));
	if (!chips.length) return '';
	chips.push(`<button class="chip" data-act="txclrall">Clear all</button>`);
	return `<div class="chips">${chips.join('')}</div>`;
}

actions.txrm = (dataset) => {
	const f = transactionFilters;
	if (dataset.k === 'range') {
		f.from = '';
		f.to = '';
	} else if (dataset.k === 'amount') {
		f.min = '';
		f.max = '';
	} else {
		f[dataset.k] = (f[dataset.k] || []).filter((value) => value !== dataset.v);
	}
	f.lim = 60;
	rerender();
};

/** Takes every filter off (the search text and the type chip have their own controls). */
function txClearFilters(f) {
	f.cats = [];
	f.meths = [];
	f.accts = [];
	f.tags = [];
	f.from = '';
	f.to = '';
	f.min = '';
	f.max = '';
	f.lim = 60;
}

actions.txclrall = () => {
	txClearFilters(transactionFilters);
	rerender();
};

/* ---------- the Filters sheet ---------- */

/** The tags used on transactions, most used first (at most 20). */
function txKnownTags() {
	const counts = {};
	appState.txns.forEach((transaction) =>
		(transaction.tags || []).forEach((tag) => (counts[tag] = (counts[tag] || 0) + 1)),
	);
	return Object.keys(counts)
		.sort((a, b) => counts[b] - counts[a] || a.localeCompare(b))
		.slice(0, 20);
}

/** A copy of the applied filters that the sheet edits; nothing changes until Apply. */
function txFilterDraft() {
	const f = { ...blankTransactionFilters(), ...transactionFilters };
	return { ...f, cats: [...f.cats], meths: [...f.meths], accts: [...f.accts], tags: [...f.tags] };
}

/** Filter chips for a list of values; chips for values already in draft[key] are switched on. */
function txFilterChips(draft, values, key, labelOf = (v) => v) {
	return values
		.map((v) =>
			[
				`<button class="chip ${draft[key].includes(v) ? 'on' : ''}" data-fk="${key}" data-fv="${escapeHtml(v)}">`,
				escapeHtml(labelOf(v)),
				`</button>`,
			].join(''),
		)
		.join('');
}

/** A heading followed by a wrapped row of chips. */
function txFilterGroup(title, chips) {
	return `<div class="sh">${title}</div><div class="chips wrap">${chips}</div>`;
}

/** Date shortcuts and the two date inputs (the first block of the Filters sheet). */
function txFilterDates(draft) {
	const presets = txDatePresets()
		.map(([label, from, to]) =>
			[
				`<button class="chip ${draft.from === from && draft.to === to ? 'on' : ''}" data-rng="${from}|${to}">`,
				label,
				`</button>`,
			].join(''),
		)
		.join('');
	return [
		`<div class="sh">Date</div>`,
		`<div class="chips wrap">${presets}</div>`,
		`<div class="g2">`,
		`<input type="date" class="inp box" id="ff" value="${draft.from}" aria-label="From">`,
		`<input type="date" class="inp box" id="ft" value="${draft.to}" aria-label="To">`,
		`</div>`,
	].join('');
}

/** Minimum and maximum amount in rupees. */
function txFilterAmounts(draft) {
	return [
		`<div class="sh">Amount</div>`,
		`<div class="g2">`,
		`<input type="number" inputmode="numeric" min="0" class="inp box" id="fmin" placeholder="Min ₹" value="${draft.min}" aria-label="Minimum amount">`,
		`<input type="number" inputmode="numeric" min="0" class="inp box" id="fmax" placeholder="Max ₹" value="${draft.max}" aria-label="Maximum amount">`,
		`</div>`,
	].join('');
}

/** Category, payment-method, account and tag chip groups. */
function txFilterGroups(draft) {
	const tags = txKnownTags();
	return [
		txFilterGroup(
			'Categories',
			txFilterChips(draft, [...EXPENSE_CATEGORIES, 'Income', 'Transfers'], 'cats'),
		),
		txFilterGroup('Payment method', txFilterChips(draft, PAYMENT_METHODS, 'meths')),
		txFilterGroup(
			'Account',
			txFilterChips(
				draft,
				[...appState.accounts, ...appState.cards].map((a) => a.id),
				'accts',
				accountName,
			),
		),
		tags.length
			? txFilterGroup(
					'Tags',
					txFilterChips(draft, tags, 'tags', (tag) => '#' + tag),
				)
			: '',
	].join('');
}

/** Sheet body for Filters. The blocks are joined with a newline and a space, as the old template did. */
function txFilterBody(draft) {
	return [
		txFilterDates(draft),
		txFilterAmounts(draft),
		`<div class="err" style="display:none"></div>`,
		txFilterGroups(draft),
	].join('\n ');
}

/** Reads the date and amount inputs into the draft. */
function txReadDraftInputs(sheetBody, draft) {
	draft.from = sheetBody.querySelector('#ff').value;
	draft.to = sheetBody.querySelector('#ft').value;
	draft.min = sheetBody.querySelector('#fmin').value;
	draft.max = sheetBody.querySelector('#fmax').value;
}

/** Updates the highlighted date shortcut and the "Show N" button from the draft. */
function txRefreshFilterSheet(sheetBody, overlay, draft) {
	txReadDraftInputs(sheetBody, draft);
	sheetBody.querySelectorAll('[data-rng]').forEach((chip) => {
		const [from, to] = chip.dataset.rng.split('|');
		chip.classList.toggle('on', draft.from === from && draft.to === to);
	});
	const count = txFilter(draft).length;
	overlay.querySelector('[data-x=ok]').textContent = 'Show ' + count.toLocaleString('en-IN');
}

/** Chip taps toggle a value in the draft; date shortcuts fill the two date inputs. */
function txFilterWireChips(sheetBody, overlay, draft) {
	sheetBody.addEventListener('click', (event) => {
		const chip = event.target.closest('[data-fk]');
		if (chip) {
			const key = chip.dataset.fk;
			const value = chip.dataset.fv;
			draft[key] = draft[key].includes(value)
				? draft[key].filter((x) => x !== value)
				: [...draft[key], value];
			chip.classList.toggle('on');
		}
		const range = event.target.closest('[data-rng]');
		if (range) {
			const [from, to] = range.dataset.rng.split('|');
			const alreadyOn = draft.from === from && draft.to === to;
			sheetBody.querySelector('#ff').value = alreadyOn ? '' : from;
			sheetBody.querySelector('#ft').value = alreadyOn ? '' : to;
		}
		txRefreshFilterSheet(sheetBody, overlay, draft);
	});
	sheetBody.addEventListener('input', () => txRefreshFilterSheet(sheetBody, overlay, draft));
}

/** The sheet's Cancel button is relabelled Reset: it clears every filter. */
function txFilterWireReset(overlay) {
	overlay.querySelector('[data-x=cancel]').addEventListener('click', () => {
		txClearFilters(transactionFilters);
		rerender();
	});
}

/** The problem with the dates or amounts in the draft, or an empty string. */
function txFilterDraftError(draft) {
	if (draft.from && draft.to && draft.from > draft.to)
		return 'The start date is after the end date.';
	if (draft.min && draft.max && +draft.min > +draft.max)
		return 'The minimum amount is more than the maximum.';
	return '';
}

actions.txfilt = () => {
	const draft = txFilterDraft();
	sheet({
		title: 'Filters',
		ok: 'Show ' + txFilter(draft).length.toLocaleString('en-IN'),
		cancel: 'Reset',
		body: txFilterBody(draft),
		mount(sheetBody, overlay) {
			txFilterWireChips(sheetBody, overlay, draft);
			txFilterWireReset(overlay);
		},
		onOk(sheetBody) {
			txReadDraftInputs(sheetBody, draft);
			const problem = txFilterDraftError(draft);
			if (problem) return showFormError(sheetBody, problem);
			Object.assign(transactionFilters, {
				cats: draft.cats,
				meths: draft.meths,
				accts: draft.accts,
				tags: draft.tags,
				from: draft.from,
				to: draft.to,
				min: draft.min,
				max: draft.max,
				lim: 60,
			});
			rerender();
		},
	});
};
