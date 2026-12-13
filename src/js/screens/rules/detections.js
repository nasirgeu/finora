/**
 * Detections
 *
 * Recurring items, subscriptions and anomalies found in the data.
 */

/** Expenses of the last year that are more than 4 times the median of their category (and over ₹3,000). */
function detectUnusualSpending() {
  const anom = [];
  S.txns
    .filter(t => t.type == 'expense' && ddiff(t.date, TD) <= 365)
    .forEach(t => {
      const h = S.txns
        .filter(x => x.cat == t.cat && x.type == 'expense')
        .map(x => x.amt)
        .sort((a, b) => a - b);
      const md = h[Math.floor(h.length / 2)];
      if (h.length > 10 && t.amt > md * 4 && t.amt > 3000) anom.push(t);
    });
  return anom;
}

/** Transactions that share a fingerprint with another one. */
function detectDuplicateTxns() {
  const fpC = {};
  S.txns.forEach(t => (fpC[t.fp] = (fpC[t.fp] || 0) + 1));
  return S.txns.filter(t => fpC[t.fp] > 1);
}

/** A heading with a count, then the rows, or an "empty" line when there are none. */
function detectBlock(title, count, items, emptyText) {
  return [
    `<div class="sh">`,
    `<span>${title}</span>`,
    `<span>${count}</span>`,
    `</div>`,
    `<div class="list">${items || empty('check', emptyText)}</div>`,
  ].join('');
}

/** A block of transaction rows, showing at most `limit` of them. */
function detectTxBlock(title, list, limit, emptyText) {
  const rows = list
    .slice(0, limit)
    .map(t => txRow(t))
    .join('');
  return detectBlock(title, list.length, rows, emptyText);
}

/** The recurring-payments block: the six most regular payments, linking to the Recurring screen. */
function detectRecurringBlock(rec) {
  const rows = rec
    .slice(0, 6)
    .map(r =>
      li({
        icon: ib(r.cat),
        t1: esc(r.mer),
        t2: r.months + ' months · about ' + M(r.med),
        go: 'recurring',
      })
    )
    .join('');
  return detectBlock('Recurring payments', rec.length, rows, 'None');
}

/** The subscriptions block: each subscription with its usual monthly amount. */
function detectSubscriptionsBlock(subs) {
  const rows = subs
    .map(r => li({ icon: ib('Subscriptions'), t1: esc(r.mer), rt: M(r.med) + '/mo' }))
    .join('');
  return detectBlock('Subscriptions', subs.length, rows, 'None');
}

SC.detect = () => {
  const rec = detectRecurring();
  const subs = rec.filter(r => r.cat == 'Subscriptions');
  const l90 = S.txns.filter(t => ddiff(t.date, TD) <= 90);
  const refunds = l90.filter(t => t.cat == 'Refunds');
  const atm = l90.filter(t => /atm/i.test(t.mer));
  const self = l90.filter(
    t => t.type == 'transfer' && S.accounts.some(a => a.id == t.to) && !/atm/i.test(t.mer)
  );
  const sal = S.txns.filter(t => t.cat == 'Salary').slice(0, 3);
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
      note(
        'Transfers, cash withdrawals and card bill payments are excluded from spending so they aren’t counted twice.',
        'info'
      ),
    ].join('\n '),
  };
};
