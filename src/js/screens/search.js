/**
 * Global search
 *
 * Searches transactions, accounts, funds and screens.
 */

let searchQuery = '';

function gsearch(q) {
    q = q.toLowerCase().trim();
    if (!q) return '';
    const m = (s) => String(s).toLowerCase().includes(q);
    const groups = [
        ['Transactions', searchTransactions(m, q)],
        ['Accounts and cards', searchAccounts(m)],
        ['Categories', searchCategories(m)],
        ['Investments', searchInvestments(m)],
        ['Loans', searchLoans(m)],
        ['Salary', searchSalary(m)],
        ['Budgets', searchBudgets(m)],
        ['Goals', searchGoals(m)],
        ['Subscriptions and bills', searchRecurring(m)],
        ['Insurance', searchInsurance(m)],
    ];
    return (
        groups.map(([grp, items]) => searchGroup(grp, items)).join('') ||
        emptyView('search-x', 'No results for “' + escapeHtml(q) + '”')
    );
}

/** A result group: its heading and up to six rows, or nothing when there are no matches. */
function searchGroup(grp, items) {
    if (!items.length) return '';
    return `<div class="sh">${grp}</div><div class="list">${items.slice(0, 6).join('')}</div>`;
}

function searchTransactions(m, q) {
    return appState.txns
        .filter(
            (transaction) =>
                m(transaction.mer) ||
                m(transaction.cat) ||
                m(transaction.note) ||
                m((transaction.tags || []).join(' ')) ||
                String(transaction.amt) == q,
        )
        .slice(0, 6)
        .map((t) => transactionRow(t));
}

function searchAccounts(m) {
    return [
        ...appState.accounts
            .filter((account) => m(account.name) || m(account.sub))
            .map((a) =>
                listItem({
                    icon: actionChip('landmark'),
                    t1: escapeHtml(a.name),
                    rt: formatMoney(accountBalance(a.id)),
                    go: 'account',
                    p: { id: a.id },
                }),
            ),
        ...appState.cards
            .filter((card) => m(card.name) || m(card.bank))
            .map((c) =>
                listItem({
                    icon: actionChip('credit-card', '#1b3a6b'),
                    t1: escapeHtml(c.name),
                    go: 'cards',
                }),
            ),
    ];
}

function searchCategories(m) {
    return [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]
        .filter((c) => m(c))
        .map((c) =>
            listItem({
                icon: categoryChip(c),
                t1: c,
                act: 'catGo',
                ds: `data-c="${escapeHtml(c)}"`,
                chev: 1,
            }),
        );
}

function searchInvestments(m) {
    return [
        ...visibleFunds()
            .filter((f) => m(f.name) || m(f.cat) || m('mutual fund'))
            .map((f) =>
                listItem({
                    icon: dataChip('chart-line', f.col),
                    t1: escapeHtml(f.name),
                    go: 'fund',
                    p: { id: f.id },
                }),
            ),
        ...appState.gold
            .filter((goldHolding) => m(goldHolding.type) || m('gold'))
            .map((g) =>
                listItem({
                    icon: actionChip('gem', '#C2872B'),
                    t1: escapeHtml(g.type) + ' · ' + g.g + ' g',
                    go: 'gold',
                }),
            ),
        ...appState.fds
            .filter((fixedDeposit) => m(fixedDeposit.bank) || m('fd') || m('fixed'))
            .map((f) =>
                listItem({
                    icon: actionChip('piggy-bank', '#3E9B5B'),
                    t1: escapeHtml(f.bank) + ' FD',
                    go: 'fd',
                }),
            ),
        ...(m('ppf') ? [listItem({ icon: actionChip('shield-check'), t1: 'PPF', go: 'ppf' })] : []),
        ...(m('epf') || m('provident')
            ? [listItem({ icon: actionChip('building-2'), t1: 'EPF', go: 'epf' })]
            : []),
    ];
}

function searchLoans(m) {
    return appState.loans
        .filter((loan) => m(loan.name) || m(loan.lender) || m('loan') || m('emi'))
        .map((loan) =>
            listItem({
                icon: actionChip('landmark', '#8C6A3B'),
                t1: escapeHtml(loan.name),
                t2: escapeHtml(loan.lender),
                go: 'loan',
                p: { id: loan.id },
            }),
        );
}

function searchSalary(m) {
    return appState.sal
        .filter((payslip) => m(monthLabelLong(payslip.m)) || m('salary'))
        .slice(-6)
        .reverse()
        .map((s) =>
            listItem({
                icon: categoryChip('Salary'),
                t1: 'Salary · ' + monthLabelLong(s.m),
                rt: formatMoney(salaryNet(s)),
                go: 'salary',
            }),
        );
}

function searchBudgets(m) {
    return appState.budgets
        .filter((budget) => m(budget.cat) || m('budget'))
        .map((b) =>
            listItem({
                icon: categoryChip(b.cat),
                t1: b.cat + ' budget',
                rt: formatMoney(b.limit),
                go: 'budgets',
            }),
        );
}

function searchGoals(m) {
    return appState.goals
        .filter((goal) => m(goal.name) || m('goal'))
        .map((g) => listItem({ icon: actionChip(g.ic), t1: escapeHtml(g.name), go: 'goals' }));
}

function searchRecurring(m) {
    return appState.recurring
        .filter((recurringItem) => m(recurringItem.name) || m(recurringItem.cat))
        .map((r) =>
            listItem({
                icon: categoryChip(r.cat),
                t1: escapeHtml(r.name),
                rt: formatMoney(r.amt),
                go: 'recurring',
            }),
        );
}

function searchInsurance(m) {
    return appState.insurance
        .filter(
            (policy) => m(policy.name) || m(policy.provider) || m(policy.type) || m('insurance'),
        )
        .map((p) =>
            listItem({
                icon: actionChip('shield', '#4C7A9A'),
                t1: escapeHtml(p.provider + ' · ' + p.type),
                go: 'insurance',
            }),
        );
}

function searchTry() {
    const o = {};
    appState.txns.slice(0, 400).forEach((t) => {
        const k = (t.mer || '').trim();
        if (k && k.length < 24) o[k] = (o[k] || 0) + 1;
    });
    const m = Object.entries(o)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map((x) => x[0]);
    const c = ['Salary', 'Rent', 'Gold'].filter((x) =>
        appState.txns.some((transaction) => transaction.cat == x),
    );
    return [...new Set([...m, ...c])].slice(0, 8);
}

/** The search field, filled with the last query. */
function searchBox() {
    return [
        `<div class="search">`,
        iconSvg('search'),
        `<input placeholder="Search everything" value="${escapeHtml(searchQuery)}" data-in="gq" aria-label="Search everything" autofocus>`,
        `</div>`,
    ].join('');
}

/** Shown before anything is typed: a "Try" heading with common merchants, or a short hint. */
function searchSuggestions() {
    const tries = searchTry();
    const heading = tries.length
        ? '<div class="sh">Try</div>'
        : '<p class="hint">Search merchants, categories, notes, amounts and accounts.</p>';
    const chips = tries
        .map(
            (x) =>
                `<button class="chip" data-act="gqs" data-v="${escapeHtml(x)}">${escapeHtml(x)}</button>`,
        )
        .join('');
    return `${heading}<div class="chips" style="flex-wrap:wrap">${chips}</div>`;
}

screens.search = () => ({
    title: 'Search',
    body:
        searchBox() +
        `<div id="gres">${searchQuery ? gsearch(searchQuery) : searchSuggestions()}</div>`,
    mount(element) {
        const i = element.querySelector('[data-in=gq]');
        setTimeout(() => i.focus(), 380);
    },
});

fieldHandlers.gq = (element) => {
    searchQuery = element.value;
    document.getElementById('gres').innerHTML = gsearch(searchQuery);
};

actions.gqs = (dataset) => {
    searchQuery = dataset.v;
    rerender();
};

actions.catGo = (dataset) => {
    if (openSheets.length) closeSheet();
    transactionFilters = { ...transactionFilters, cats: [dataset.c], type: 'all', q: '' };
    goToTab('txns', 'txns');
};
