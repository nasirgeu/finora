/**
 * Update finances
 *
 * One hub for adding data: manual entry, import, SMS, PDF.
 */

// UPDATE FINANCES — one place for manual entry and statement import

/** Intro sentence at the top of the hub. */
function updateIntro() {
    return [
        `<p class="hint"`,
        ` style="margin:0 0 12px">Enter things yourself, import a statement, or mix both. Everything goes into the same ledger and is checked against what you already have, so nothing is counted twice.</p>`,
    ].join('');
}

/** The two main buttons: add manually and import a statement. */
function updateButtons() {
    return [
        `<div class="g2">`,
        `<button class="btn" data-act="updAdd">`,
        `${iconSvg('plus')} Add manually</button>`,
        `<button class="btn sec" ${navAttrs('import')}>`,
        `${iconSvg('file-up')} Import statement</button>`,
        `</div>`,
    ].join('');
}

/** Note on which statements can be imported. */
function updateStatementsNote() {
    return noteBox(
        '<b>Statements:</b> CSV, Excel and text PDFs (bank, Paytm, credit card) can be imported. Always check the preview. Scanned PDFs and fund or broker statements aren’t supported yet.',
        'info',
    );
}

/** The ten most recent changes from the audit log, then a button to the full history. */
function updateRecent() {
    const hist = appState.audit
        .filter((auditEntry) =>
            /^(Added|Edited|Deleted|Imported|Approved|Recorded|Restored|Updated|Paid|Added to)/i.test(
                auditEntry.a,
            ),
        )
        .slice(0, 10);
    const rows =
        hist
            .map((a) =>
                listItem({
                    icon: actionChip('history', '#8E8E93'),
                    t1: escapeHtml(a.a),
                    t2: escapeHtml(a.d) + ' · ' + escapeHtml(a.at),
                }),
            )
            .join('') ||
        emptyView(
            'history',
            'No updates yet',
            'Add a transaction or import a statement to see it here.',
        );
    const full = appState.audit.length
        ? `<button class="btn sec" style="margin-top:6px" ${navAttrs('audit')}>Full history</button>`
        : '';
    return `<div class="sh">Recent updates</div><div class="list">${rows}</div>${full}`;
}

screens.update = () => ({
    title: 'Update finances',
    // The parts are joined with a newline and a space, exactly as the old single template did.
    body: [updateIntro(), updateButtons(), updateStatementsNote(), updateRecent()].join('\n '),
});

const UPDATE_GROUPS = [
    [
        'Everyday',
        [
            ['exp', 'Expense (cash, UPI, card)', 'wallet'],
            ['inc', 'Income', 'coins'],
            ['sal', 'Salary and payslip', 'briefcase'],
            ['tr', 'Transfer between accounts', 'arrow-left-right'],
        ],
    ],
    [
        'Investments',
        [
            ['sip', 'Mutual fund SIP', 'chart-line'],
            ['stk', 'Stock or ETF', 'trending-up'],
            ['gld', 'Gold', 'gem'],
            ['fd', 'Fixed deposit', 'piggy-bank'],
            ['ppf', 'PPF deposit', 'landmark'],
            ['bal', 'PPF or EPF balance', 'scale'],
        ],
    ],
    [
        'Loans, cards and balances',
        [
            ['emi', 'Loan EMI or prepayment', 'hand-coins'],
            ['cc', 'Credit card spend', 'credit-card'],
            ['ccp', 'Pay a credit card bill', 'receipt-indian-rupee'],
            ['acc', 'Account balance', 'landmark'],
            ['oth', 'Other asset or debt', 'box'],
        ],
    ],
];

/** One group of the "Add manually" sheet: a heading and its rows. */
function updateGroup([group, items]) {
    const rows = items
        .map(([k, t, i]) =>
            listItem({
                icon: actionChip(i),
                t1: t,
                act: 'updGo',
                ds: 'data-k="' + k + '"',
                chev: 1,
            }),
        )
        .join('');
    return `<div class="sh" style="margin-left:4px">${group}</div><div class="list">${rows}</div>`;
}

actions.updAdd = () =>
    sheet({
        title: 'Add manually',
        body: UPDATE_GROUPS.map(updateGroup).join(''),
    });

/** Opens the transaction form set up as a transfer between accounts. */
function updateTransferForm() {
    txForm(
        {
            type: 'transfer',
            amt: '',
            mer: 'Transfer',
            cat: 'Transfer',
            acct: defaultAccountId(),
            to: '',
            method: 'Bank transfer',
            date: TODAY_KEY,
            time: new Date().toTimeString().slice(0, 5),
            tags: [],
            note: '',
        },
        'Transfer between accounts',
    );
}

/** Opens the transaction form set up for a credit card spend (asks to add a card first when there is none). */
function updateCardSpendForm() {
    const ccd = appState.cards[0];
    if (!ccd) {
        toast('Add a credit card first', null, 'info');
        return;
    }
    txForm(
        {
            type: 'expense',
            amt: '',
            mer: '',
            cat: 'Shopping',
            acct: ccd.id,
            method: 'Credit card',
            date: TODAY_KEY,
            time: new Date().toTimeString().slice(0, 5),
            tags: [],
            note: '',
            to: '',
        },
        'Credit card spend',
    );
}

/** Sheet that offers PPF balance and EPF balance. */
function updateBalanceSheet() {
    sheet({
        title: 'Update balance',
        body: [
            `<div class="list">`,
            listItem({ icon: actionChip('landmark'), t1: 'PPF balance', act: 'ppfBal', chev: 1 }),
            listItem({ icon: actionChip('building-2'), t1: 'EPF balance', act: 'epfBal', chev: 1 }),
            `</div>`,
        ].join(''),
    });
}

/** What each row of the "Add manually" sheet does, by its key. */
const UPD_ACTIONS = {
    exp: () => actions.add(),
    inc: () => actions.addIncome(),
    sal: () => actions.addSal(),
    tr: updateTransferForm,
    sip: () => actions.addSip(),
    stk: () => actions.addStock(),
    gld: () => actions.addGold(),
    fd: () => actions.addFd(),
    ppf: () => actions.ppfAdd(),
    bal: updateBalanceSheet,
    emi: () => navigate('loans'),
    cc: updateCardSpendForm,
    ccp: () => navigate('cards'),
    acc: () => navigate('accounts'),
    oth: () => actions.addNW(),
};

actions.updGo = (dataset) => {
    closeSheet();
    (UPD_ACTIONS[dataset.k] || (() => {}))();
};
