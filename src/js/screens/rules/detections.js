/**
 * Detections
 *
 * Recurring items, subscriptions and anomalies found in the data.
 */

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
  const fpC = {};
  S.txns.forEach(t => (fpC[t.fp] = (fpC[t.fp] || 0) + 1));
  const dups = S.txns.filter(t => fpC[t.fp] > 1);
  const blk = (t, n, items, emp) =>
    [
      `<div class="sh">`,
      `<span>${t}</span>`,
      `<span>${n}</span>`,
      `</div>`,
      `<div class="list">${items || empty('check', emp)}</div>`,
    ].join('');
  return {
    title: 'Smart detections',
    body: `${blk('Salary detected', sal.length, sal.map(t => txRow(t)).join(''), 'None')}${blk(
      'Recurring payments',
      rec.length,
      rec
        .slice(0, 6)
        .map(r =>
          li({
            icon: ib(r.cat),
            t1: esc(r.mer),
            t2: r.months + ' months · about ' + M(r.med),
            go: 'recurring',
          })
        )
        .join(''),
      'None'
    )}${blk('Subscriptions', subs.length, subs.map(r => li({ icon: ib('Subscriptions'), t1: esc(r.mer), rt: M(r.med) + '/mo' })).join(''), 'None')}
 ${blk(
   'Unusual spending · last 12 months',
   anom.length,
   anom
     .slice(0, 6)
     .map(t => txRow(t))
     .join(''),
   'Nothing unusual'
 )}${blk(
   'Refunds · 90 days',
   refunds.length,
   refunds
     .slice(0, 4)
     .map(t => txRow(t))
     .join(''),
   'None'
 )}${blk(
   'Cash withdrawals · 90 days',
   atm.length,
   atm
     .slice(0, 3)
     .map(t => txRow(t))
     .join(''),
   'None'
 )}${blk(
   'Transfers between your accounts · 90 days',
   self.length,
   self
     .slice(0, 3)
     .map(t => txRow(t))
     .join(''),
   'None'
 )}${blk(
   'Duplicate transactions',
   dups.length,
   dups
     .slice(0, 6)
     .map(t => txRow(t))
     .join(''),
   'No duplicates'
 )}
 ${note('Transfers, cash withdrawals and card bill payments are excluded from spending so they aren’t counted twice.', 'info')}`,
  };
};
