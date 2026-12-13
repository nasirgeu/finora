/**
 * Global search
 *
 * Searches transactions, accounts, funds and screens.
 */

let GQ = '';

function gsearch(q) {
  q = q.toLowerCase().trim();
  if (!q) return '';
  const m = s => String(s).toLowerCase().includes(q);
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
    empty('search-x', 'No results for “' + esc(q) + '”')
  );
}

/** A result group: its heading and up to six rows, or nothing when there are no matches. */
function searchGroup(grp, items) {
  if (!items.length) return '';
  return `<div class="sh">${grp}</div><div class="list">${items.slice(0, 6).join('')}</div>`;
}

function searchTransactions(m, q) {
  return S.txns
    .filter(
      t => m(t.mer) || m(t.cat) || m(t.note) || m((t.tags || []).join(' ')) || String(t.amt) == q
    )
    .slice(0, 6)
    .map(t => txRow(t));
}

function searchAccounts(m) {
  return [
    ...S.accounts
      .filter(a => m(a.name) || m(a.sub))
      .map(a =>
        li({
          icon: ibx('landmark'),
          t1: esc(a.name),
          rt: M(acctBal(a.id)),
          go: 'account',
          p: { id: a.id },
        })
      ),
    ...S.cards
      .filter(c => m(c.name) || m(c.bank))
      .map(c => li({ icon: ibx('credit-card', '#1b3a6b'), t1: esc(c.name), go: 'cards' })),
  ];
}

function searchCategories(m) {
  return [...EXPCATS, ...INCCATS]
    .filter(c => m(c))
    .map(c => li({ icon: ib(c), t1: c, act: 'catGo', ds: `data-c="${esc(c)}"`, chev: 1 }));
}

function searchInvestments(m) {
  return [
    ...fundsVis()
      .filter(f => m(f.name) || m(f.cat) || m('mutual fund'))
      .map(f =>
        li({ icon: ibd('chart-line', f.col), t1: esc(f.name), go: 'fund', p: { id: f.id } })
      ),
    ...S.gold
      .filter(g => m(g.type) || m('gold'))
      .map(g =>
        li({ icon: ibx('gem', '#C2872B'), t1: esc(g.type) + ' · ' + g.g + ' g', go: 'gold' })
      ),
    ...S.fds
      .filter(f => m(f.bank) || m('fd') || m('fixed'))
      .map(f => li({ icon: ibx('piggy-bank', '#3E9B5B'), t1: esc(f.bank) + ' FD', go: 'fd' })),
    ...(m('ppf') ? [li({ icon: ibx('shield-check'), t1: 'PPF', go: 'ppf' })] : []),
    ...(m('epf') || m('provident') ? [li({ icon: ibx('building-2'), t1: 'EPF', go: 'epf' })] : []),
  ];
}

function searchLoans(m) {
  return S.loans
    .filter(l => m(l.name) || m(l.lender) || m('loan') || m('emi'))
    .map(l =>
      li({
        icon: ibx('landmark', '#8C6A3B'),
        t1: esc(l.name),
        t2: esc(l.lender),
        go: 'loan',
        p: { id: l.id },
      })
    );
}

function searchSalary(m) {
  return S.sal
    .filter(s => m(mlong(s.m)) || m('salary'))
    .slice(-6)
    .reverse()
    .map(s =>
      li({ icon: ib('Salary'), t1: 'Salary · ' + mlong(s.m), rt: M(salNet(s)), go: 'salary' })
    );
}

function searchBudgets(m) {
  return S.budgets
    .filter(b => m(b.cat) || m('budget'))
    .map(b => li({ icon: ib(b.cat), t1: b.cat + ' budget', rt: M(b.limit), go: 'budgets' }));
}

function searchGoals(m) {
  return S.goals
    .filter(g => m(g.name) || m('goal'))
    .map(g => li({ icon: ibx(g.ic), t1: esc(g.name), go: 'goals' }));
}

function searchRecurring(m) {
  return S.recurring
    .filter(r => m(r.name) || m(r.cat))
    .map(r => li({ icon: ib(r.cat), t1: esc(r.name), rt: M(r.amt), go: 'recurring' }));
}

function searchInsurance(m) {
  return S.insurance
    .filter(p => m(p.name) || m(p.provider) || m(p.type) || m('insurance'))
    .map(p =>
      li({
        icon: ibx('shield', '#4C7A9A'),
        t1: esc(p.provider + ' · ' + p.type),
        go: 'insurance',
      })
    );
}

function searchTry() {
  const o = {};
  S.txns.slice(0, 400).forEach(t => {
    const k = (t.mer || '').trim();
    if (k && k.length < 24) o[k] = (o[k] || 0) + 1;
  });
  const m = Object.entries(o)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(x => x[0]);
  const c = ['Salary', 'Rent', 'Gold'].filter(x => S.txns.some(t => t.cat == x));
  return [...new Set([...m, ...c])].slice(0, 8);
}

/** The search field, filled with the last query. */
function searchBox() {
  return [
    `<div class="search">`,
    ic('search'),
    `<input placeholder="Search everything" value="${esc(GQ)}" data-in="gq" aria-label="Search everything" autofocus>`,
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
    .map(x => `<button class="chip" data-act="gqs" data-v="${esc(x)}">${esc(x)}</button>`)
    .join('');
  return `${heading}<div class="chips" style="flex-wrap:wrap">${chips}</div>`;
}

SC.search = () => ({
  title: 'Search',
  body: searchBox() + `<div id="gres">${GQ ? gsearch(GQ) : searchSuggestions()}</div>`,
  mount(el) {
    const i = el.querySelector('[data-in=gq]');
    setTimeout(() => i.focus(), 380);
  },
});

I.gq = el => {
  GQ = el.value;
  document.getElementById('gres').innerHTML = gsearch(GQ);
  icons();
};

A.gqs = d => {
  GQ = d.v;
  rr();
};

A.catGo = d => {
  if (SHEETS.length) closeSheet();
  TXF = { ...TXF, cats: [d.c], type: 'all', q: '' };
  goTab('txns', 'txns');
};
