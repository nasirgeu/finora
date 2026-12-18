/**
 * Import: sample statements
 *
 * Built-in sample bank, card and Paytm statements, offered only in demo mode so the import
 * flow can be tried without real files.
 */

/** Date as "05 Feb 2026", the style of Paytm and card statements. */
function sampleLongDate(s) {
    const d = parseDateKey(s);
    return (
        padTwoDigits(d.getDate()) + ' ' + MONTH_SHORT_NAMES[d.getMonth()] + ' ' + d.getFullYear()
    );
}

/** Date as "05/02/26", the style of bank statements. */
function sampleShortDate(s) {
    const d = parseDateKey(s);
    return (
        padTwoDigits(d.getDate()) +
        '/' +
        padTwoDigits(d.getMonth() + 1) +
        '/' +
        String(d.getFullYear()).slice(2)
    );
}

/** Last month's saved entries (not imports or SMS) that match `keep`, used to build sample files. */
function sampleSourceTxns(lm, keep) {
    return appState.txns.filter(
        (transaction) =>
            transaction.src !== 'import' &&
            transaction.src !== 'sms' &&
            monthKeyOf(transaction.date) == lm &&
            keep(transaction),
    );
}

/** Extra Paytm sample rows: merchant, amount, reference and day of the month. */
const SAMPLE_PAYTM_EXTRA = [
    ['Rahul K', 650, '634700112233', 6],
    ['Chaayos', 240, '634700112234', 9],
    ['Blinkit', 1186, '634700112235', 14],
    ['Apollo Pharmacy', 412, '634700112236', 21],
];

/** Rows of the sample Paytm UPI statement. */
function samplePaytmRows(lm) {
    const pt = sampleSourceTxns(
        lm,
        (t) => t.acct === 'hdfc' && (t.method === 'Paytm' || t.method === 'UPI') && t.ref,
    ).slice(0, 12);
    return [
        ['Date', 'Time', 'Transaction Details', 'UPI Ref No.', 'Amount', 'Status'],
        ...pt.map((transaction) => [
            sampleLongDate(transaction.date),
            transaction.time,
            'Paid to ' + transaction.mer,
            transaction.ref,
            '- Rs.' + transaction.amt,
            'Success',
        ]),
        ...SAMPLE_PAYTM_EXTRA.map(([m, a, r, d]) => [
            sampleLongDate(dateInMonth(lm, d)),
            '19:2' + (d % 10),
            'Paid to ' + m,
            r,
            '- Rs.' + a,
            'Success',
        ]),
        [
            sampleLongDate(dateInMonth(lm, 17)),
            '11:05',
            'Paid to Local Store',
            '634700112299',
            '- Rs.—',
            'Failed',
        ],
    ];
}

/** Rows of the sample HDFC bank statement. */
function sampleBankRows(lm) {
    const ht = sampleSourceTxns(lm, (t) => t.acct === 'hdfc' || t.to === 'hdfc')
        .slice()
        .reverse();
    return [
        ['Date', 'Narration', 'Chq./Ref.No.', 'Withdrawal Amt.', 'Deposit Amt.'],
        ...ht.map((transaction) => {
            const inc = transaction.type === 'income' || transaction.to === 'hdfc';
            return [
                sampleShortDate(transaction.date),
                transaction.mer,
                transaction.ref || '',
                inc ? '' : transaction.amt.toFixed(2),
                inc ? transaction.amt.toFixed(2) : '',
            ];
        }),
        [sampleShortDate(dateInMonth(lm, 25)), 'SMS alert charges', '', '17.70', ''],
        [
            sampleShortDate(dateInMonth(lm, 26)),
            'NEFT from Priya Sharma · rent share',
            '',
            '',
            '8000.00',
        ],
        [sampleShortDate(dateInMonth(lm, 27)), 'Swiggy Instamart', '', '538.00', ''],
    ];
}

/** Rows of the sample credit card statement. */
function sampleCardRows(lm) {
    const ct = sampleSourceTxns(lm, (t) => t.acct === 'icicicc' || t.to === 'icicicc')
        .slice()
        .reverse();
    return [
        ['Transaction Date', 'Details', 'Reference Number', 'Amount (INR)', 'Type'],
        ...ct.map((transaction) => [
            sampleLongDate(transaction.date),
            transaction.mer,
            '',
            transaction.amt.toFixed(2),
            transaction.to === 'icicicc' || transaction.type === 'income' ? 'CR' : 'DR',
        ]),
        [sampleLongDate(dateInMonth(lm, 22)), 'Zomato', '', '486.00', 'DR'],
        [sampleLongDate(dateInMonth(lm, 24)), 'Uber India', '', '312.00', 'DR'],
    ];
}

/** The demo-mode sample statements (Paytm PDF, HDFC CSV, card CSV) built from last month's entries. */
function sampleFiles() {
    const lm = addMonths(CURRENT_MONTH_KEY, -1);
    const prow = samplePaytmRows(lm);
    const hrow = sampleBankRows(lm);
    const crow = sampleCardRows(lm);
    return [
        {
            name:
                'Paytm_UPI_Statement_' +
                MONTH_SHORT_NAMES[+lm.slice(5) - 1] +
                lm.slice(0, 4) +
                '.pdf',
            kind: 'pdf',
            acct: 'hdfc',
            rows: prow,
            desc: 'Paytm UPI statement · PDF · ' + (prow.length - 1) + ' rows',
        },
        {
            name: 'HDFC_Bank_XX4821_' + lm.replace('-', '') + '.csv',
            kind: 'csv',
            acct: 'hdfc',
            rows: hrow,
            desc: 'HDFC Bank statement · CSV · ' + (hrow.length - 1) + ' rows',
        },
        {
            name:
                'ICICI_AmazonPay_Card_' +
                MONTH_SHORT_NAMES[+lm.slice(5) - 1] +
                lm.slice(0, 4) +
                '.csv',
            kind: 'card',
            acct: 'icicicc',
            rows: crow,
            desc: 'Credit card statement · CSV · ' + (crow.length - 1) + ' rows',
        },
    ].filter(
        (f) =>
            appState.accounts.some((account) => account.id == f.acct) ||
            appState.cards.some((card) => card.id == f.acct),
    );
}
