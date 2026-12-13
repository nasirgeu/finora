/**
 * Credit cards
 *
 * Cards with dues, statements and card payment.
 */

SC.cards = () => ({
  title: 'Credit cards',
  sub: 'No credit score or bureau data is accessed.',
  right: `<button class="nbtn" data-act="addCard" aria-label="Add card">${ic('plus')}</button>`,
  body: cardsEmptyState() + S.cards.map(cardPanel).join('') + cardsSpendingChart(),
});

function cardsEmptyState() {
  if (S.cards.length) return '';
  return empty('credit-card', 'No cards yet', 'Add a credit card to track dues and rewards.');
}

/** One card: the coloured card face, then a panel with limit use, statement details and payments. */
function cardPanel(c) {
  const ci = cardInfo(c);
  const pays = S.txns.filter(t => t.to == c.id).slice(0, 6);
  // The parts are joined with a newline and a space, exactly as the old single template did.
  return (
    [
      cardFace(c, ci),
      cardUsageHead(c, ci),
      cardStatementRows(c, ci),
      `<div class="tiny sub" style="margin-top:6px">${esc(c.benefits)}</div>`,
      cardSpentThisMonth(c),
      cardPaymentHistory(pays),
      cardButtons(c, ci),
    ].join('\n ') + '</div>'
  );
}

/** The coloured card graphic with the bank, outstanding amount, name and last four digits. */
function cardFace(c, ci) {
  return [
    [
      `<div style="border-radius:18px;padding:16px;color:#fff;background:linear-gradient(135deg,${c.color},#0a0f1a);margin-bottom:12px;aspect-ratio:1.7;display:flex;flex-direction:column;justify-content:space-between">`,
    ].join(''),
    `<div class="flex" style="justify-content:space-between"><b>${esc(c.bank)}</b>${ic('nfc')}</div>`,
    [
      `<div>`,
      `<div style="font-size:12px;opacity:.7">Outstanding</div>`,
      `<div class="big num" style="color:#fff">${M(ci.out)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="flex" style="justify-content:space-between;font-size:13px">`,
      `<span>${esc(c.name)}</span>`,
      `<span>•••• ${c.last}`,
      `</span>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Opens the card's panel: how much of the limit is used, with a bar and a healthy-use hint. */
function cardUsageHead(c, ci) {
  return [
    [
      `<div class="card">`,
      `<div class="flex small" style="justify-content:space-between;margin-bottom:5px">`,
      `<span>Credit used ${P(ci.util, 0)}`,
      `</span>`,
      `<span class="sub">Limit ${MS(c.limit)}`,
      `</span>`,
      `</div>`,
    ].join(''),
    `${bar(ci.util, ci.util > 30 ? 'var(--warn)' : 'var(--acc)')}`,
    [
      `<div class="tiny sub"`,
      ` style="margin-top:4px">Keeping use under 30% of the limit is generally considered healthy.</div>`,
    ].join(''),
  ].join('');
}

/** Label/value rows: available limit, billing and due dates, statement, unbilled, rewards and fee. */
function cardStatementRows(c, ci) {
  const billing =
    c.bill == 1 ? '1st (statement closes month-end)' : c.bill + th(c.bill) + ' of each month';
  const due = ci.stm ? dlab(ci.due) + ' · ' + ddiff(TD, ci.due) + ' days' : 'Paid';
  return [
    [
      `<div class="row" style="margin-top:6px">`,
      `<span>Available limit</span>`,
      `<b class="num pos">${M(ci.avail)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><span>Billing date</span><b>${billing}</b></div>`,
    `<div class="row"><span>Statement balance</span><b class="num">${M(ci.stm)}</b></div>`,
    [
      `<div class="row">`,
      `<span>Minimum due (estimate: 5%, min ₹200)</span>`,
      `<b class="num">${M(ci.min)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><span>Due date</span><b>${due}</b></div>`,
    `<div class="row"><span>Unbilled (next statement)</span><b class="num">${M(ci.unb)}</b></div>`,
    [
      `<div class="row">`,
      `<span>Rewards earned, last 12 months</span>`,
      `<b class="num pos">${M(ci.rewards)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><span>Annual fee</span><b>${cardAnnualFee(c, ci)}</b></div>`,
  ].join('');
}

function cardAnnualFee(c, ci) {
  if (!c.fee) return 'Free';
  const waiver = c.waive
    ? ` · waived at ${MS(c.waive)} spend (${Math.round((ci.yr / c.waive) * 100)}% there)`
    : '';
  return M(c.fee) + waiver;
}

/** Bars of this month's spending on the card by category, or nothing when there is none. */
function cardSpentThisMonth(c) {
  const byc = {};
  S.txns
    .filter(t => t.acct == c.id && t.type == 'expense' && mkOf(t.date) == CURM)
    .forEach(t => (byc[t.cat] = (byc[t.cat] || 0) + t.amt));
  if (!Object.keys(byc).length) return '';
  const bars = hbars(
    Object.entries(byc)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => ({ label: k, val: v, col: catIc(k)[1], dot: 1 }))
  );
  return `<div class="sh" style="margin-left:0">Spent this month</div>${bars}`;
}

function cardPaymentHistory(pays) {
  const rows = pays.length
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
    : '<div class="small sub">No payments yet</div>';
  return `<div class="sh" style="margin-left:0">Payment history</div>${rows}`;
}

/** Pay (only when a statement is due) and Edit buttons; the trailing div closes the panel's own card. */
function cardButtons(c, ci) {
  const pay =
    ci.stm > 0
      ? [
          `<button class="btn" data-act="payCard" data-id="${c.id}">Pay ${MS(ci.stm, { show: true })}`,
          `</button>`,
        ].join('')
      : '<span></span>';
  return [
    `<div class="g2" style="margin-top:10px">`,
    `${pay}`,
    `<button class="btn sec" data-act="editCard" data-id="${c.id}">Edit card</button>`,
    `</div>`,
  ].join('');
}

/** Bar chart of each card's spending over the last six months. */
function cardsSpendingChart() {
  const ks = agg().keys.slice(-6);
  const chart = cBars({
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
  return `<div class="sh">Spending by card · last 6 months</div><div class="card">${chart}</div>`;
}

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
