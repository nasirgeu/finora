/**
 * SIPs
 *
 * Add, edit and delete systematic investment plans, and the message about entries recorded by themselves.
 */

/** Sheet body for adding or editing a SIP: fund, amount, frequency, date, account and the two switches. */
function sipFormBody(sip, isNew) {
	const funds = visibleFunds(sip.fund)
		.map(
			(f) =>
				`<option value="${f.id}" ${f.id == sip.fund ? 'selected' : ''}>${escapeHtml(f.name)}</option>`,
		)
		.join('');
	const freqs = ['Monthly', 'Quarterly']
		.map((x) => `<option ${x == sip.freq ? 'selected' : ''}>${x}</option>`)
		.join('');
	const days = Array.from(
		{ length: 28 },
		(_, i) => `<option ${i + 1 == sip.day ? 'selected' : ''}>${i + 1}</option>`,
	).join('');
	const accounts = accountOptions(
		sip.acct,
		appState.accounts.filter((account) => account.kind === 'Bank'),
	);
	const remove = isNew
		? ''
		: `<button class="btn danger" data-act="delSip" data-id="${sip.id}">Delete SIP</button>`;
	return [
		`<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
		`<label><span>Fund</span><select id="sf">${funds}</select></label>`,
		[
			`<label>`,
			`<span>Amount ₹</span>`,
			`<input id="sa" type="number" inputmode="numeric" value="${sip.amt}">`,
			`</label>`,
		].join(''),
		`<label><span>Frequency</span><select id="sq">${freqs}</select></label>`,
		`<label><span>SIP date</span><select id="sd">${days}</select></label>`,
		`<label><span>Debit from</span><select id="sac">${accounts}</select></label>`,
		[
			`<label>`,
			`<span>Active</span>`,
			`<span class="grow">`,
			`</span>`,
			`<span class="tg">`,
			`<input type="checkbox" id="son" ${sip.on ? 'checked' : ''}>`,
			`<i>`,
			`</i>`,
			`</span>`,
			`</label>`,
		].join(''),
		[
			`<label>`,
			`<span>Record automatically</span>`,
			`<span class="grow">`,
			`</span>`,
			`<span class="tg">`,
			`<input type="checkbox" id="sauto" ${sip.auto === false ? '' : 'checked'}>`,
			`<i>`,
			`</i>`,
			`</span>`,
			`</label>`,
		].join(''),
		`</div></div>`,
		[
			`<p class="hint">On the SIP date, or the next time you open Finora, the purchase is added for `,
			`you. You can correct its NAV on the entry.</p>`,
		].join(''),
		`${remove}`,
	].join('');
}

/** What the owner is told after saving: when the next entry comes. */
function sipSavedMessage(sip) {
	if (!sip.on || sip.auto === false) return 'SIP saved · next on ' + dateLabel(nextDate(sip.day));
	const later = dateInMonth(addMonths(CURRENT_MONTH_KEY, 4), 28);
	return 'SIP saved · recorded from ' + dateLabel(sipDueDates(sip, TODAY_KEY, later)[0]);
}

let pendingSipEntries = [];

/** Keeps the news about entries recorded at launch until the owner can see it. */
function announceSipEntries(entries) {
	pendingSipEntries = entries;
	if (!appLocked) showSipNotice();
}

/** "SIP recorded" with Undo, once the launch screen has gone. */
function showSipNotice() {
	const entries = pendingSipEntries;
	if (!entries.length) return;
	pendingSipEntries = [];
	const total = formatMoney(sumBy(entries, (entry) => entry.amt));
	const message =
		entries.length === 1
			? `SIP of ${total} recorded for ${dateLabel(entries[0].date)}`
			: `${entries.length} SIP entries recorded · ${total}`;
	const undo = () => {
		const ids = new Set(entries.map((entry) => entry.id));
		appState.txns = appState.txns.filter((transaction) => !ids.has(transaction.id));
		logAudit('Removed automatic SIP entries', String(ids.size));
		saveState();
		rerender();
	};
	setTimeout(() => toast(message, undo, 'repeat'), launchTimeLeft() + 500);
}

function sipForm(s) {
	if (!s && !visibleFunds().length) {
		if (openSheets.length) closeSheet();
		toast('Add your fund first, then its SIP');
		fundForm();
		return;
	}
	const isNew = !s;
	s = s || {
		fund: (visibleFunds()[0] || {}).id || '',
		amt: 5000,
		day: 5,
		freq: 'Monthly',
		acct: defaultAccountId(),
		on: true,
		start: TODAY_KEY,
	};
	sheet({
		title: isNew ? 'Add SIP' : 'Edit SIP',
		ok: 'Save',
		body: sipFormBody(s, isNew),
		onOk(sheetBody) {
			const amt = +fieldValue(sheetBody, '#sa');
			if (!(amt >= 100)) return showFormError(sheetBody, 'SIP amount must be at least ₹100.');
			const o = {
				fund: fieldValue(sheetBody, '#sf'),
				amt,
				freq: fieldValue(sheetBody, '#sq'),
				day: +fieldValue(sheetBody, '#sd'),
				acct: fieldValue(sheetBody, '#sac'),
				on: sheetBody.querySelector('#son').checked,
				auto: sheetBody.querySelector('#sauto').checked,
			};
			const sip = isNew
				? { id: generateId('s'), ...o, start: TODAY_KEY, upTo: TODAY_KEY }
				: Object.assign(findById(appState.sips, s.id), o);
			if (isNew) appState.sips.push(sip);
			logAudit(
				isNew ? 'Added SIP' : 'Edited SIP',
				findById(FUND_DEFINITIONS, o.fund).name + ' ' + amt,
			);
			saveState();
			rerender();
			toast(sipSavedMessage(sip));
		},
	});
}

actions.addSip = () => {
	if (openSheets.length) closeSheet();
	sipForm();
};

actions.editSip = (dataset) => sipForm(findById(appState.sips, dataset.id));

actions.delSip = async (dataset) => {
	if (
		!(await confirmDialog(
			'Delete SIP?',
			'Past purchases stay in your history.',
			'Delete',
			true,
		))
	)
		return;
	appState.sips = appState.sips.filter((sip) => sip.id != dataset.id);
	saveState();
	closeSheet();
	rerender();
	toast('SIP deleted');
};
