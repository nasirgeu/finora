/**
 * Finora AI answers
 *
 * Rule-based answers worked out on the phone. No external AI call, ever.
 */

/**
 * Context handed to every intent: the lower-cased question plus the shared figures.
 * Everything is read from the engine; projections are labelled as such in the answer.
 */
function cfoContext(question) {
  const s = question.toLowerCase();
  const c = agg();
  const by = c.by;
  const l12 = c.keys.filter(k => k < CURM).slice(-12);
  const avgI = sum(l12, k => by[k].inc) / 12;
  const avgE = sum(l12, k => by[k].exp) / 12;
  const S$ = x => M(x, { show: true });
  const noData = !S.txns.length;
  return { s, c, by, l12, avgI, avgE, S$, noData };
}

/**
 * The questions Finora AI understands, tried in this order (first match wins).
 *   matches(s)    - does the lower-cased question belong to this intent?
 *   answer(ctx)   - the reply text; return undefined to let the next intent try.
 * To teach it something new, add an entry here (put specific ones above general ones).
 * Rules: read numbers from the engine, label projections, and handle empty data.
 */
const CFO_INTENTS = [
  {
    id: 'net-worth',
    matches: s =>
      /net ?worth/.test(s) && !/(decreas|drop|fall|down|lower|year|future|will)/.test(s),
    answer: ({ S$ }) => {
      const n = nw();
      return `Your net worth is ${S$(n.net)}: assets ${S$(n.A)} minus liabilities ${S$(n.L)}.\n\nBiggest groups: ${
        Object.entries(n.parts.reduce((o, p) => ((o[p.grp] = (o[p.grp] || 0) + p.val), o), {}))
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k, v]) => k + ' ' + S$(v))
          .join(', ') || 'none yet'
      }.\n\nThis is an actual value from the balances and valuations recorded in Finora (market values are manual or simulated).`;
    },
  },
  {
    id: 'upcoming-bills',
    matches: s => /upcoming|commitment|coming up|due (soon|this|next)|bills/.test(s),
    answer: ({ S$ }) => {
      const ev = upcoming(TD, addD(TD, 30)).filter(
        e => !e.paid && !e.inflow && e.d >= TD && e.amt > 0
      );
      if (!ev.length)
        return 'Nothing with an amount is due in the next 30 days based on your recurring payments, EMIs, SIPs, cards and reminders.';
      return `In the next 30 days you have ${ev.length} commitments totalling ${S$(sum(ev, e => e.amt))}:\n${ev
        .slice(0, 8)
        .map(e => '• ' + dlab(e.d) + ' · ' + e.name + ' ' + S$(e.amt))
        .join(
          '\n'
        )}${ev.length > 8 ? '\n…and ' + (ev.length - 8) + ' more' : ''}\n\nThese come from the schedules you set up (recurring payments, EMIs, SIPs, card due dates, reminders).`;
    },
  },
  {
    id: 'safe-to-spend',
    matches: s =>
      /safe(ly)? to spend|safely spend|can i spend|how much can i spend/.test(s) ||
      (/safe/.test(s) && /spend/.test(s)),
    answer: ({ S$ }) => {
      const f = safe();
      return `Safe to spend this period: ${S$(f.remaining)} (about ${S$(f.daily)} a day).\n\nThat is income ${S$(f.inc)} minus ${S$(f.spent)} already spent, ${S$(f.commit)} of bills and EMIs still due, ${S$(f.sips)} of SIPs and your ${S.set.saveRate || 0}% savings target (${S$(f.saveT)}).`;
    },
  },
  {
    id: 'average-expense',
    matches: s => /average/.test(s) && /(expense|spend)/.test(s),
    answer: ({ s, by, l12, S$ }) => {
      const ks = l12.filter(k => by[k].exp > 0);
      if (!ks.length)
        return 'There are no completed months of expenses recorded yet, so I can’t calculate an average.';
      return `Your average monthly expense over the last ${ks.length} completed month${ks.length > 1 ? 's' : ''} is ${S$(sum(ks, k => by[k].exp) / ks.length)}. Average monthly income over the same months is ${S$(sum(ks, k => by[k].inc) / ks.length)}.`;
    },
  },
  {
    id: 'investments',
    matches: s =>
      /(how much|total).*(invest|invested)|my investments|portfolio/.test(s) &&
      !/afford|after|can i|monthly/.test(s),
    answer: ({ S$ }) => {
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
      if (!rows.length && !ppfBal() && !epfBal())
        return 'You haven’t recorded any investments yet.';
      const ti = sum(rows, r => r[1]);
      const tv = sum(rows, r => r[2]);
      return `You’ve invested ${S$(ti)} that is now valued at ${S$(tv)} (${tv >= ti ? '+' : '−'}${S$(Math.abs(tv - ti))}, ${ti ? (((tv - ti) / ti) * 100).toFixed(1) : 0}%).\n${rows.map(r => '• ' + r[0] + ': invested ' + S$(r[1]) + ' → ' + S$(r[2])).join('\n')}\nPPF ${S$(ppfBal())} and EPF ${S$(epfBal())} are tracked separately because they have no purchase cost.\n\nValues use manual or simulated prices, not live market data.`;
    },
  },
  {
    id: 'loans-outstanding',
    matches: s => /loan|emi/.test(s) && /(outstanding|owe|balance|remaining|left|pending)/.test(s),
    answer: ({ s, S$ }) => {
      if (!S.loans.length) return 'You haven’t added any loans.';
      const L = S.loans.map(l => ({ l, i: loanInfo(l) }));
      return `Outstanding loan principal: ${S$(sum(L, x => x.i.out))}.\n${L.map(x => '• ' + x.l.name + ': ' + S$(x.i.out) + ' left, EMI ' + S$(x.l.emi || emiOf(x.l.P, x.l.rate, x.l.n)) + (x.i.end ? ', ends ' + dlab(x.i.end) : '')).join('\n')}\n\nBased on the EMIs you’ve recorded in Finora; your lender’s statement is the final word.`;
    },
  },
  {
    id: 'goals-progress',
    matches: s => /goal/.test(s) && /(track|reach|on|progress|hit)/.test(s),
    answer: ({ by, S$ }) => {
      if (!S.goals.length) return 'You haven’t created any goals yet.';
      return (
        S.goals
          .map(goalInfo)
          .map(
            g =>
              `• ${g.name}: ${S$(g.cur)} of ${S$(g.target)} (${Math.round(g.pct)}%). ${g.left <= 0 ? 'Reached.' : g.onTrack >= 1 ? 'On track' : 'Behind schedule'} — you need about ${S$(g.need)} a month to finish by ${mlong(mkOf(g.date))}${g.est ? '; at your current pace it would take until ' + mlong(g.est) : '; no contributions yet, so no pace to project'}.`
          )
          .join('\n') +
        '\n\nProgress counts only contributions recorded in Finora; the pace is a projection.'
      );
    },
  },
  {
    id: 'categories-up-vs-last-month',
    matches: s => /(increas|higher|more|rose|up)/.test(s) && /(compar|last month|previous)/.test(s),
    answer: ({ S$, noData }) => {
      const day = +TD.slice(8);
      const pm = addM(CURM, -1);
      const tally = m => {
        const o = {};
        S.txns
          .filter(t => t.type == 'expense' && mkOf(t.date) == m && +t.date.slice(8) <= day)
          .forEach(t => (o[t.cat] = (o[t.cat] || 0) + t.amt));
        return o;
      };
      const a = tally(CURM);
      const b = tally(pm);
      const d = [...new Set([...Object.keys(a), ...Object.keys(b)])]
        .map(k => [k, (a[k] || 0) - (b[k] || 0)])
        .filter(x => x[1] > 0)
        .sort((x, y) => y[1] - x[1])
        .slice(0, 5);
      if (noData) return 'No transactions yet to compare.';
      return d.length
        ? `Comparing the first ${day} days of ${mlong(CURM)} with ${mlong(pm)}, these categories went up:\n${d.map(x => '• ' + x[0] + ': +' + S$(x[1]) + ' (' + S$(a[x[0]] || 0) + ' vs ' + S$(b[x[0]] || 0) + ')').join('\n')}`
        : `No category is higher than the same days of ${mlong(pm)}.`;
    },
  },
  {
    id: 'cash-flow-projection',
    matches: s => /projected|projection|cash ?flow|forecast/.test(s),
    answer: ({ by, l12, avgI, avgE, S$ }) => {
      const ks = l12.filter(k => by[k].exp > 0);
      if (ks.length < 3)
        return 'I need at least 3 completed months of transactions to project cash flow. Add or import more history first.';
      const net = avgI - avgE;
      const liq = sum(S.accounts, x => acctBal(x.id));
      return `Projection (not a recorded value): based on your last ${ks.length} months, income averages ${S$(avgI)} and expenses ${S$(avgE)}, so you save about ${S$(net)} a month.\nIf that continues, your bank and cash balance of ${S$(liq)} would be about ${S$(liq + net * 3)} in 3 months and ${S$(liq + net * 6)} in 6 months.\n\nAssumes no big one-off spending, no salary change and flat averages.`;
    },
  },
  {
    id: 'afford-purchase',
    matches: s => /afford/.test(s),
    answer: ({ s, avgI, avgE, S$ }) => {
      const a = amtIn(s) || 100000;
      const liq = sum(S.accounts, x => acctBal(x.id));
      const sf = safe();
      const reserve = avgE * 3;
      const free = liq - reserve - sf.commit;
      return `You have ${S$(liq)} across your bank accounts and cash. Keeping 3 months of expenses (${S$(reserve)}) as a buffer and setting aside ${S$(sf.commit)} for bills still due this month leaves ${S$(free)}.\n\n${a <= free ? `Yes — a ${S$(a)} purchase fits without touching that buffer. It would take about ${(a / Math.max(1, avgI - avgE)).toFixed(1)} months of your average savings (${S$(avgI - avgE)}/month) to earn it back.` : `Not comfortably. ${S$(a)} is ${S$(a - free)} more than your free cash. Saving ${S$(avgI - avgE)}/month, you could afford it in about ${Math.ceil((a - free) / Math.max(1, avgI - avgE))} months.`}\n\nBased on balances recorded in Finora; your real bank balance may differ.`;
    },
  },
  {
    id: 'spent-this-month',
    matches: s => /(spend|spent)/.test(s) && /(this month|month)/.test(s) && !/last/.test(s),
    answer: ({ by, avgE, S$ }) => {
      const b = by[CURM];
      const t = Object.entries(b.cats)
        .sort((x, y) => y[1] - x[1])
        .slice(0, 3);
      return `So far in ${mlong(CURM)} you’ve spent ${S$(b.exp)} across ${S.txns.filter(t => mkOf(t.date) == CURM && t.type == 'expense').length} expenses. Biggest: ${t.map(([k, v]) => k + ' ' + S$(v)).join(', ')}.\n\nYour 12-month average is ${S$(avgE)} a month.`;
    },
  },
  {
    id: 'top-category',
    matches: s => /highest|biggest|top/.test(s) && /categor/.test(s),
    answer: ({ by, S$ }) => {
      const y = +CURM.slice(0, 4);
      const o = {};
      S.txns
        .filter(t => t.type == 'expense' && +t.date.slice(0, 4) == y)
        .forEach(t => (o[t.cat] = (o[t.cat] || 0) + t.amt));
      const t = Object.entries(o).sort((a, b) => b[1] - a[1]);
      const tot = sum(t, x => x[1]);
      if (!t.length) return `No expenses are recorded for ${y} yet.`;
      return `In ${y} your highest category is ${t[0][0]} at ${S$(t[0][1])} (${Math.round((t[0][1] / tot) * 100)}% of spending)${
        t.length > 1
          ? ', followed by ' +
            t
              .slice(1, 3)
              .map(x => x[0] + ' (' + S$(x[1]) + ')')
              .join(' and ')
          : ''
      }.`;
    },
  },
  {
    id: 'saved-last-12-months',
    matches: s => /save|saved|saving/.test(s) && /(12|twelve|last year|year)/.test(s),
    answer: ({ by, l12, S$ }) => {
      const I = sum(l12, k => by[k].inc);
      const E = sum(l12, k => by[k].exp);
      return `In the last 12 months (${mlab(l12[0])}–${mlab(l12[11])}) you earned ${S$(I)} and spent ${S$(E)}, saving ${S$(I - E)} — a ${P(((I - E) / I) * 100, 0)} savings rate.\n\nBest month: ${mlab(l12.slice().sort((a, b) => by[b].sav - by[a].sav)[0])}. Weakest: ${mlab(l12.slice().sort((a, b) => by[a].sav - by[b].sav)[0])}.`;
    },
  },
  {
    id: 'account-balances',
    matches: s => /(all|across).*(account)|how much (money|cash)|bank balance/.test(s),
    answer: ({ S$ }) => {
      const L = S.accounts.map(a => [a.name, acctBal(a.id)]);
      return `You have ${S$(sum(L, x => x[1]))} across ${L.length} accounts:\n${L.map(([n, v]) => '• ' + n + ': ' + S$(v)).join('\n')}\n\nCredit card dues of ${S$(sum(S.cards, x => cardOut(x.id)))} aren’t subtracted here.`;
    },
  },
  {
    id: 'house-goal',
    matches: s => /house|home|down ?payment/.test(s),
    answer: ({ s, by, S$ }) => {
      const g = S.goals.find(x => /house/i.test(x.name));
      if (g) {
        const x = goalInfo(g);
        return `Your house down payment goal is ${S$(g.target)} by ${mlong(mkOf(g.date))}. You have ${S$(x.cur)} toward it (it tracks your mutual fund value), so ${S$(x.left)} is left.\n\nThat’s ${S$(x.need)} a month for ${x.mo} months, before any market growth. Your current SIPs total ${S$(
          sum(
            S.sips.filter(z => z.on),
            z => z.amt
          )
        )} a month.`;
      }
    },
  },
  {
    id: 'net-worth-drop',
    matches: s => /net ?worth/.test(s) && /(decreas|drop|fall|down|lower)/.test(s),
    answer: ({ by, S$ }) => {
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
      return `${last < 0 ? `This month your net worth is down ${S$(-last)} so far. ` : ''}The biggest monthly drop was ${mlong(w.k)}: ${S$(w.d)}.\n\nWhat happened that month:\n${big.map(t => '• ' + t.mer + ' — ' + S$(t.amt)).join('\n')}${ln ? '\n• New ' + ln.name.toLowerCase() + ' of ' + S$(ln.P) + ' added as a liability' : ''}\nSpending was ${S$(b.exp)} against income of ${S$(b.inc)}.`;
    },
  },
  {
    id: 'net-worth-future',
    matches: s => /net ?worth/.test(s) && /(year|future|will)/.test(s),
    answer: ({ s, avgI, avgE, S$ }) => {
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
      return `Projection, not a promise: starting from ${S$(N)} and adding your recent average savings of ${S$(sav)} a month, your net worth could be about ${MS(v, { show: true })} in ${yrs} years at 8% a year.\n\nRange: ${MS(lo, { show: true })} (5% growth, 20% less saving) to ${MS(hi, { show: true })} (11%, 10% more saving). Loans being paid off would add to this. Try the Retirement planner to change the assumptions.`;
    },
  },
  {
    id: 'subscriptions',
    matches: s => /subscri/.test(s),
    answer: ({ S$ }) => {
      const o = {};
      S.txns
        .filter(t => t.cat == 'Subscriptions' && ddiff(t.date, TD) <= 365)
        .forEach(t => (o[t.mer] = (o[t.mer] || 0) + t.amt));
      const t = Object.entries(o).sort((a, b) => b[1] - a[1]);
      return `Over the last 12 months your subscriptions cost ${S$(sum(t, x => x[1]))}:\n${t.map(([k, v]) => '• ' + k + ': ' + S$(v)).join('\n')}\n\n${t[0][0]} is the most expensive.`;
    },
  },
  {
    id: 'invest-after-expenses',
    matches: s => /invest/.test(s) && /(after|left|can i|how much)/.test(s),
    answer: ({ avgI, avgE, S$ }) => {
      const sips = sum(
        S.sips.filter(z => z.on),
        z => z.amt
      );
      const sur = avgI - avgE;
      return `Over the last 12 months your income averaged ${S$(avgI)} and expenses (including EMIs, rent and insurance) ${S$(avgE)}, leaving ${S$(sur)} a month.\n\nYour SIPs already take ${S$(sips)} of that, so about ${S$(Math.max(0, sur - sips))} a month is uninvested. Keep your emergency fund topped up before investing more. This isn’t investment advice.`;
    },
  },
  {
    id: 'monthly-summary',
    matches: s => /summar|how am i|overview|report/.test(s),
    answer: ({ by, S$ }) => {
      const k = addM(CURM, -1);
      const b = by[k];
      const t = Object.entries(b.cats).sort((x, y) => y[1] - x[1])[0];
      return `${mlong(k)} summary:\n• Income ${S$(b.inc)}, spending ${S$(b.exp)}, saved ${S$(b.sav)} (${P(b.rate, 0)})\n• Largest category: ${t[0]} at ${S$(t[1])}\n• Net worth now ${MS(nw().net, { show: true })}\n• Health score ${health().score}/100\n• Safe to spend today: ${S$(safe().safeToday)}`;
    },
  },
  {
    id: 'budgets',
    matches: s => /budget/.test(s),
    answer: ({ S$ }) => {
      return S.budgets
        .map(b => {
          const i = budInfo(b);
          return `• ${b.cat}: ${S$(i.spent)} of ${S$(i.lim)} (${Math.round(i.pct)}%)`;
        })
        .join('\n');
    },
  },
];

const CFO_HELP = `I can answer questions using your Finora data, for example:\n• How much did I spend this month?\n• What was my highest spending category this year?\n• Can I afford a ₹1 lakh purchase?\n• What will my net worth be in 5 years?\n• Which subscriptions cost the most?`;

function cfoLocal(q) {
  const ctx = cfoContext(q);
  for (const intent of CFO_INTENTS) {
    if (!intent.matches(ctx.s)) continue;
    const answer = intent.answer(ctx);
    if (answer !== undefined) return answer;
  }
  return CFO_HELP;
}
