/**
 * Detections
 *
 * Recurring items, subscriptions and anomalies found in the data.
 */

/** Expenses of the last year that are more than 4 times the median of their category (and over ₹3,000). */
function detectUnusualSpending() {
    const anom = [];
    appState.txns
        .filter(
            (transaction) =>
                transaction.type === 'expense' && daysBetween(transaction.date, TODAY_KEY) <= 365,
        )
        .forEach((t) => {
            const h = appState.txns
                .filter((transaction) => transaction.cat == t.cat && transaction.type === 'expense')
                .map((x) => x.amt)
                .sort((a, b) => a - b);
            const md = h[Math.floor(h.length / 2)];
            if (h.length > 10 && t.amt > md * 4 && t.amt > 3000) anom.push(t);
        });
    return anom;
}

/** Transactions that share a fingerprint with another one. */
function detectDuplicateTxns() {
    const fpC = {};
    appState.txns.forEach((transaction) => (fpC[transaction.fp] = (fpC[transaction.fp] || 0) + 1));
    return appState.txns.filter((transaction) => fpC[transaction.fp] > 1);
}

/** A heading with a count, then the rows, or an "empty" line when there are none. */
function detectBlock(title, count, items, emptyText) {
    return [
        `<div class="sh">`,
        `<span>${title}</span>`,
        `<span>${count}</span>`,
        `</div>`,
        `<div class="list">${items || emptyView('check', emptyText)}</div>`,
    ].join('');
}

/** A block of transaction rows, showing at most `limit` of them. */
function detectTxBlock(title, list, limit, emptyText) {
    const rows = list
        .slice(0, limit)
        .map((t) => transactionRow(t))
        .join('');
    return detectBlock(title, list.length, rows, emptyText);
}

/** The recurring-payments block: the six most regular payments, linking to the Recurring screen. */
function detectRecurringBlock(rec) {
    const rows = rec
        .slice(0, 6)
        .map((r) =>
            listItem({
                icon: categoryChip(r.cat),
                t1: escapeHtml(r.mer),
                t2: r.months + ' months · about ' + formatMoney(r.med),
                go: 'recurring',
            }),
        )
        .join('');
    return detectBlock('Recurring payments', rec.length, rows, 'None');
}

/** The subscriptions block: each subscription with its usual monthly amount. */
function detectSubscriptionsBlock(subs) {
    const rows = subs
        .map((r) =>
            listItem({
                icon: categoryChip('Subscriptions'),
                t1: escapeHtml(r.mer),
                rt: formatMoney(r.med) + '/mo',
            }),
        )
        .join('');
    return detectBlock('Subscriptions', subs.length, rows, 'None');
}

screens.detect = () => {
    const rec = detectRecurring();
    const subs = rec.filter((r) => r.cat === 'Subscriptions');
    const l90 = appState.txns.filter(
        (transaction) => daysBetween(transaction.date, TODAY_KEY) <= 90,
    );
    const refunds = l90.filter((t) => t.cat === 'Refunds');
    const atm = l90.filter((t) => /atm/i.test(t.mer));
    const self = l90.filter(
        (t) =>
            t.type === 'transfer' &&
            appState.accounts.some((account) => account.id == t.to) &&
            !/atm/i.test(t.mer),
    );
    const sal = appState.txns.filter((transaction) => transaction.cat === 'Salary').slice(0, 3);
    const anom = detectUnusualSpending();
    const dups = detectDuplicateTxns();
    // The three groups are joined with a newline and a space, exactly as the old single template did.
    return {
        title: 'Smart detections',
        body: [
            detectTxBlock('Salary detected', sal, 3, 'None') +
                detectRecurringBlock(rec) +
                detectSubscriptionsBlock(subs),
            detectTxBlock('Unusual spending · last 12 months', anom, 6, 'Nothing unusual') +
                detectTxBlock('Refunds · 90 days', refunds, 4, 'None') +
                detectTxBlock('Cash withdrawals · 90 days', atm, 3, 'None') +
                detectTxBlock('Transfers between your accounts · 90 days', self, 3, 'None') +
                detectTxBlock('Duplicate transactions', dups, 6, 'No duplicates'),
            noteBox(
                'Transfers, cash withdrawals and card bill payments are excluded from spending so they aren’t counted twice.',
                'info',
            ),
        ].join('\n '),
    };
};
