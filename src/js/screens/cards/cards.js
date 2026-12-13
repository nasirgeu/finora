/**
 * Credit cards
 *
 * Cards with dues, statements and card payment.
 */

SC.cards = () => ({
  title: 'Credit cards',
  sub: 'No credit score or bureau data is accessed.',
  right: `<button class="nbtn" data-act="addCard" aria-label="Add card">${ic('plus')}</button>`,
  body:
    (S.cards.length
      ? ''
      : empty('credit-card', 'No cards yet', 'Add a credit card to track dues and rewards.')) +
    S.cards
      .map(c => {
        const pays = S.txns.filter(t => t.to == c.id).slice(0, 6);
        const ci = cardInfo(c);
        const byc = {};
        S.txns
          .filter(t => t.acct == c.id && t.type == 'expense' && mkOf(t.date) == CURM)
          .forEach(t => (byc[t.cat] = (byc[t.cat] || 0) + t.amt));
        return [
          `<div style="border-radius:18px;padding:16px;color:#fff;background:linear-gradient(135deg,${c.color},#0a0f1a);margin-bottom:12px;aspect-ratio:1.7;display:flex;flex-direction:column;justify-content:space-between">`,
          `<div class="flex" style="justify-content:space-between">`,
          `<b>${esc(c.bank)}</b>`,
          ic('nfc'),
          `</div>`,
          `<div>`,
          `<div style="font-size:12px;opacity:.7">Outstanding</div>`,
          `<div class="big num" style="color:#fff">${M(ci.out)}</div>`,
          `</div>`,
          `<div class="flex" style="justify-content:space-between;font-size:13px">`,
          `<span>${esc(c.name)}</span>`,
          `<span>•••• ${c.last}`,
          `</span>`,
          `</div>`,
          `</div>\n <div class="card">`,
          `<div class="flex small" style="justify-content:space-between;margin-bottom:5px">`,
          `<span>Credit used ${P(ci.util, 0)}`,
          `</span>`,
          `<span class="sub">Limit ${MS(c.limit)}`,
          `</span>`,
          `</div>`,
          bar(ci.util, ci.util > 30 ? 'var(--warn)' : 'var(--acc)'),
          `<div class="tiny sub"`,
          ` style="margin-top:4px">Keeping use under 30% of the limit is generally considered healthy.</div>\n <div`,
          ` class="row" style="margin-top:6px">`,
          `<span>Available limit</span>`,
          `<b class="num pos">${M(ci.avail)}</b>`,
          `</div>`,
          `<div class="row">`,
          `<span>Billing date</span>`,
          `<b>`,
          c.bill == 1 ? '1st (statement closes month-end)' : c.bill + th(c.bill) + ' of each month',
          `</b>`,
          `</div>`,
          `<div class="row">`,
          `<span>Statement balance</span>`,
          `<b class="num">${M(ci.stm)}</b>`,
          `</div>`,
          `<div class="row">`,
          `<span>Minimum due (estimate: 5%, min ₹200)</span>`,
          `<b class="num">${M(ci.min)}</b>`,
          `</div>`,
          `<div class="row">`,
          `<span>Due date</span>`,
          `<b>`,
          ci.stm ? dlab(ci.due) + ' · ' + ddiff(TD, ci.due) + ' days' : 'Paid',
          `</b>`,
          `</div>`,
          `<div class="row">`,
          `<span>Unbilled (next statement)</span>`,
          `<b class="num">${M(ci.unb)}</b>`,
          `</div>`,
          `<div class="row">`,
          `<span>Rewards earned, last 12 months</span>`,
          `<b class="num pos">${M(ci.rewards)}</b>`,
          `</div>`,
          `<div class="row">`,
          `<span>Annual fee</span>`,
          `<b>`,
          c.fee
            ? M(c.fee) +
              (c.waive
                ? ` · waived at ${MS(c.waive)} spend (${Math.round((ci.yr / c.waive) * 100)}% there)`
                : '')
            : 'Free',
          `</b>`,
          `</div>\n <div class="tiny sub" style="margin-top:6px">${esc(c.benefits)}</div>\n `,
          Object.keys(byc).length
            ? [
                `<div class="sh" style="margin-left:0">Spent this month</div>`,
                hbars(
                  Object.entries(byc)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, v]) => ({ label: k, val: v, col: catIc(k)[1], dot: 1 }))
                ),
              ].join('')
            : '',
          `\n <div class="sh" style="margin-left:0">Payment history</div>`,
          pays.length
            ? pays
                .map(t =>
                  [
                    `<div class="row small">`,
                    `<span>`,
                    `${dlab(t.date)} · from ${esc(acctName(t.acct))}`,
                    `</span>`,
                    `<b class="num">${M(t.amt)}</b>`,
                    `</div>`,
                  ].join('')
                )
                .join('')
            : '<div class="small sub">No payments yet</div>',
          `\n <div class="g2" style="margin-top:10px">`,
          ci.stm > 0
            ? [
                `<button class="btn" data-act="payCard" data-id="${c.id}">Pay ${MS(ci.stm, { show: true })}`,
                `</button>`,
              ].join('')
            : '<span></span>',
          `<button class="btn sec" data-act="editCard" data-id="${c.id}">Edit card</button>`,
          `</div>`,
          `</div>`,
        ].join('');
      })
      .join('') +
    [
      `<div class="sh">Spending by card · last 6 months</div>`,
      `<div class="card">`,
      (() => {
        const ks = agg().keys.slice(-6);
        return cBars({
          labels: ks.map(k => MN[+k.slice(5) - 1]),
          series: S.cards.map((c, i) => ({
            name: c.name,
            col: i ? '#E0673A' : '#1b3a6b',
            vals: ks.map(k =>
              sum(
                S.txns.filter(t => t.acct == c.id && t.type == 'expense' && mkOf(t.date) == k),
                t => t.amt
              )
            ),
          })),
          h: 130,
        });
      })(),
      `</div>`,
    ].join(''),
});

A.payCard = async d => {
  const c = byId(S.cards, d.id);
  const ci = cardInfo(c);
  if (!ci.stm) {
    toast('Nothing due on this card');
    return;
  }
  if (
    !(await ask(
      'Pay card bill?',
      `${M(ci.stm, { show: true })} from ${esc(acctName(S.accounts.find(a => a.kind == 'Bank')?.id || ''))} to ${esc(c.name)}. This records a transfer; it does not move real money.`,
      'Record payment'
    ))
  )
    return;
  const t = {
    id: uid('t'),
    type: 'transfer',
    amt: ci.stm,
    mer: c.name + ' bill payment',
    cat: 'Card payment',
    acct: (S.accounts.find(a => a.kind == 'Bank') || S.accounts[0]).id,
    to: c.id,
    method: 'Bank transfer',
    date: TD,
    time: new Date().toTimeString().slice(0, 5),
    tags: [],
    note: '',
    ref: '',
    src: 'manual',
  };
  t.fp = fpOf(t);
  S.txns.unshift(t);
  audit('Paid card bill', c.name + ' ' + ci.stm);
  save();
  if (SHEETS.length) closeSheet();
  rr();
  toast('Card payment recorded');
};
