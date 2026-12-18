/**
 * Delete all data
 *
 * Empty state and the wipe flow (also clears the IndexedDB copy).
 */

// Keep lock/Face ID/PIN/appearance when the money data is wiped or replaced (the passkey lives on the phone; losing its id would silently turn Face ID off)
function keepSec(n) {
    const o = (appState && appState.set) || {};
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
    ].forEach((k) => {
        if (o[k] !== undefined) n.set[k] = o[k];
    });
    return n;
}

function emptyState() {
    const E = generateDemoState();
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
        start: CURRENT_MONTH_KEY,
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
    E.ppf = { ...E.ppf, bal0: 0, asOf: CURRENT_MONTH_KEY + '-01', acct: 'cash', manual: null };
    E.epf = {
        ...E.epf,
        bal0: 0,
        asOf: CURRENT_MONTH_KEY + '-01',
        uan: '—',
        employer: '—',
        manual: null,
    };
    E.mf = { nav: {}, navAt: '—', lastCas: '' };
    E.goldRate = { k24: E.goldRate.k24, at: TODAY_KEY, src: 'Starting rate — set today’s price' };
    E.set.name = '';
    E.audit = [{ at: TODAY_KEY, a: 'Started with empty data', d: '' }];
    E.set.onboarded = true;
    E.mig = 0;
    return migrate(E);
}

actions.delAll = async () => {
    if (
        !(await confirmDialog(
            'Delete all data?',
            'Every transaction, account, investment, loan, goal and setting on this device will be erased. Export a backup first if you might need it.',
            'Continue',
            true,
        ))
    )
        return;
    if (!(await confirmDialog('Are you sure?', 'This can’t be undone.', 'Delete everything', true)))
        return;
    appState = keepSec(emptyState());
    syncFunds();
    aggregatesCache = null;
    applyTax(true);
    buildNav();
    try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem('finora.prevAt');
    } catch (error) {}
    clearErrorLog();
    idbDelSideCopies();
    saveState();
    applyTheme();
    Object.keys(tabStacks).forEach((k) => (tabStacks[k].length = 1));
    goToTab('home');
    toast('All data deleted');
};
