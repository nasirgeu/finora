/**
 * Home detail sheets
 *
 * Tap Spent / Income / Saved to open a sheet that reconciles with the monthly aggregates.
 */

// Home details: tap Spent / Income / Saved to expand

/** The month Home is showing: the one picked with the month switch, or the current month. */
function hmK() {
  const c = agg();
  return HMK && c.by[HMK] ? HMK : CURM;
}

/** The usual monthly spending: the average of up to 12 earlier months that had any. */
function usualOf(c) {
  const past = c.keys.filter(x => x < CURM && c.by[x].exp > 0).slice(-12);
  return past.length ? Math.round(sum(past, x => c.by[x].exp) / past.length) : 0;
}

/** Colour of a category, grey when it is unknown. */
function catCol(n) {
  return (CATS[n] || [0, '#8E8E93'])[1];
}

/** Bars of spending per day of the month, with the days still to come greyed out. */
function dayBars(b, k, cur) {
  const dm = dimk(k);
  const nd = cur ? TODAY.getDate() : dm;
  const vals = [...Array(dm)].map((_, i) => b.days[i + 1] || 0);
  const mx = Math.max(...vals, 1);
  const monthName = esc(mlong(k).split(' ')[0]);
  const bars = vals.map((v, i) => dayBar(v, i, nd, cur, mx, monthName)).join('');
  return [
    [
      `<div style="display:flex;align-items:flex-end;gap:2px;height:86px;margin:10px 0 4px">${bars}</div>`,
    ].join(''),
    [
      `<div class="flex tiny sub" style="justify-content:space-between">`,
      `<span>1</span>`,
      `<span>${Math.round(dm / 2)}</span>`,
      `<span>${dm}</span>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** One day's bar: height by spend, grey for future days, with a tooltip. */
function dayBar(v, i, nd, cur, mx, monthName) {
  const color = i + 1 > nd ? 'var(--line)' : v ? 'var(--acc)' : 'var(--fill)';
  const opacity = i + 1 == nd && cur ? 1 : 0.85;
  return [
    `<i style="flex:1;border-radius:2px 2px 0 0;min-height:2px;height:${Math.max(2, (v / mx) * 100)}%;background:${color};opacity:${opacity}" data-tip="${i + 1} ${monthName} · ${esc(M(v))}">`,
    `</i>`,
  ].join('');
}

A.spDet = () => {
  const c = agg();
  const k = hmK();
  const b = c.by[k];
  const cur = k == CURM;
  const nd = cur ? TODAY.getDate() : dimk(k);
  const usual = usualOf(c);
  const diff = usual ? b.exp - usual : 0;
  const cats = Object.entries(b.cats).sort((a, b) => b[1] - a[1]);
  const tot = b.exp || 1;
  const top = S.txns
    .filter(t => t.type == 'expense' && mkOf(t.date) == k)
    .sort((a, b) => b.amt - a.amt)
    .slice(0, 5);
  sheet({
    title: 'Spending · ' + mlong(k),
    ok: 'Done',
    nocancel: true,
    full: true,
    body: spendSheetBody({ b, k, cur, nd, usual, diff, cats, tot, top }),
  });
};

/** Sheet body for Spent: the total against a usual month, daily bars, categories and biggest expenses. */
function spendSheetBody(x) {
  // The daily bars follow a newline with no space and the other parts a newline and a space, exactly as the old single template did.
  return [
    spendHeadCard(x.b, x.cur, x.usual, x.diff) + '\n' + dayBars(x.b, x.k, x.cur),
    spendDailyRows(x.b, x.k, x.nd),
    spendCategoryCard(x.cats, x.tot),
    spendBiggestList(x.top),
    [
      `<button class="btn sec" style="margin-top:12px" data-act="goTab" data-t="txns" data-s="txns"`,
      ` data-p="{}">See all transactions</button>`,
      `<div style="height:6px">`,
      `</div>`,
    ].join(''),
  ].join('\n ');
}

/** Opens the Spent card: the amount and how it compares with a usual month (before the daily bars). */
function spendHeadCard(b, cur, usual, diff) {
  const compare = usual
    ? (diff > 0
        ? '<b class="neg">' + M(diff) + ' above</b>'
        : '<b class="pos">' + M(-diff) + ' below</b>') +
      ' your usual month (' +
      M(usual) +
      ')'
    : 'No earlier months to compare with yet.';
  // The two lines are joined with a newline and a space, exactly as the old single template did.
  return [
    [
      `<div class="card" style="margin:0 0 12px">`,
      `<div class="tiny sub">Spent ${cur ? 'so far' : 'in the month'}`,
      `</div>`,
      `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${M(b.exp)}</div>`,
    ].join(''),
    `<div class="small sub">${compare}</div>`,
  ].join('\n ');
}

/** Average per day and number of transactions; closes the Spent card. */
function spendDailyRows(b, k, nd) {
  const count = S.txns.filter(t => t.type == 'expense' && mkOf(t.date) == k).length;
  return [
    [
      `<div class="row small" style="margin-top:8px">`,
      `<span class="sub">Average per day</span>`,
      `<b class="num">${M(Math.round(b.exp / Math.max(1, nd)))}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row small"><span class="sub">Transactions</span><b>${count}</b></div></div>`,
  ].join('');
}

/** The "By category" card, empty when nothing was spent. */
function spendCategoryCard(cats, tot) {
  if (!cats.length) return '';
  const rows = cats.map(([n, v]) => spendCategoryRow(n, v, tot, cats[0][1])).join('');
  return `<div class="sh">By category</div><div class="card" style="margin:0 0 12px">${rows}</div>`;
}

/** One category: colour dot, name, amount, share of the month and a bar scaled to the biggest category. */
function spendCategoryRow(n, v, tot, biggest) {
  return [
    [
      `<div style="padding:7px 0;cursor:pointer" data-act="catGo" data-c="${esc(n)}">`,
      `<div class="flex" style="justify-content:space-between;font-size:14px">`,
    ].join(''),
    [
      `<span class="flex" style="gap:8px">`,
      `<b style="width:9px;height:9px;border-radius:5px;background:${catCol(n)}">`,
      `</b>`,
      esc(n),
      `</span>`,
    ].join(''),
    [
      `<span>`,
      `<b class="num">${M(v)}</b> <span class="tiny sub">`,
      `${Math.round((v / tot) * 100)}%</span>`,
      `</span>`,
      `</div>`,
    ].join(''),
    [
      `<div style="height:5px;border-radius:3px;background:var(--line);margin-top:5px;overflow:hidden">`,
      `<i style="display:block;height:100%;width:${Math.round((v / biggest) * 100)}%;background:${catCol(n)}">`,
      `</i>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** The five biggest expenses of the month, empty when there are none. */
function spendBiggestList(top) {
  if (!top.length) return '';
  return `<div class="sh">Biggest expenses</div><div class="list">${top.map(t => txRow(t)).join('')}</div>`;
}

A.incDet = () => {
  const c = agg();
  const k = hmK();
  const b = c.by[k];
  const pk = addM(k, -1);
  const pb = c.by[pk];
  const cur = k == CURM;
  const inc = S.txns
    .filter(t => t.type == 'income' && mkOf(t.date) == k)
    .sort((a, b) => b.amt - a.amt);
  sheet({
    title: 'Income · ' + mlong(k),
    ok: 'Done',
    nocancel: true,
    full: true,
    body: incomeSheetBody({ b, pb, pk, cur, inc }),
  });
};

/** Sheet body for Income: the total, the change from last month, what was spent and saved, and the income entries. */
function incomeSheetBody(x) {
  // The parts are joined with a newline and a space, exactly as the old single template did.
  return [
    incomeHeadCard(x.b, x.cur),
    incomeChangeNote(x.b, x.pb, x.pk),
    incomeSpentSavedRows(x.b),
    incomeReceivedList(x.inc),
    [
      `<button class="btn sec" style="margin-top:12px" data-act="addSal">`,
      `${ic('briefcase')} Add salary</button>`,
      `<div style="height:6px">`,
      `</div>`,
    ].join(''),
  ].join('\n ');
}

/** Opens the Income card with the amount received. */
function incomeHeadCard(b, cur) {
  return [
    `<div class="card" style="margin:0 0 12px">`,
    `<div class="tiny sub">Received ${cur ? 'so far' : 'in the month'}`,
    `</div>`,
    `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${M(b.inc)}</div>`,
  ].join('');
}

/** "₹x more / less than <last month>", when last month had income. */
function incomeChangeNote(b, pb, pk) {
  if (!(pb && pb.inc)) return '';
  const change =
    b.inc >= pb.inc
      ? '<b class="pos">' + M(b.inc - pb.inc) + ' more</b>'
      : '<b class="neg">' + M(pb.inc - b.inc) + ' less</b>';
  return `<div class="small sub">${change} than ${mlong(pk)} (${M(pb.inc)})</div>`;
}

/** How much of the income was spent and saved; closes the Income card. */
function incomeSpentSavedRows(b) {
  const rows = b.inc
    ? [
        [
          `<div class="row small" style="margin-top:8px">`,
          `<span class="sub">Spent from it</span>`,
          `<b class="num">`,
          `${M(b.exp)} · ${Math.round((b.exp / b.inc) * 100)}%</b>`,
          `</div>`,
        ].join(''),
        [
          `<div class="row small">`,
          `<span class="sub">Saved</span>`,
          `<b class="num">`,
          `${M(b.sav)} · ${Math.round((b.sav / b.inc) * 100)}%</b>`,
          `</div>`,
        ].join(''),
      ].join('')
    : '';
  return rows + '</div>';
}

/** The income entries of the month, or an empty state. */
function incomeReceivedList(inc) {
  if (!inc.length) {
    return empty('briefcase', 'No income recorded', 'Add your salary or other income from Update.');
  }
  return `<div class="sh">Money received</div><div class="list">${inc.map(t => txRow(t)).join('')}</div>`;
}

/** True for a transfer that counts as money put aside (false if the check itself fails). */
function isSavingTransfer(t) {
  try {
    return isSaveTx(t);
  } catch (e) {
    return false;
  }
}

A.savDet = () => {
  const c = agg();
  const k = hmK();
  const b = c.by[k];
  const sv = S.txns
    .filter(t => t.type == 'transfer' && mkOf(t.date) == k && isSavingTransfer(t))
    .sort((a, b) => b.amt - a.amt);
  sheet({
    title: 'Saved · ' + mlong(k),
    ok: 'Done',
    nocancel: true,
    full: true,
    body: savedSheetBody(b, sv),
  });
};

/** Sheet body for Saved: income minus spending, where the saving went, and the transfers put aside. */
function savedSheetBody(b, sv) {
  // The parts are joined with a newline and a space, exactly as the old single template did.
  return [
    savedHeadCard(b),
    savedSumRows(b),
    savedNote(b),
    savedWhereList(b),
    sv.length
      ? `<div class="sh">Money put aside</div><div class="list">${sv.map(t => txRow(t)).join('')}</div>`
      : '',
    [
      `<p class="hint"`,
      ` style="margin-top:10px">Saved = income − spending. Moving older savings between your own accounts or into a deposit is not new saving.</p>`,
    ].join(''),
  ].join('\n ');
}

/** Opens the Saved card with the saved amount. */
function savedHeadCard(b) {
  return [
    `<div class="card" style="margin:0 0 12px">`,
    `<div class="tiny sub">Saved</div>`,
    `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${M(b.sav)}</div>`,
  ].join('');
}

/** Income, minus spending, equals saved. */
function savedSumRows(b) {
  return [
    [
      `<div class="row small" style="margin-top:6px">`,
      `<span class="sub">Income</span>`,
      `<b class="num">${M(b.inc)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row small"><span class="sub">− Spending</span><b class="num">${M(b.exp)}</b></div>`,
    `<div class="row small"><b>= Saved</b><b class="num">${M(b.sav)}</b></div>`,
  ].join('');
}

/** A note when spending beat income; closes the Saved card. */
function savedNote(b) {
  const warning =
    b.exp > b.inc
      ? '<div class="tiny sub" style="margin-top:6px">Spending was higher than income, so nothing counts as saved this month.</div>'
      : '';
  return warning + '</div>';
}

/** Where the saving went: put aside, debt repaid and kept in the bank. */
function savedWhereList(b) {
  const rows = [
    savedWhereRow('#635BFF', 'Put aside', 'SIPs, gold, FDs and other investments', b.inv),
    savedWhereRow(
      '#0FA3B1',
      'Debt repaid',
      'Loan principal paid (interest is a cost, not saving)',
      b.debt
    ),
    savedWhereRow('#9AA3B2', 'Kept in the bank', 'Everything else you did not spend', b.kept),
  ].join('');
  return `<div class="sh">Where it went</div><div class="list">${rows}</div>`;
}

/** One "where it went" line: colour dot, title, explanation and amount. */
function savedWhereRow(col, t, sub, v) {
  return [
    `<div class="li noic">`,
    `<span style="width:10px;height:10px;border-radius:5px;background:${col};flex:none;margin-right:2px">`,
    `</span>`,
    `<div class="mid">`,
    `<div class="t1">${t}</div>`,
    `<div class="t2">${sub}</div>`,
    `</div>`,
    `<b class="num">${M(v)}</b>`,
    `</div>`,
  ].join('');
}

A.evt = d => {
  const e = JSON.parse(d.e);
  evtSheet(e);
};

function evtSheet(e) {
  sheet({
    title: e.kind,
    body: evtSheetBody(e),
  });
}

/** Sheet body for an event: icon, name, amount, due date and the buttons that fit its kind. */
function evtSheetBody(e) {
  // The parts are joined with a newline and a space, exactly as the old single template did
  // (including the empty line and the trailing space).
  return [evtHeadCard(e), '', evtActionButtons(e), ''].join('\n ');
}

/** The card with the event's icon, name, amount and when it is due. */
function evtHeadCard(e) {
  const due = e.paid
    ? 'Paid'
    : ddiff(TD, e.d) >= 0
      ? 'Due in ' + ddiff(TD, e.d) + ' days'
      : 'Overdue';
  return [
    [
      `<div class="card" style="text-align:center">`,
      `<span class="ib" style="--c:var(--acc);margin:0 auto 8px;width:52px;height:52px;border-radius:14px">${ic(e.ic)}</span>`,
    ].join(''),
    `<div style="font-weight:600;font-size:17px">${esc(e.name)}</div>`,
    `<div class="big num" style="margin:6px 0">${e.amt ? M(e.amt) : '—'}</div>`,
    `<div class="sub">${dlab(e.d)} · ${due}</div></div>`,
  ].join('');
}

/** The buttons for an event: mark a bill paid, pay a card bill, or jump to the loan, deposits or funds. */
function evtActionButtons(e) {
  return [
    e.kind == 'Bill' && !e.paid && e.ref
      ? `<button class="btn" data-act="payRec" data-id="${e.ref}">${ic('check')} Mark as paid</button>`
      : '',
    e.kind == 'Card bill'
      ? `<button class="btn" data-act="payCard" data-id="${e.ref}">${ic('credit-card')} Pay bill</button>`
      : '',
    e.kind == 'EMI'
      ? `<button class="btn sec" ${gp('loan', { id: e.ref })}>View loan</button>`
      : '',
    e.kind == 'FD maturity' ? `<button class="btn sec" ${gp('fd')}>View deposits</button>` : '',
    e.kind == 'SIP' ? `<button class="btn sec" ${gp('mf')}>View mutual funds</button>` : '',
  ].join('');
}

/* reminders are in-app only: nothing to schedule */
A.hmk = d => {
  const c = agg();
  const k = addM(HMK && c.by[HMK] ? HMK : CURM, +d.d);
  if (k > CURM || k < S.start) return;
  HMK = k == CURM ? null : k;
  rr();
};
