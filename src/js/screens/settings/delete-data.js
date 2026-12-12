/**
 * Delete all data
 *
 * Empty state and the wipe flow (also clears the IndexedDB copy).
 */

// EMPTY STATE / DELETE ALL
// Keep lock/Face ID/PIN/appearance when the money data is wiped or replaced (the passkey lives on the phone; losing its id would silently turn Face ID off)
function keepSec(n) {
  const o = (S && S.set) || {};
  [
    'bio',
    'pin',
    'pinH',
    'pinS',
    'pinLen',
    'pinSet',
    'lock',
    'auto',
    'bioAsked',
    'bioTry',
    'theme',
    'fmt',
    'view',
  ].forEach(k => {
    if (o[k] !== undefined) n.set[k] = o[k];
  });
  return n;
}

function emptyState() {
  const E = gen();
  Object.assign(E, {
    txns: [],
    sal: [],
    files: [],
    inbox: [],
    stocks: [],
    otherAssets: [],
    otherLiabs: [],
    loans: [],
    fds: [],
    gold: [],
    sips: [],
    budgets: [],
    goals: [],
    recurring: [],
    insurance: [],
    reminders: [],
    cards: [],
    start: CURM,
    empty: true,
    taxRules: null,
  });
  E.accounts = [
    {
      id: 'cash',
      name: 'Cash wallet',
      kind: 'Cash',
      type: 'Cash wallet',
      provider: '',
      sub: 'Cash in hand',
      last: '',
      open: 0,
    },
  ];
  E.ppf = { ...E.ppf, bal0: 0, asOf: CURM + '-01', acct: 'cash', manual: null };
  E.epf = { ...E.epf, bal0: 0, asOf: CURM + '-01', uan: '—', employer: '—', manual: null };
  E.mf = { nav: {}, navAt: '—', lastCas: '' };
  E.goldRate = { k24: E.goldRate.k24, at: TD, src: 'Starting rate — set today’s price' };
  E.set.name = '';
  E.audit = [{ at: TD, a: 'Started with empty data', d: '' }];
  E.set.onboarded = true;
  E.mig = 0;
  return migrate(E);
}

A.delAll = async () => {
  if (
    !(await ask(
      'Delete all data?',
      'Every transaction, account, investment, loan, goal and setting on this device will be erased. Export a backup first if you might need it.',
      'Continue',
      true
    ))
  )
    return;
  if (!(await ask('Are you sure?', 'This can’t be undone.', 'Delete everything', true))) return;
  S = keepSec(emptyState());
  syncFunds();
  CACHE = null;
  applyTax(true);
  buildNav();
  try {
    localStorage.removeItem(LSKEY);
  } catch (e) {}
  save();
  applyTheme();
  Object.keys(STK).forEach(k => (STK[k].length = 1));
  goTab('home');
  toast('All data deleted');
};
