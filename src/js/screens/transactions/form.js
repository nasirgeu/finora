/**
 * Add and edit transaction form
 *
 * The form layout: one function per group of fields, the form body and the sheet that opens
 * it.
 */

actions.add = () => txForm();

/** <option> list of accounts and cards (and, with `inclInv`, funds, PPF, FDs and gold) with `sel` picked. */
function acctOpts(sel, inclInv) {
	const o = [
		...appState.accounts.map((account) => [account.id, account.name]),
		...appState.cards.map((card) => [card.id, card.name + ' (card)']),
	];
	if (inclInv) {
		visibleFunds(String(sel || '').startsWith('mf:') ? sel.slice(3) : '').forEach((f) =>
			o.push(['mf:' + f.id, f.name]),
		);
		o.push(['ppf', 'PPF']);
		appState.fds.forEach((fixedDeposit) =>
			o.push(['fd:' + fixedDeposit.id, fixedDeposit.bank + ' FD']),
		);
		appState.gold.forEach((goldHolding) =>
			o.push(['gold:' + goldHolding.id, 'Gold · ' + goldHolding.type]),
		);
	}
	return o
		.map(
			([v, l]) =>
				`<option value="${v}" ${v == sel ? 'selected' : ''}>${escapeHtml(l)}</option>`,
		)
		.join('');
}

/** <option> list of categories for the transaction type, with `sel` picked. */
function catOpts(type, sel) {
	const l =
		type === 'income'
			? INCOME_CATEGORIES
			: type === 'transfer'
				? TRANSFER_CATEGORIES
				: EXPENSE_CATEGORIES;
	const cur = type === 'expense' ? mainCategoryOf(sel) : sel;
	return (
		l
			.map(
				(c) =>
					`<option ${c == cur || (type === 'income' && c === 'Income') ? 'selected' : ''}>${escapeHtml(c)}</option>`,
			)
			.join('') +
		(type === 'expense' ? '<option value="__new">＋ New category…</option>' : '')
	);
}

/** An empty expense, used when the form opens without a transaction. */
function blankTxDraft() {
	return {
		type: 'expense',
		amt: '',
		mer: '',
		cat: 'Food',
		acct: defaultAccountId(),
		method: 'UPI',
		date: TODAY_KEY,
		time: new Date().toTimeString().slice(0, 5),
		tags: [],
		note: '',
		to: '',
	};
}

const TX_TYPES = [
	['expense', 'Expense'],
	['income', 'Income'],
	['transfer', 'Transfer'],
];

const TX_REPEATS = ['Never', 'Monthly', 'Quarterly', 'Yearly'];

/** Names for where a possible duplicate came from, used in the duplicate warning. */
const TX_DUP_SOURCES = {
	import: 'a statement import',
	sms: 'a bank SMS',
	manual: 'a manual entry',
	recurring: 'a recurring payment',
	demo: 'your data',
};

/** Expense / Income / Transfer switch at the top of the form. */
function txTypeSwitch(type) {
	const buttons = TX_TYPES.map(
		([v, l]) =>
			`<button type="button" data-tv="${v}" class="${v == type ? 'on' : ''}">${l}</button>`,
	).join('');
	return `<div class="seg" id="tt">${buttons}</div>`;
}

/**
 * Big amount input and the inline error line under it. On a touch screen nothing is focused by itself, so
 * the keyboard opens only when the amount is tapped.
 */
function txAmountRow(t) {
	const focus = matchMedia('(pointer: coarse)').matches ? '' : ' autofocus';
	return [
		[
			`<div style="text-align:center;margin:6px 0 14px">`,
			`<input class="amtin num" id="fa" type="number" inputmode="decimal" min="0" step="0.01" placeholder="₹0" value="${t.amt || ''}" aria-label="Amount"${focus}>`,
			`</div>`,
		].join(''),
		`<div class="amt-preview" id="fap" aria-live="polite"></div>`,
		`<div class="err" style="display:none"></div>`,
	].join('');
}

/** The expense categories used most in the last six months (up to six), for one-tap picking. */
function frequentCategories(type) {
	if (type !== 'expense') return [];
	const since = addDays(TODAY_KEY, -180);
	const counts = {};
	appState.txns.forEach((transaction) => {
		if (transaction.type !== 'expense' || transaction.date < since) return;
		const main = mainCategoryOfTx(transaction);
		counts[main] = (counts[main] || 0) + 1;
	});
	return Object.keys(counts)
		.filter((name) => EXPENSE_CATEGORIES.includes(name))
		.sort((a, b) => counts[b] - counts[a])
		.slice(0, 6);
}

/** Chips for the most used categories, with the chosen one switched on. */
function txQuickCategoryChips(type, selected) {
	return frequentCategories(type)
		.map(
			(name) =>
				`<button type="button" class="chip ${name === selected ? 'on' : ''}" data-qc="${escapeHtml(name)}">${escapeHtml(name)}</button>`,
		)
		.join('');
}

/** The row that holds those chips (refilled when the type or the category changes). */
function txQuickCategoryRow(t, type) {
	const selected = type === 'expense' ? mainCategoryOf(t.cat) : '';
	return `<div class="chips wrap" id="fcqw">${txQuickCategoryChips(type, selected)}</div>`;
}

/** Titles used before (most used first), offered while typing the title. */
function txMerchantSuggestions() {
	const counts = {};
	const names = {};
	appState.txns.forEach((transaction) => {
		if (transaction.type === 'transfer' || !transaction.mer) return;
		const key = normaliseMerchant(transaction.mer);
		counts[key] = (counts[key] || 0) + 1;
		if (!names[key]) names[key] = transaction.mer;
	});
	const options = Object.keys(counts)
		.filter((key) => key)
		.sort((a, b) => counts[b] - counts[a])
		.slice(0, 40)
		.map((key) => `<option value="${escapeHtml(names[key])}"></option>`)
		.join('');
	return `<datalist id="fml">${options}</datalist>`;
}

/** Title and category fields with the line that shows the suggested category. Opens the .form wrapper. */
function txTitleGroup(t, type) {
	return [
		[
			`<div class="form">`,
			`<div class="fl">`,
			`<label>`,
			`<span>Title</span>`,
			`<input id="fm" list="fml" autocomplete="off" placeholder="Swiggy, Rent, Salary" value="${escapeHtml(t.mer)}" maxlength="60">`,
			`</label>`,
			txMerchantSuggestions(),
		].join(''),
		`<label><span>Category</span><select id="fc">${catOpts(type, t.cat)}</select></label>`,
		`<div class="hint" id="fsug" style="margin:0;padding:0 14px 8px"></div></div>`,
	].join('');
}

/** Account, "To" (transfers only), NAV (buying a hand-added fund) and payment-method fields. */
function txAccountGroup(t, type) {
	const methods = PAYMENT_METHODS.map(
		(m) => `<option ${m == t.method ? 'selected' : ''}>${m}</option>`,
	).join('');
	return [
		[
			`<div class="fl">`,
			`<label>`,
			`<span id="fal">${type === 'transfer' ? 'From' : 'Account'}</span>`,
			`<select id="fac">${acctOpts(t.acct)}</select>`,
			`</label>`,
		].join(''),
		[
			`<label id="ftol" style="${type === 'transfer' ? '' : 'display:none'}">`,
			`<span>To</span>`,
			`<select id="fto">`,
			`<option value="">Choose</option>`,
			acctOpts(t.to, true),
			`</select>`,
			`</label>`,
		].join(''),
		[
			`<label id="fnvl" style="display:none">`,
			`<span>NAV paid ₹</span>`,
			`<input id="fnv" type="number" inputmode="decimal" min="0" step="0.0001">`,
			`</label>`,
		].join(''),
		`<label><span>Paid with</span><select id="fme">${methods}</select></label></div>`,
	].join('');
}

/** Today / Yesterday shortcuts above the date field. */
function txDateShortcuts(date) {
	const days = [
		['Today', TODAY_KEY],
		['Yesterday', addDays(TODAY_KEY, -1)],
	];
	const chips = days.map(
		([label, value]) =>
			`<button type="button" class="chip ${date === value ? 'on' : ''}" data-dq="${value}">${label}</button>`,
	);
	return `<div class="chips wrap" id="fdq">${chips.join('')}</div>`;
}

/** The date shortcuts and the date field. */
function txDateGroup(t) {
	return [
		txDateShortcuts(t.date),
		[
			`<div class="fl">`,
			`<label>`,
			`<span>Date</span>`,
			`<input id="fd" type="date" value="${t.date}" max="${addDays(TODAY_KEY, 365)}">`,
			`</label></div>`,
		].join(''),
	].join('');
}

/** "One-time purchase" switch (new entries only). */
function txOneTimeSwitch() {
	return [
		[
			`<div id="fotw">`,
			`<div class="fl">`,
			`<label>`,
			`<span>One-time purchase</span>`,
			`<span class="grow">`,
			`</span>`,
			`<span class="tg">`,
			`<input type="checkbox" id="fot">`,
			`<i>`,
			`</i>`,
			`</span>`,
			`</label>`,
			`</div>`,
		].join(''),
		[
			`<p class="hint"`,
			` style="margin:6px 4px 0">Bike, phone… kept out of monthly spending and added as an asset.</p>`,
			`</div>`,
		].join(''),
	].join('');
}

/** "Repeats" picker that also schedules a recurring payment (new entries only). */
function txRepeatPicker() {
	const options = TX_REPEATS.map((x) => `<option>${x}</option>`).join('');
	return `<div class="fl"><label><span>Repeats</span><select id="frp">${options}</select></label></div>`;
}

/** Tags and note fields. */
function txTagsNote(t) {
	return [
		[
			`<div class="fl">`,
			`<label>`,
			`<span>Tags</span>`,
			`<input id="ftg" placeholder="family, trip" value="${escapeHtml((t.tags || []).join(', '))}">`,
			`</label>`,
		].join(''),
		[
			`<label style="align-items:flex-start">`,
			`<span style="padding-top:13px">Note</span>`,
			`<textarea id="fn" placeholder="Optional">${escapeHtml(t.note)}</textarea>`,
			`</label>`,
			`</div>`,
		].join(''),
	].join('');
}

/**
 * The rarely used fields (time, one-time, repeats, tags, note), folded under "More details" and already
 * open when the entry has tags or a note. Closes the .form wrapper.
 */
function txExtraGroup(t, isNew) {
	const open = Boolean(t.note || (t.tags || []).length);
	const oneTime = isNew ? txOneTimeSwitch() : '';
	const repeats = isNew && !t.noRepeat ? txRepeatPicker() : '';
	return [
		`<button type="button" class="morebtn" id="fmore" aria-expanded="${open}">`,
		`More details${iconSvg('chevron-right')}</button>`,
		`<div class="fold${open ? ' open' : ''}" id="ffold">`,
		`<div class="fl"><label><span>Time</span><input id="fti" type="time" value="${t.time}"></label></div>`,
		oneTime + repeats + txTagsNote(t),
		`</div></div>`,
	].join('');
}

/** Note shown when the transaction already has a receipt photo. */
function txReceiptNote(t) {
	return t.receipt
		? `<div class="note">${iconSvg('paperclip')}<div>Receipt attached</div></div>`
		: '';
}

/** "Save & add another": saves the entry and keeps the form open for the next one (new entries only). */
function txAddAnotherButton() {
	return `<button type="button" class="btn sec" id="fsm">Save &amp; add another</button>`;
}

/** Sheet body of the transaction form. */
function txFormBody(t, isNew, type) {
	// The sections are joined with a newline and a space, exactly as the old single template did.
	return [
		txTypeSwitch(type),
		txAmountRow(t),
		txQuickCategoryRow(t, type),
		txTitleGroup(t, type),
		txAccountGroup(t, type),
		txDateGroup(t),
		txExtraGroup(t, isNew),
		txReceiptNote(t),
		`<div class="ffoot" id="ffoot">${isNew ? txAddAnotherButton() : ''}</div>`,
	].join('\n ');
}

/**
 * Opens the add / edit transaction sheet. `t` is the transaction to edit; without an id it is a
 * new entry (prefilled when `t` has fields); `label` overrides the sheet title.
 */
function txForm(t, label) {
	const isNew = !t || !t.id;
	t = t || blankTxDraft();
	const state = { type: t.type, catTouched: !isNew };
	sheet({
		title: label || (isNew ? 'Add transaction' : 'Edit transaction'),
		ok: 'Save',
		full: true,
		body: txFormBody(t, isNew, state.type),
		mount(sheetBody, overlay) {
			txWireTypeSwitch(sheetBody, state);
			txWireFundNav(sheetBody, state, t);
			txWireCategory(sheetBody, state);
			txWireTitleSuggestion(sheetBody, state);
			txWireAccountMethod(sheetBody);
			txWireAmountError(sheetBody);
			txWireAmountPreview(sheetBody);
			txWireQuickCategories(sheetBody, state);
			txWireDateShortcuts(sheetBody);
			txWireMore(sheetBody);
			txWireSaveBar(sheetBody, overlay);
			txWireAmountEntry(sheetBody, overlay);
			if (isNew) {
				txWireMerchantAutofill(sheetBody, state);
				txWireSaveAndAddAnother(sheetBody, overlay, state);
			}
			// backing out asks first, but only when something was changed
			state.baseline = txFormSnapshot(sheetBody);
			overlay.dirty = () => txFormSnapshot(sheetBody) !== state.baseline;
		},
		onOk(sheetBody) {
			state.keepOpen = state.addAnother;
			state.addAnother = false;
			txNudgeAmount(sheetBody);
			return submitTxForm(sheetBody, t, isNew, state);
		},
	});
}

/** After saving an expense, warns (a moment later) when its category budget is nearly used up or exceeded. */
function budgetAlert(t) {
	if (t.type !== 'expense') return;
	const budget = appState.budgets.find((budget) => budget.cat == mainCategoryOf(t.cat));
	if (!budget) return;
	const bi = budgetInfo(budget);
	const th = [
		[100, 'exceeded'],
		[95, '95% used'],
		[85, '85% used'],
		[70, '70% used'],
	].find(([p]) => bi.pct >= p);
	if (th)
		setTimeout(
			() =>
				toast(
					`${budget.cat} budget ${th[1]} · ${formatMoney(bi.left)} left`,
					null,
					'gauge',
				),
			2700,
		);
}
