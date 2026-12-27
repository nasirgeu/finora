/**
 * Category system
 *
 * The 12 user-facing categories, engine tags, user-made categories and the helpers that
 * map between them.
 */

const CATS = {
	Rent: ['house', 'var(--c-violet)'],
	Food: ['utensils', 'var(--c-orange)'],
	Groceries: ['shopping-basket', 'var(--c-green)'],
	Travel: ['car', 'var(--c-cyan)'],
	Fuel: ['fuel', 'var(--c-amber)'],
	Shopping: ['shopping-bag', 'var(--cat-shopping)'],
	Electricity: ['zap', 'var(--c-gold)'],
	Internet: ['wifi', 'var(--c-blue)'],
	'Mobile recharge': ['smartphone', 'var(--c-periwinkle)'],
	Healthcare: ['heart-pulse', 'var(--c-red)'],
	Gym: ['dumbbell', 'var(--cat-health)'],
	Entertainment: ['clapperboard', 'var(--cat-fun)'],
	Insurance: ['shield', 'var(--c-steel)'],
	EMI: ['landmark', 'var(--c-brown)'],
	Investment: ['trending-up', 'var(--c-indigo)'],
	Education: ['graduation-cap', 'var(--c-blue)'],
	Household: ['sofa', 'var(--c-taupe)'],
	'Personal care': ['sparkles', 'var(--c-rose)'],
	Subscriptions: ['repeat', 'var(--c-lavender)'],
	Miscellaneous: ['ellipsis', 'var(--c-slate)'],
	Salary: ['briefcase', 'var(--c-emerald)'],
	Bonus: ['gift', 'var(--c-emerald)'],
	Freelance: ['laptop', 'var(--c-emerald)'],
	Interest: ['percent', 'var(--c-emerald)'],
	Dividends: ['coins', 'var(--c-emerald)'],
	Cashback: ['badge-percent', 'var(--c-emerald)'],
	Refunds: ['undo-2', 'var(--c-emerald)'],
	'Other income': ['circle-plus', 'var(--c-emerald)'],
	Transfer: ['arrow-left-right', 'var(--c-slate)'],
	'Card payment': ['credit-card', 'var(--c-slate)'],
	'Loan prepayment': ['hand-coins', 'var(--c-slate)'],
	'Food & Dining': ['utensils', 'var(--cat-food)'],
	Transport: ['car', 'var(--cat-transport)'],
	Bills: ['plug-zap', 'var(--cat-bills)'],
	Housing: ['house', 'var(--cat-housing)'],
	'Family & Personal': ['users', 'var(--cat-family)'],
	Health: ['heart-pulse', 'var(--cat-health)'],
	Financial: ['landmark', 'var(--cat-neutral)'],
	Other: ['ellipsis', 'var(--cat-neutral)'],
	Income: ['briefcase', 'var(--income)'],
	Transfers: ['arrow-left-right', 'var(--transfer)'],
	Transportation: ['bus', 'var(--c-cyan)'],
	Utilities: ['plug-zap', 'var(--c-gold)'],
	Family: ['users', 'var(--c-amber)'],
	'Variable pay': ['chart-no-axes-combined', 'var(--c-emerald)'],
	'Rental income': ['key-round', 'var(--c-emerald)'],
};

/* ===== ONE simple category system: 11 expense mains + Income + Transfers =====
   Transactions keep an internal engine tag in t.cat (Salary, EMI, Investment, Loan prepayment…) that calculations rely on;
   users only ever see / pick the main category (mainCategoryOfTx). The details live in the caption (t.mer). */
const MAINCATS = [
	'Food & Dining',
	'Shopping',
	'Transport',
	'Bills',
	'Housing',
	'Family & Personal',
	'Health',
	'Gym',
	'Financial',
	'Entertainment',
	'Other',
];

const MAINMAP = {
	Food: 'Food & Dining',
	Groceries: 'Food & Dining',
	Shopping: 'Shopping',
	Transportation: 'Transport',
	Travel: 'Transport',
	Fuel: 'Transport',
	Utilities: 'Bills',
	Electricity: 'Bills',
	Internet: 'Bills',
	'Mobile recharge': 'Bills',
	Subscriptions: 'Bills',
	Insurance: 'Bills',
	Rent: 'Housing',
	Household: 'Housing',
	Family: 'Family & Personal',
	'Personal care': 'Family & Personal',
	Education: 'Family & Personal',
	Healthcare: 'Health',
	Gym: 'Gym',
	Entertainment: 'Entertainment',
	EMI: 'Financial',
	Investment: 'Financial',
	Miscellaneous: 'Other',
	Salary: 'Income',
	Bonus: 'Income',
	'Variable pay': 'Income',
	Freelance: 'Income',
	Interest: 'Income',
	Dividends: 'Income',
	'Rental income': 'Income',
	Cashback: 'Income',
	Refunds: 'Income',
	'Other income': 'Income',
	Transfer: 'Transfers',
	'Card payment': 'Transfers',
	'Loan prepayment': 'Transfers',
};

const CANONICAL_MAIN_CATEGORY = {
	Gym: 'Gym',
	'Food & Dining': 'Food',
	Shopping: 'Shopping',
	Transport: 'Transportation',
	Bills: 'Utilities',
	Housing: 'Household',
	'Family & Personal': 'Family',
	Health: 'Healthcare',
	Financial: 'Financial',
	Entertainment: 'Entertainment',
	Other: 'Miscellaneous',
};

const BUILTIN_MAIN = MAINCATS.slice();

/* user-made categories (appState.catsX) are extra expense mains, kept before 'Other' */
let customCategoryNames = new Set();
let builtinCats = null;

function syncCats() {
	if (!builtinCats) builtinCats = Object.assign({}, CATS);
	customCategoryNames.forEach((n) => {
		if (builtinCats[n]) CATS[n] = builtinCats[n];
		else delete CATS[n];
	});
	customCategoryNames = new Set();
	for (let i = MAINCATS.length - 1; i >= 0; i--)
		if (!BUILTIN_MAIN.includes(MAINCATS[i])) MAINCATS.splice(i, 1);
	const l = (typeof appState !== 'undefined' && appState && appState.catsX) || [];
	l.forEach((c) => {
		customCategoryNames.add(c.name);
		if (!MAINCATS.includes(c.name))
			MAINCATS.splice(Math.max(0, MAINCATS.indexOf('Other')), 0, c.name);
		CATS[c.name] = [c.icon || 'tag', c.color ? paletteColor(c.color) : 'var(--c-violet)'];
	});
}

function mainCategoryOf(c) {
	return customCategoryNames.has(c)
		? c
		: MAINMAP[c] || (MAINCATS.includes(c) || c === 'Income' || c === 'Transfers' ? c : 'Other');
}

function mainCategoryOfTx(t) {
	return t.type === 'transfer'
		? 'Transfers'
		: t.type === 'income'
			? 'Income'
			: mainCategoryOf(t.cat);
}

/* user picked main category m for transaction-type ty; keep the engine tag when it already belongs to m */
function catFromPick(ty, m, cur) {
	if (ty === 'transfer') return m;
	if (ty === 'income') return cur && mainCategoryOf(cur) === 'Income' ? cur : 'Other income';
	return cur && mainCategoryOf(cur) == m
		? cur
		: CANONICAL_MAIN_CATEGORY[m] ||
				(MAINCATS.includes(m) && !BUILTIN_MAIN.includes(m) ? m : 'Miscellaneous');
}
