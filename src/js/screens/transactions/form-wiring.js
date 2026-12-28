/**
 * Transaction form behaviour
 *
 * Live behaviour of the open form: type switch, category picker, title suggestions, account
 * and method rules, amount errors and preview, quick categories, date shortcuts, autofill from the
 * last entry with the same title, "Save & add another" and what counts as a change.
 */

/** Everything the owner can change in the form, as one string. */
function txFormSnapshot(sheetBody) {
	const type = sheetBody.querySelector('#tt .on');
	const fields = [...sheetBody.querySelectorAll('input, select, textarea')].map((field) =>
		field.type === 'checkbox' ? String(field.checked) : field.value,
	);
	return JSON.stringify([type && type.dataset.tv, fields]);
}

/** A Save that looks inactive until there is an amount (a tap then says why). */
function txWireAmountEntry(sheetBody, overlay) {
	const amount = sheetBody.querySelector('#fa');
	const save = overlay.querySelector('[data-x=ok]');
	const dim = () => {
		const isReady = parseFloat(amount.value) >= 1;
		save.classList.toggle('off', !isReady);
		save.setAttribute('aria-disabled', String(!isReady));
	};
	amount.addEventListener('input', dim);
	dim();
}

/** "More details" opens and closes the rarely used fields. */
function txWireMore(sheetBody) {
	const button = sheetBody.querySelector('#fmore');
	button.addEventListener('click', () => {
		const open = sheetBody.querySelector('#ffold').classList.toggle('open');
		button.setAttribute('aria-expanded', String(open));
	});
}

/** Moves Save from the sheet's header to a bar at the bottom, where a thumb reaches it. */
function txWireSaveBar(sheetBody, overlay) {
	const save = overlay.querySelector('[data-x=ok]');
	save.replaceWith(document.createElement('span'));
	save.className = 'btn';
	sheetBody.querySelector('#ffoot').append(save);
}

/** Shakes the amount when Save is tapped without a usable one. */
function txNudgeAmount(sheetBody) {
	const amount = sheetBody.querySelector('#fa');
	if (parseFloat(amount.value) >= 1) return;
	amount.classList.remove('nudge');
	void amount.offsetWidth;
	amount.classList.add('nudge');
	haptic();
}

/** Switching Expense / Income / Transfer reloads the categories and shows or hides "To". */
function txWireTypeSwitch(sheetBody, state) {
	const tt = sheetBody.querySelector('#tt');
	tt.addEventListener('click', (event) => {
		const b = event.target.closest('[data-tv]');
		if (!b) return;
		state.type = b.dataset.tv;
		tt.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x == b));
		sheetBody.querySelector('#fc').innerHTML = catOpts(
			state.type,
			state.type === 'income' ? 'Income' : state.type === 'transfer' ? 'Transfer' : 'Food',
		);
		sheetBody.querySelector('#ftol').style.display = state.type === 'transfer' ? '' : 'none';
		sheetBody.querySelector('#fal').textContent =
			state.type === 'transfer' ? 'From' : 'Account';
		state.catTouched = false;
	});
}

/**
 * Buying into a hand-added fund asks for the NAV paid (filled with the current one, or with the one
 * already kept on the entry being edited). Comes after txWireTypeSwitch, which sets the type.
 */
function txWireFundNav(sheetBody, state, t) {
	const to = sheetBody.querySelector('#fto');
	const row = sheetBody.querySelector('#fnvl');
	const nav = sheetBody.querySelector('#fnv');
	let shownFor = '';
	const show = () => {
		const id = txHandAddedFund(state.type, to.value);
		row.style.display = id ? '' : 'none';
		if (!id || id === shownFor) return;
		shownFor = id;
		nav.value = (t.id && t.to === to.value && t.nav) || appState.mf.nav[id] || '';
	};
	to.addEventListener('change', show);
	sheetBody.querySelector('#tt').addEventListener('click', show);
	show();
}

/** Picking a category marks it as chosen by hand; "New category…" opens the category sheet. */
function txWireCategory(sheetBody, state) {
	let lastCat = sheetBody.querySelector('#fc').value;
	sheetBody.querySelector('#fc').addEventListener('change', (event) => {
		const el = event.target;
		if (el.value === '__new') {
			el.value = lastCat;
			newCatSheet((name) => {
				el.innerHTML = catOpts('expense', name);
				el.value = name;
				lastCat = name;
				state.catTouched = true;
				delete el.dataset.eng;
				sheetBody.querySelector('#fsug').textContent = '';
			});
			return;
		}
		lastCat = el.value;
		state.catTouched = true;
		delete el.dataset.eng;
	});
}

/** Typing a title suggests a category until one has been picked by hand. */
function txWireTitleSuggestion(sheetBody, state) {
	sheetBody.querySelector('#fm').addEventListener('input', (event) => {
		if (state.catTouched || state.type === 'transfer') return;
		const s = suggestCategory(event.target.value, state.type);
		if (event.target.value.length > 2 && !s.review) {
			const sel = sheetBody.querySelector('#fc');
			const sm = state.type === 'income' ? 'Income' : mainCategoryOf(s.cat);
			if ([...sel.options].some((o) => o.value == sm)) {
				sel.value = sm;
				sel.dataset.eng = s.cat;
				sheetBody.querySelector('#fsug').textContent = 'Suggested ' + sm + ' · ' + s.by;
			}
		} else sheetBody.querySelector('#fsug').textContent = '';
	});
}

/** Choosing a card or the cash account sets the matching payment method. */
function txWireAccountMethod(sheetBody) {
	sheetBody.querySelector('#fac').addEventListener('change', (event) => {
		const c = appState.cards.some((card) => card.id == event.target.value);
		if (c) sheetBody.querySelector('#fme').value = 'Credit card';
		else if (event.target.value === 'cash') sheetBody.querySelector('#fme').value = 'Cash';
	});
}

/** Typing in the amount clears any error message. */
function txWireAmountError(sheetBody) {
	sheetBody.querySelector('#fa').addEventListener('input', () => showFormError(sheetBody, ''));
}

/** From ₹1,000 up, shows the amount with Indian grouping under the box, so an extra zero is easy to spot. */
function txWireAmountPreview(sheetBody) {
	const amount = sheetBody.querySelector('#fa');
	const preview = sheetBody.querySelector('#fap');
	const show = () => {
		const value = Math.round(parseFloat(amount.value));
		preview.textContent = value >= 1000 ? formatMoney(value, { show: true }) : '';
	};
	amount.addEventListener('input', show);
	show();
}

/** One-tap chips for the most used categories: tapping one picks it, as if chosen in the list. */
function txWireQuickCategories(sheetBody, state) {
	const holder = sheetBody.querySelector('#fcqw');
	const select = sheetBody.querySelector('#fc');
	const refresh = () => {
		holder.innerHTML = txQuickCategoryChips(state.type, select.value);
	};
	holder.addEventListener('click', (event) => {
		const chip = event.target.closest('[data-qc]');
		if (!chip) return;
		select.value = chip.dataset.qc;
		select.dispatchEvent(new Event('change'));
	});
	select.addEventListener('change', refresh);
	sheetBody.querySelector('#fm').addEventListener('input', refresh);
	sheetBody.querySelector('#tt').addEventListener('click', refresh);
}

/** Today / Yesterday set the date; the chips follow whatever the date field holds. */
function txWireDateShortcuts(sheetBody) {
	const field = sheetBody.querySelector('#fd');
	const holder = sheetBody.querySelector('#fdq');
	const refresh = () =>
		holder
			.querySelectorAll('[data-dq]')
			.forEach((chip) => chip.classList.toggle('on', chip.dataset.dq === field.value));
	holder.addEventListener('click', (event) => {
		const chip = event.target.closest('[data-dq]');
		if (!chip) return;
		field.value = chip.dataset.dq;
		refresh();
	});
	field.addEventListener('input', refresh);
	field.addEventListener('change', refresh);
}

/** The most recent entry of this type with the same title, or undefined. */
function lastEntryWithTitle(type, title) {
	const key = normaliseMerchant(title);
	if (!key) return undefined;
	return appState.txns.find(
		(transaction) => transaction.type === type && normaliseMerchant(transaction.mer) === key,
	);
}

/** Sets a select to a value only when it has that option. */
function setSelectIfPresent(select, value) {
	if ([...select.options].some((option) => option.value === value)) select.value = value;
}

/**
 * Leaving the title field after typing or picking one used before fills what is still empty or
 * untouched from the last entry with that title: amount, category, account and payment method.
 */
function txWireMerchantAutofill(sheetBody, state) {
	const title = sheetBody.querySelector('#fm');
	const account = sheetBody.querySelector('#fac');
	const method = sheetBody.querySelector('#fme');
	account.addEventListener('change', () => (account.dataset.touched = '1'));
	method.addEventListener('change', () => (method.dataset.touched = '1'));
	title.addEventListener('change', () => {
		if (state.type === 'transfer') return;
		const last = lastEntryWithTitle(state.type, title.value);
		if (!last) return;
		const amount = sheetBody.querySelector('#fa');
		if (!amount.value && last.amt) amount.value = last.amt;
		amount.dispatchEvent(new Event('input'));
		const category = sheetBody.querySelector('#fc');
		if (!state.catTouched) {
			setSelectIfPresent(
				category,
				state.type === 'income' ? 'Income' : mainCategoryOfTx(last),
			);
			category.dispatchEvent(new Event('change'));
			category.dataset.eng = last.cat;
			state.catTouched = false;
		}
		if (!account.dataset.touched) setSelectIfPresent(account, last.acct);
		if (!method.dataset.touched) setSelectIfPresent(method, last.method);
		sheetBody.querySelector('#fsug').textContent =
			'Filled from your last ' + last.mer + ' entry';
	});
}

/** "Save & add another" saves through the normal Save path, then clears the form instead of closing it. */
function txWireSaveAndAddAnother(sheetBody, overlay, state) {
	state.resetForm = () => {
		['#fa', '#fm', '#fn', '#ftg'].forEach((selector) => {
			sheetBody.querySelector(selector).value = '';
		});
		sheetBody.querySelector('#fa').dispatchEvent(new Event('input'));
		sheetBody.querySelector('#fsug').textContent = '';
		sheetBody.querySelector('#fap').textContent = '';
		const oneTime = sheetBody.querySelector('#fot');
		if (oneTime) oneTime.checked = false;
		const repeat = sheetBody.querySelector('#frp');
		if (repeat) repeat.value = 'Never';
		state.catTouched = false;
		state.keepOpen = false;
		delete sheetBody.querySelector('#fc').dataset.eng;
		sheetBody.querySelector('#fcqw').innerHTML = txQuickCategoryChips(
			state.type,
			sheetBody.querySelector('#fc').value,
		);
		state.baseline = txFormSnapshot(sheetBody);
		// on a touch screen focusing would open the keyboard by itself
		if (!matchMedia('(pointer: coarse)').matches) sheetBody.querySelector('#fa').focus();
	};
	sheetBody.querySelector('#fsm').addEventListener('click', () => {
		state.addAnother = true;
		overlay.querySelector('[data-x=ok]').click();
	});
}
