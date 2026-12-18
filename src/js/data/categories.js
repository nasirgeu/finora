/**
 * Category system
 *
 * The 12 user-facing categories, engine tags, user-made categories and the helpers that
 * map between them.
 */

const CATS = {
    Rent: ['house', '#6E5BD6'],
    Food: ['utensils', '#E0673A'],
    Groceries: ['shopping-basket', '#3E9B5B'],
    Travel: ['car', '#2C8FBF'],
    Fuel: ['fuel', '#C2872B'],
    Shopping: ['shopping-bag', '#D14D86'],
    Electricity: ['zap', '#D9A100'],
    Internet: ['wifi', '#3A7BD5'],
    'Mobile recharge': ['smartphone', '#5F6BD8'],
    Healthcare: ['heart-pulse', '#D9443B'],
    Gym: ['dumbbell', '#1F9A8A'],
    Entertainment: ['clapperboard', '#A25BD0'],
    Insurance: ['shield', '#4C7A9A'],
    EMI: ['landmark', '#8C6A3B'],
    Investment: ['trending-up', '#635BFF'],
    Education: ['graduation-cap', '#3B6FB6'],
    Household: ['sofa', '#8A7F6E'],
    'Personal care': ['sparkles', '#C76B9E'],
    Subscriptions: ['repeat', '#7A62C9'],
    Miscellaneous: ['ellipsis', '#8E8E93'],
    Salary: ['briefcase', '#178A4A'],
    Bonus: ['gift', '#178A4A'],
    Freelance: ['laptop', '#178A4A'],
    Interest: ['percent', '#178A4A'],
    Dividends: ['coins', '#178A4A'],
    Cashback: ['badge-percent', '#178A4A'],
    Refunds: ['undo-2', '#178A4A'],
    'Other income': ['circle-plus', '#178A4A'],
    Transfer: ['arrow-left-right', '#8E8E93'],
    'Card payment': ['credit-card', '#8E8E93'],
    'Loan prepayment': ['hand-coins', '#8E8E93'],
    'Food & Dining': ['utensils', '#E0673A'],
    Transport: ['car', '#2C8FBF'],
    Bills: ['plug-zap', '#D9A100'],
    Housing: ['house', '#6E5BD6'],
    'Family & Personal': ['users', '#C2872B'],
    Health: ['heart-pulse', '#D9443B'],
    Financial: ['landmark', '#8C6A3B'],
    Other: ['ellipsis', '#8E8E93'],
    Income: ['briefcase', '#178A4A'],
    Transfers: ['arrow-left-right', '#8E8E93'],
    Transportation: ['bus', '#2C8FBF'],
    Utilities: ['plug-zap', '#D9A100'],
    Family: ['users', '#C2872B'],
    'Variable pay': ['chart-no-axes-combined', '#178A4A'],
    'Rental income': ['key-round', '#178A4A'],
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
        CATS[c.name] = [c.icon || 'tag', c.color || '#6E5BD6'];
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
