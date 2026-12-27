/**
 * Home hero
 *
 * The headline figure (spent, income, or income minus spending), the budget bar with today's pace marker,
 * the month picker, one-tap quick add, the budget sheet and the one-time new-look note.
 */

let homeHeroMode = 'spent';

/** What the big figure can show, in the order a tap moves through them. */
const HERO_MODES = {
	spent: { next: 'income', label: 'Spent', value: (month) => month.exp },
	income: { next: 'net', label: 'Income', value: (month) => month.inc },
	net: { next: 'spent', label: 'Income minus spending', value: (month) => month.inc - month.exp },
};

/** The big figure with its label. A tap shows the next one. */
function homeHeroFigure(month, isCurrent) {
	const mode = HERO_MODES[homeHeroMode];
	const label = `${mode.label} ${isCurrent ? 'this month' : 'in the month'}`;
	const value = mode.value(month);
	const hint = `Show ${HERO_MODES[mode.next].label.toLowerCase()}`;
	return [
		`<div class="tiny sub">${label}</div>`,
		`<button class="heroamt num${value < 0 ? ' neg' : ''}" data-act="heroMode" aria-label="${label} ${formatMoney(value)}. ${hint}">`,
		`${formatMoney(value)}</button>`,
	].join('');
}

/** Under 75% is calm, 75% to 99% is a warning, 100% and more is over. */
function budgetLevel(pct) {
	if (pct >= 100) return 'over';
	if (pct >= 75) return 'warn';
	return 'ok';
}

/** The budget bar: spent against the budget, today's pace marker and what is left. A tap opens the details. */
function homeBudgetBar(budget) {
	const rest =
		budget.left < 0
			? `<em class="overb">+${formatMoney(-budget.left)} over</em>`
			: `<span class="num">${formatMoney(budget.left)} left</span>`;
	const name = budget.own ? 'budget' : 'category budgets';
	const since = budget.period.s.endsWith('-01')
		? ''
		: ` since ${dateLabelShort(budget.period.s)}`;
	const summary = `Budget ${Math.round(budget.pct)}% used, ${Math.round(budget.pace)}% of the period gone. Open budget details`;
	return [
		`<button class="bud" data-act="monthBud" aria-label="${summary}">`,
		`<span class="budbar">`,
		`<i class="${budgetLevel(budget.pct)}" style="width:${Math.min(100, budget.pct)}%"></i>`,
		`<b style="left:${Math.min(100, budget.pace)}%"></b>`,
		`</span>`,
		`<span class="budline tiny sub">`,
		`<span class="num">${formatMoney(budget.spent)} of ${formatMoney(budget.limit)} ${name}${since}</span>`,
		rest,
		`</span>`,
		`</button>`,
	].join('');
}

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

actions.heroMode = () => {
	homeHeroMode = HERO_MODES[homeHeroMode].next;
	haptic();
	rerender();
};

actions.quickPick = (dataset) => {
	const pick = quickAddPicks().find((group) => group.key === dataset.k);
	if (!pick) return;
	const { mer, amt, cat, sub, acct, method } = pick.last;
	txForm({ ...blankTxDraft(), mer, amt, cat, sub, acct, method });
};

actions.hmkPick = () => {
	const months = monthlyAggregates();
	const rows = months.keys
		.slice()
		.reverse()
		.map((key) =>
			listItem({
				t1: monthLabelLong(key),
				rt: formatMoney(months.by[key].exp),
				act: 'hmkSet',
				ds: `data-k="${key}"`,
				cls: 'noic',
			}),
		)
		.join('');
	sheet({
		title: 'Choose month',
		body: `<div class="sh">Spent in each month</div><div class="list">${rows}</div>`,
	});
};

actions.hmkSet = (dataset) => {
	homeMonthPick = dataset.k === CURRENT_MONTH_KEY ? null : dataset.k;
	closeSheet();
	rerender();
};

/** Spent, budget, what is left and what that allows per day. */
function monthBudgetFigures(budget) {
	const perDay = budget.left > 0 ? Math.floor(budget.left / budget.period.left) : 0;
	const rows = [
		['Spent', formatMoney(budget.spent)],
		['Budget', formatMoney(budget.limit)],
		[budget.left < 0 ? 'Over budget' : 'Left', formatMoney(Math.abs(budget.left))],
		['Per day from now', `${formatMoney(perDay)} for ${budget.period.left} days`],
	];
	const lines = rows.map(
		([label, value]) =>
			`<div class="row"><span>${label}</span><b class="num">${value}</b></div>`,
	);
	return `<div class="card">${lines.join('')}</div>`;
}

function monthBudgetBody(budget) {
	const figures = budget
		? monthBudgetFigures(budget)
		: noteBox('Set one amount for all spending, or add budgets for single categories.', 'info');
	return [
		figures,
		'<div class="form"><div class="fl"><label><span>Monthly amount</span>',
		`<input id="mb" type="number" inputmode="numeric" min="0" step="1" value="${appState.set.monthBudget || ''}" placeholder="Not set">`,
		'</label></div></div>',
		'<div class="err" style="display:none"></div>',
		'<p class="hint">One amount for all spending. Leave empty to use your category budgets added together.</p>',
		`<button class="btn sec" ${navAttrs('budgets')}>Category budgets</button>`,
	].join('');
}

function saveMonthBudget(sheetBody) {
	const raw = fieldValue(sheetBody, '#mb');
	const error = raw ? amountError(raw, 'Amount', { dec: 0 }) : '';
	if (error) return showFormError(sheetBody, error);
	if (raw) appState.set.monthBudget = Math.round(+raw);
	else delete appState.set.monthBudget;
	const what = raw ? 'Monthly budget saved' : 'Monthly budget removed';
	logAudit('Budget', what);
	saveState();
	rerender();
	toast(what);
	return true;
}

actions.monthBud = () => {
	sheet({
		title: 'Monthly budget',
		ok: 'Save',
		body: monthBudgetBody(overallBudget()),
		onOk: saveMonthBudget,
	});
};
