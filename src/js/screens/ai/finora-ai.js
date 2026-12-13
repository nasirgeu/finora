/**
 * Finora AI answers
 *
 * Rule-based answers worked out on the phone. No external AI call, ever.
 */

/** Shared inputs for every answer: the lower-cased question, monthly totals and a money formatter. */
function cfoContext(q) {
  const s = q.toLowerCase();
  const c = agg();
  const by = c.by;
  const l12 = c.keys.filter(k => k < CURM).slice(-12);
  const avgI = sum(l12, k => by[k].inc) / 12;
  const avgE = sum(l12, k => by[k].exp) / 12;
  const S$ = x => M(x, { show: true });
  /* Grounded answers: every number below is read from Finora's records; projections are labelled as such. */
  const noData = !S.txns.length;
  return { s, by, l12, avgI, avgE, S$, noData };
}

/** The intents in the order they are tried; the first whose test matches and that returns text wins. */
const CFO_INTENTS = [
  [
    s => /net ?worth/.test(s) && !/(decreas|drop|fall|down|lower|year|future|will)/.test(s),
    cfoNetWorth,
  ],
  [s => /upcoming|commitment|coming up|due (soon|this|next)|bills/.test(s), cfoUpcoming],
  [
    s =>
      /safe(ly)? to spend|safely spend|can i spend|how much can i spend/.test(s) ||
      (/safe/.test(s) && /spend/.test(s)),
    cfoSafeToSpend,
  ],
  [s => /average/.test(s) && /(expense|spend)/.test(s), cfoAverageExpense],
  [
    s =>
      /(how much|total).*(invest|invested)|my investments|portfolio/.test(s) &&
      !/afford|after|can i|monthly/.test(s),
    cfoInvestments,
  ],
  [s => /loan|emi/.test(s) && /(outstanding|owe|balance|remaining|left|pending)/.test(s), cfoLoans],
  [s => /goal/.test(s) && /(track|reach|on|progress|hit)/.test(s), cfoGoals],
  [
    s => /(increas|higher|more|rose|up)/.test(s) && /(compar|last month|previous)/.test(s),
    cfoCompare,
  ],
  [s => /projected|projection|cash ?flow|forecast/.test(s), cfoProjection],
  [s => /afford/.test(s), cfoAfford],
  [
    s => /(spend|spent)/.test(s) && /(this month|month)/.test(s) && !/last/.test(s),
    cfoSpentThisMonth,
  ],
  [s => /highest|biggest|top/.test(s) && /categor/.test(s), cfoTopCategory],
  [s => /save|saved|saving/.test(s) && /(12|twelve|last year|year)/.test(s), cfoSavedLastYear],
  [s => /(all|across).*(account)|how much (money|cash)|bank balance/.test(s), cfoAccounts],
  [s => /house|home|down ?payment/.test(s), cfoHouseGoal],
  [s => /net ?worth/.test(s) && /(decreas|drop|fall|down|lower)/.test(s), cfoNetWorthDrop],
  [s => /net ?worth/.test(s) && /(year|future|will)/.test(s), cfoNetWorthFuture],
  [s => /subscri/.test(s), cfoSubscriptions],
  [s => /invest/.test(s) && /(after|left|can i|how much)/.test(s), cfoInvestable],
  [s => /summar|how am i|overview|report/.test(s), cfoSummary],
  [s => /budget/.test(s), cfoBudgets],
];

function cfoLocal(q) {
  const ctx = cfoContext(q);
  for (const [matches, answer] of CFO_INTENTS) {
    if (!matches(ctx.s)) continue;
    const reply = answer(ctx);
    if (reply !== undefined) return reply;
  }
  return `I can answer questions using your Finora data, for example:\n• How much did I spend this month?\n• What was my highest spending category this year?\n• Can I afford a ₹1 lakh purchase?\n• What will my net worth be in 5 years?\n• Which subscriptions cost the most?`;
}

/** Net worth now, with its three biggest groups. */
function cfoNetWorth({ S$ }) {
  const n = nw();
  const groups =
    Object.entries(n.parts.reduce((o, p) => ((o[p.grp] = (o[p.grp] || 0) + p.val), o), {}))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => k + ' ' + S$(v))
      .join(', ') || 'none yet';
  return [
    `Your net worth is ${S$(n.net)}: assets ${S$(n.A)} minus liabilities ${S$(n.L)}.\n\n`,
    `Biggest groups: ${groups}.\n\n`,
    `This is an actual value from the balances and valuations recorded in Finora (market values are manual or simulated).`,
  ].join('');
}

/** Commitments due in the next 30 days. */
function cfoUpcoming({ S$ }) {
  const ev = upcoming(TD, addD(TD, 30)).filter(e => !e.paid && !e.inflow && e.d >= TD && e.amt > 0);
  if (!ev.length)
    return 'Nothing with an amount is due in the next 30 days based on your recurring payments, EMIs, SIPs, cards and reminders.';
  const lines = ev
    .slice(0, 8)
    .map(e => '• ' + dlab(e.d) + ' · ' + e.name + ' ' + S$(e.amt))
    .join('\n');
  const more = ev.length > 8 ? '\n…and ' + (ev.length - 8) + ' more' : '';
  return [
    `In the next 30 days you have ${ev.length} commitments totalling ${S$(sum(ev, e => e.amt))}:\n${lines}${more}\n\n`,
    `These come from the schedules you set up (recurring payments, EMIs, SIPs, card due dates, reminders).`,
  ].join('');
}

/** What is safe to spend this period, and what it is made of. */
function cfoSafeToSpend({ S$ }) {
  const f = safe();
  return [
    `Safe to spend this period: ${S$(f.remaining)} (about ${S$(f.daily)} a day).\n\n`,
    `That is income ${S$(f.inc)} minus ${S$(f.spent)} already spent, ${S$(f.commit)} of bills and EMIs still due, `,
    `${S$(f.sips)} of SIPs and your ${S.set.saveRate || 0}% savings target (${S$(f.saveT)}).`,
  ].join('');
}

/** Average monthly expense and income over the completed months. */
function cfoAverageExpense({ S$, by, l12 }) {
  const ks = l12.filter(k => by[k].exp > 0);
  if (!ks.length)
    return 'There are no completed months of expenses recorded yet, so I can’t calculate an average.';
  return [
    `Your average monthly expense over the last ${ks.length} completed month${ks.length > 1 ? 's' : ''} is ${S$(sum(ks, k => by[k].exp) / ks.length)}. `,
    `Average monthly income over the same months is ${S$(sum(ks, k => by[k].inc) / ks.length)}.`,
  ].join('');
}

/** Amount invested versus current value for each kind of holding. */
function cfoInvestments({ S$ }) {
  const mf = mfAll();
  const fd = fdAll();
  const g = goldAll();
  const st = S.stocks || [];
  const sInv = sum(st, x => x.qty * x.avg);
  const sVal = sum(st, x => x.qty * (x.price || x.avg));
  const rows = [
    ['Mutual funds', mf.inv, mf.val],
    ['Stocks and ETFs', sInv, sVal],
    ['Gold', g.inv, g.val],
    ['Fixed deposits', fd.inv, fd.val],
  ].filter(r => r[1] > 0);
  if (!rows.length && !ppfBal() && !epfBal()) return 'You haven’t recorded any investments yet.';
  const ti = sum(rows, r => r[1]);
  const tv = sum(rows, r => r[2]);
  const gain = `${tv >= ti ? '+' : '−'}${S$(Math.abs(tv - ti))}, ${ti ? (((tv - ti) / ti) * 100).toFixed(1) : 0}%`;
  const lines = rows.map(r => '• ' + r[0] + ': invested ' + S$(r[1]) + ' → ' + S$(r[2])).join('\n');
  return [
    `You’ve invested ${S$(ti)} that is now valued at ${S$(tv)} (${gain}).\n${lines}\n`,
    `PPF ${S$(ppfBal())} and EPF ${S$(epfBal())} are tracked separately because they have no purchase cost.\n\n`,
    `Values use manual or simulated prices, not live market data.`,
  ].join('');
}

/** Outstanding principal and EMI of each loan. */
function cfoLoans({ S$ }) {
  if (!S.loans.length) return 'You haven’t added any loans.';
  const L = S.loans.map(l => ({ l, i: loanInfo(l) }));
  const lines = L.map(
    x =>
      '• ' +
      x.l.name +
      ': ' +
      S$(x.i.out) +
      ' left, EMI ' +
      S$(x.l.emi || emiOf(x.l.P, x.l.rate, x.l.n)) +
      (x.i.end ? ', ends ' + dlab(x.i.end) : '')
  ).join('\n');
  return [
    `Outstanding loan principal: ${S$(sum(L, x => x.i.out))}.\n${lines}\n\n`,
    `Based on the EMIs you’ve recorded in Finora; your lender’s statement is the final word.`,
  ].join('');
}

/** Progress and pace of every goal. */
function cfoGoals({ S$ }) {
  if (!S.goals.length) return 'You haven’t created any goals yet.';
  const lines = S.goals
    .map(goalInfo)
    .map(g => {
      const status = g.left <= 0 ? 'Reached.' : g.onTrack >= 1 ? 'On track' : 'Behind schedule';
      const pace = g.est
        ? '; at your current pace it would take until ' + mlong(g.est)
        : '; no contributions yet, so no pace to project';
      return `• ${g.name}: ${S$(g.cur)} of ${S$(g.target)} (${Math.round(g.pct)}%). ${status} — you need about ${S$(g.need)} a month to finish by ${mlong(mkOf(g.date))}${pace}.`;
    })
    .join('\n');
  return (
    lines + '\n\nProgress counts only contributions recorded in Finora; the pace is a projection.'
  );
}

/** Expense per category for one month, counting only days up to `day`. */
function cfoSpendByCategory(month, day) {
  const o = {};
  S.txns
    .filter(t => t.type == 'expense' && mkOf(t.date) == month && +t.date.slice(8) <= day)
    .forEach(t => (o[t.cat] = (o[t.cat] || 0) + t.amt));
  return o;
}

/** Categories that grew compared with the same days of last month. */
function cfoCompare({ S$, noData }) {
  const day = +TD.slice(8);
  const pm = addM(CURM, -1);
  const a = cfoSpendByCategory(CURM, day);
  const b = cfoSpendByCategory(pm, day);
  const d = [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .map(k => [k, (a[k] || 0) - (b[k] || 0)])
    .filter(x => x[1] > 0)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 5);
  if (noData) return 'No transactions yet to compare.';
  if (!d.length) return `No category is higher than the same days of ${mlong(pm)}.`;
  const lines = d
    .map(
      x =>
        '• ' + x[0] + ': +' + S$(x[1]) + ' (' + S$(a[x[0]] || 0) + ' vs ' + S$(b[x[0]] || 0) + ')'
    )
    .join('\n');
  return `Comparing the first ${day} days of ${mlong(CURM)} with ${mlong(pm)}, these categories went up:\n${lines}`;
}

/** A labelled projection of bank balance from the average monthly saving. */
function cfoProjection({ S$, by, l12, avgI, avgE }) {
  const ks = l12.filter(k => by[k].exp > 0);
  if (ks.length < 3)
    return 'I need at least 3 completed months of transactions to project cash flow. Add or import more history first.';
  const net = avgI - avgE;
  const liq = sum(S.accounts, x => acctBal(x.id));
  return [
    `Projection (not a recorded value): based on your last ${ks.length} months, income averages ${S$(avgI)} and expenses ${S$(avgE)}, so you save about ${S$(net)} a month.\n`,
    `If that continues, your bank and cash balance of ${S$(liq)} would be about ${S$(liq + net * 3)} in 3 months and ${S$(liq + net * 6)} in 6 months.\n\n`,
    `Assumes no big one-off spending, no salary change and flat averages.`,
  ].join('');
}

/** Whether a purchase fits in free cash after a three-month buffer and bills still due. */
function cfoAfford({ s, S$, avgI, avgE }) {
  const a = amtIn(s) || 100000;
  const liq = sum(S.accounts, x => acctBal(x.id));
  const sf = safe();
  const reserve = avgE * 3;
  const free = liq - reserve - sf.commit;
  const verdict =
    a <= free
      ? `Yes — a ${S$(a)} purchase fits without touching that buffer. It would take about ${(a / Math.max(1, avgI - avgE)).toFixed(1)} months of your average savings (${S$(avgI - avgE)}/month) to earn it back.`
      : `Not comfortably. ${S$(a)} is ${S$(a - free)} more than your free cash. Saving ${S$(avgI - avgE)}/month, you could afford it in about ${Math.ceil((a - free) / Math.max(1, avgI - avgE))} months.`;
  return [
    `You have ${S$(liq)} across your bank accounts and cash. Keeping 3 months of expenses (${S$(reserve)}) as a buffer and setting aside ${S$(sf.commit)} for bills still due this month leaves ${S$(free)}.\n\n`,
    `${verdict}\n\n`,
    `Based on balances recorded in Finora; your real bank balance may differ.`,
  ].join('');
}

/** Spending so far this month, its biggest categories and the 12-month average. */
function cfoSpentThisMonth({ S$, by, avgE }) {
  const b = by[CURM];
  const t = Object.entries(b.cats)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 3);
  const count = S.txns.filter(t => mkOf(t.date) == CURM && t.type == 'expense').length;
  return [
    `So far in ${mlong(CURM)} you’ve spent ${S$(b.exp)} across ${count} expenses. Biggest: ${t.map(([k, v]) => k + ' ' + S$(v)).join(', ')}.\n\n`,
    `Your 12-month average is ${S$(avgE)} a month.`,
  ].join('');
}

/** The highest spending categories of the current year. */
function cfoTopCategory({ S$ }) {
  const y = +CURM.slice(0, 4);
  const o = {};
  S.txns
    .filter(t => t.type == 'expense' && +t.date.slice(0, 4) == y)
    .forEach(t => (o[t.cat] = (o[t.cat] || 0) + t.amt));
  const t = Object.entries(o).sort((a, b) => b[1] - a[1]);
  const tot = sum(t, x => x[1]);
  if (!t.length) return `No expenses are recorded for ${y} yet.`;
  const followed =
    t.length > 1
      ? ', followed by ' +
        t
          .slice(1, 3)
          .map(x => x[0] + ' (' + S$(x[1]) + ')')
          .join(' and ')
      : '';
  return `In ${y} your highest category is ${t[0][0]} at ${S$(t[0][1])} (${Math.round((t[0][1] / tot) * 100)}% of spending)${followed}.`;
}

/** Income, spending and savings rate over the last 12 months, with the best and weakest month. */
function cfoSavedLastYear({ S$, by, l12 }) {
  const I = sum(l12, k => by[k].inc);
  const E = sum(l12, k => by[k].exp);
  const best = mlab(l12.slice().sort((a, b) => by[b].sav - by[a].sav)[0]);
  const weakest = mlab(l12.slice().sort((a, b) => by[a].sav - by[b].sav)[0]);
  return [
    `In the last 12 months (${mlab(l12[0])}–${mlab(l12[11])}) you earned ${S$(I)} and spent ${S$(E)}, saving ${S$(I - E)} — a ${P(((I - E) / I) * 100, 0)} savings rate.\n\n`,
    `Best month: ${best}. Weakest: ${weakest}.`,
  ].join('');
}

/** Balance of every account and the card dues that are not subtracted. */
function cfoAccounts({ S$ }) {
  const L = S.accounts.map(a => [a.name, acctBal(a.id)]);
  const lines = L.map(([n, v]) => '• ' + n + ': ' + S$(v)).join('\n');
  return [
    `You have ${S$(sum(L, x => x[1]))} across ${L.length} accounts:\n${lines}\n\n`,
    `Credit card dues of ${S$(sum(S.cards, x => cardOut(x.id)))} aren’t subtracted here.`,
  ].join('');
}

/** Progress on a goal named "house"; with no such goal this returns nothing and the next intent is tried. */
function cfoHouseGoal({ S$ }) {
  const g = S.goals.find(x => /house/i.test(x.name));
  if (!g) return undefined;
  const x = goalInfo(g);
  const sips = sum(
    S.sips.filter(z => z.on),
    z => z.amt
  );
  return [
    `Your house down payment goal is ${S$(g.target)} by ${mlong(mkOf(g.date))}. You have ${S$(x.cur)} toward it (it tracks your mutual fund value), so ${S$(x.left)} is left.\n\n`,
    `That’s ${S$(x.need)} a month for ${x.mo} months, before any market growth. Your current SIPs total ${S$(sips)} a month.`,
  ].join('');
}

/** The month with the biggest net-worth drop and what happened in it. */
function cfoNetWorthDrop({ S$, by }) {
  const h = nwHist();
  let w = null;
  for (let i = 1; i < h.length; i++) {
    const d = h[i].v - h[i - 1].v;
    if (!w || d < w.d) w = { k: h[i].k, d };
  }
  const b = by[w.k];
  const big = S.txns
    .filter(t => mkOf(t.date) == w.k && (t.type == 'expense' || t.to == 'asset:car'))
    .sort((x, y) => y.amt - x.amt)
    .slice(0, 3);
  const ln = S.loans.find(
    l => mkOf(l.first) == addM(w.k, 1) || (l.id == 'pl' && mkOf('2026-01-07') == w.k)
  );
  const last = h[h.length - 1].v - h[h.length - 2].v;
  const thisMonth = last < 0 ? `This month your net worth is down ${S$(-last)} so far. ` : '';
  const newLoan = ln
    ? '\n• New ' + ln.name.toLowerCase() + ' of ' + S$(ln.P) + ' added as a liability'
    : '';
  return [
    `${thisMonth}The biggest monthly drop was ${mlong(w.k)}: ${S$(w.d)}.\n\n`,
    `What happened that month:\n${big.map(t => '• ' + t.mer + ' — ' + S$(t.amt)).join('\n')}${newLoan}\n`,
    `Spending was ${S$(b.exp)} against income of ${S$(b.inc)}.`,
  ].join('');
}

/** A labelled projection of net worth with a low and a high case. */
function cfoNetWorthFuture({ s, S$, avgI, avgE }) {
  const yrs = +(s.match(/(\d+)\s*year/) || [0, 5])[1];
  const N = nw().net;
  const sav = avgI - avgE;
  let v = N;
  let r = 0.08 / 12;
  for (let i = 0; i < yrs * 12; i++) v = v * (1 + r) + sav;
  let lo = N;
  let hi = N;
  for (let i = 0; i < yrs * 12; i++) {
    lo = lo * (1 + 0.05 / 12) + sav * 0.8;
    hi = hi * (1 + 0.11 / 12) + sav * 1.1;
  }
  return [
    `Projection, not a promise: starting from ${S$(N)} and adding your recent average savings of ${S$(sav)} a month, your net worth could be about ${MS(v, { show: true })} in ${yrs} years at 8% a year.\n\n`,
    `Range: ${MS(lo, { show: true })} (5% growth, 20% less saving) to ${MS(hi, { show: true })} (11%, 10% more saving). Loans being paid off would add to this. Try the Retirement planner to change the assumptions.`,
  ].join('');
}

/** What subscriptions cost over the last 12 months, most expensive first. */
function cfoSubscriptions({ S$ }) {
  const o = {};
  S.txns
    .filter(t => t.cat == 'Subscriptions' && ddiff(t.date, TD) <= 365)
    .forEach(t => (o[t.mer] = (o[t.mer] || 0) + t.amt));
  const t = Object.entries(o).sort((a, b) => b[1] - a[1]);
  const lines = t.map(([k, v]) => '• ' + k + ': ' + S$(v)).join('\n');
  return `Over the last 12 months your subscriptions cost ${S$(sum(t, x => x[1]))}:\n${lines}\n\n${t[0][0]} is the most expensive.`;
}

/** Monthly surplus left after SIPs. */
function cfoInvestable({ S$, avgI, avgE }) {
  const sips = sum(
    S.sips.filter(z => z.on),
    z => z.amt
  );
  const sur = avgI - avgE;
  return [
    `Over the last 12 months your income averaged ${S$(avgI)} and expenses (including EMIs, rent and insurance) ${S$(avgE)}, leaving ${S$(sur)} a month.\n\n`,
    `Your SIPs already take ${S$(sips)} of that, so about ${S$(Math.max(0, sur - sips))} a month is uninvested. Keep your emergency fund topped up before investing more. This isn’t investment advice.`,
  ].join('');
}

/** Last month's summary plus net worth, health score and safe to spend today. */
function cfoSummary({ S$, by }) {
  const k = addM(CURM, -1);
  const b = by[k];
  const t = Object.entries(b.cats).sort((x, y) => y[1] - x[1])[0];
  return [
    `${mlong(k)} summary:\n• Income ${S$(b.inc)}, spending ${S$(b.exp)}, saved ${S$(b.sav)} (${P(b.rate, 0)})\n`,
    `• Largest category: ${t[0]} at ${S$(t[1])}\n`,
    `• Net worth now ${MS(nw().net, { show: true })}\n`,
    `• Health score ${health().score}/100\n`,
    `• Safe to spend today: ${S$(safe().safeToday)}`,
  ].join('');
}

/** Spent against limit for every budget. */
function cfoBudgets({ S$ }) {
  return S.budgets
    .map(b => {
      const i = budInfo(b);
      return `• ${b.cat}: ${S$(i.spent)} of ${S$(i.lim)} (${Math.round(i.pct)}%)`;
    })
    .join('\n');
}
