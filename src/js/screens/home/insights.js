/**
 * Home insights
 *
 * Short, factual insights shown on Home.
 */

function insights() {
  const c = agg();
  const k = CURM;
  const pk = addM(k, -1);
  const dn = TODAY.getDate();
  const l12 = c.keys.filter(x => x < k).slice(-12);
  const avgE = l12.length ? sum(l12, x => c.by[x].exp) / l12.length : 0;
  const out = [
    ...insightExpensePace(k, pk, dn),
    ...insightFoodPace(c, l12, k, dn),
    ...insightNetWorthMove(),
    ...insightEmergencyFund(avgE),
    ...insightRoomToInvest(avgE),
    ...insightLastMonthRate(c, pk),
    ...insightLoanPayoff(),
    ...insightGoalBehind(),
    ...insightDiscretionary(c, k),
    ...insightBudgets(k),
  ];
  // The unusual-spend check stops adding once the list holds 14 insights, so it needs the count so far.
  out.push(...insightUnusualSpends(out.length));
  out.push(...insightSubscriptions(pk));
  return out;
}

/** This month's spending so far against the same point last month. */
function insightExpensePace(k, pk, dn) {
  const mtd = sum(
    periodTx(k + '-01', TD, t => t.type == 'expense'),
    t => t.amt
  );
  const pmtd = sum(
    periodTx(pk + '-01', dayK(pk, dn), t => t.type == 'expense'),
    t => t.amt
  );
  if (!pmtd) return [];
  const ch = ((mtd - pmtd) / pmtd) * 100;
  return [
    {
      ic: ch > 0 ? 'trending-up' : 'trending-down',
      col: ch > 0 ? 'var(--neg)' : 'var(--pos)',
      t: `Your expenses are ${Math.abs(ch).toFixed(0)}% ${ch > 0 ? 'higher' : 'lower'} than at this point last month (${MS(mtd)} vs ${MS(pmtd)}).`,
    },
  ];
}

/** Food spending this month against its 12-month average for this point in the month. */
function insightFoodPace(c, l12, k, dn) {
  const food = sum(
    periodTx(k + '-01', TD, t => t.type == 'expense' && mainOf(t.cat) == 'Food & Dining'),
    t => t.amt
  );
  const foodAvg = l12.length ? sum(l12, x => c.by[x].cats.Food || 0) / l12.length : 0;
  if (!(foodAvg && food > ((foodAvg * dn) / dimk(k)) * 1.1)) return [];
  return [
    {
      ic: 'utensils',
      col: '#E0673A',
      t: `You’ve spent ${MS(food)} on food so far — ahead of your monthly average of ${MS(foodAvg)} for this point in the month.`,
      go: 'an',
    },
  ];
}

/** How net worth moved since last month end. */
function insightNetWorthMove() {
  const N = nw();
  const h = nwHist();
  if (h.length <= 1) return [];
  const d = N.net - h[h.length - 2].v;
  return [
    {
      ic: d >= 0 ? 'arrow-up-right' : 'arrow-down-right',
      col: d >= 0 ? 'var(--pos)' : 'var(--neg)',
      t: `Your net worth ${d >= 0 ? 'increased' : 'decreased'} by ${MS(Math.abs(d))} this month.`,
      go: 'networth',
    },
  ];
}

/** Months of average expenses that bank balances and FDs would cover. */
function insightEmergencyFund(avgE) {
  const liq = sum(S.accounts, a => acctBal(a.id)) + fdAll().val;
  if (!avgE) return [];
  return [
    {
      ic: 'umbrella',
      col: '#3A7BD5',
      t: `Your emergency fund (bank balances and FDs) covers ${(liq / avgE).toFixed(1)} months of expenses${liq / avgE < 6 ? ' — aim for 6' : ''}.`,
    },
  ];
}

/** How much more could be invested this month after expenses, SIPs and a 20% cushion. */
function insightRoomToInvest(avgE) {
  const ls = lastSal();
  const sips = sum(
    S.sips.filter(x => x.on),
    x => x.amt
  );
  const inv = Math.max(0, Math.floor(((ls - avgE - sips) * 0.8) / 500) * 500);
  if (!(ls && avgE)) return [];
  return [
    {
      ic: 'piggy-bank',
      col: 'var(--pos)',
      t:
        inv > 0
          ? `You can safely invest about ${M(inv)} more this month after expenses, your SIPs and a 20% cushion.`
          : `After expenses and SIPs there’s little room to invest more this month.`,
    },
  ];
}

/** Last month's savings rate against the owner's target. */
function insightLastMonthRate(c, pk) {
  const L = c.by[pk];
  if (!(L && L.inc)) return [];
  const tgt = S.set.saveRate || 0;
  return [
    {
      ic: 'percent',
      col: L.rate < tgt ? 'var(--warn)' : 'var(--pos)',
      t:
        L.rate < tgt
          ? `Last month’s savings rate was ${P(L.rate, 0)}, below your ${tgt}% target.`
          : `You saved ${MS(L.sav)} in ${mlong(pk)} — a ${P(L.rate, 0)} savings rate, above your ${tgt}% target.`,
    },
  ];
}

/** Months to clear a loan balance, and the interest paid, if `extra` rupees are added to every EMI. */
function payoffWithExtra(loan, balance, extra) {
  const r = loan.rate / 1200;
  let b = balance;
  let n = 0;
  let it = 0;
  while (b > 0.5 && n < 600) {
    const x = b * r;
    it += x;
    b -= Math.min(b, loan.emi + extra - x);
    n++;
  }
  return { months: n, interest: it };
}

/** What paying ₹10,000 extra a month would save on the first costly loan (rate 9% or more). */
function insightLoanPayoff() {
  const car = S.loans.find(l => loanInfo(l).out > 0 && l.rate >= 9);
  if (!car) return [];
  const li = loanInfo(car);
  const faster = payoffWithExtra(car, li.out, 10000);
  const save = sum(li.proj, x => x.int) - faster.interest;
  if (!(li.left - faster.months > 0)) return [];
  return [
    {
      ic: 'hand-coins',
      col: '#8C6A3B',
      t: `Paying ₹10,000 extra a month could close your ${car.name.toLowerCase()} ${li.left - faster.months} months earlier and save about ${MS(save)} in interest.`,
      go: 'loan',
      p: { id: car.id },
    },
  ];
}

/** The first goal that is more than 10% behind its pace, with the monthly amount that would catch up. */
function insightGoalBehind() {
  return S.goals
    .map(goalInfo)
    .filter(g => g.onTrack < 0.9 && g.left > 0)
    .slice(0, 1)
    .map(g => ({
      ic: 'target',
      col: '#A25BD0',
      t: `${g.name} is behind: ${MS(g.left)} to go — about ${MS(g.need)} a month would reach it by ${mlab(mkOf(g.date))}.`,
      go: 'goals',
    }));
}

/** What cutting discretionary spending by 20% would save, from the last three months' average. */
function insightDiscretionary(c, k) {
  const disc = ['Food', 'Shopping', 'Entertainment'];
  const l3 = c.keys.filter(x => x < k).slice(-3);
  const avgD = l3.length ? sum(l3, x => sum(disc, d => c.by[x].cats[d] || 0)) / l3.length : 0;
  if (!avgD) return [];
  return [
    {
      ic: 'lightbulb',
      col: 'var(--warn)',
      t: `Cutting food delivery, shopping and entertainment by 20% would save about ${MS(avgD * 0.2)} a month (${MS(avgD * 0.2 * 12)} a year).`,
    },
  ];
}

/** Per budget: a warning when it is nearly used up, and a note when it was exceeded or barely used for 3 months. */
function insightBudgets(k) {
  return S.budgets.flatMap(b => [...insightBudgetUsage(b), ...insightBudgetTrend(b, k)]);
}

/** A warning when a budget (other than Housing) has reached the 90% level. */
function insightBudgetUsage(b) {
  const bi = budInfo(b);
  if (!(bi.lvl >= 2 && b.cat != 'Housing')) return [];
  return [
    {
      ic: 'gauge',
      col: bi.lvl >= 3 ? 'var(--neg)' : 'var(--warn)',
      t: `${b.cat} budget is ${Math.round(bi.pct)}% used with ${period().left} days left.`,
      go: 'budgets',
    },
  ];
}

/** A note when spending in a budget's category was over (or well under) its limit for each of the last 3 months. */
function insightBudgetTrend(b, k) {
  const prev = [1, 2, 3].map(n =>
    sum(
      S.txns.filter(
        t => t.type == 'expense' && mainOf(t.cat) == b.cat && mkOf(t.date) == addM(k, -n)
      ),
      t => t.amt
    )
  );
  if (prev.every(v => v > b.limit * 1.05))
    return [
      {
        ic: 'sliders-horizontal',
        col: 'var(--warn)',
        t: `${b.cat} has gone over budget 3 months running (avg ${MS(sum(prev) / 3)}). Consider a realistic limit or a plan to cut back.`,
        go: 'budgets',
      },
    ];
  if (prev.every(v => v < b.limit * 0.6) && b.limit > 2000)
    return [
      {
        ic: 'sliders-horizontal',
        col: 'var(--pos)',
        t: `You’ve used under 60% of the ${b.cat} budget for 3 months. You could lower it and move ${MS(b.limit - Math.max(...prev))} to savings.`,
        go: 'budgets',
      },
    ];
  return [];
}

/** Expenses in the last 30 days that are far above the typical amount for their category. */
function insightUnusualSpends(already) {
  const found = [];
  const recent = periodTx(addD(TD, -30), TD, t => t.type == 'expense');
  recent.forEach(t => {
    const hist = S.txns
      .filter(
        x =>
          mainOfTx(x) == mainOfTx(t) &&
          x.type == 'expense' &&
          x.date < addD(TD, -30) &&
          x.date > addD(TD, -400)
      )
      .map(x => x.amt)
      .sort((a, b) => a - b);
    const med = hist[Math.floor(hist.length / 2)];
    if (hist.length > 8 && t.amt > med * 3.5 && t.amt > 2000 && already + found.length < 14)
      found.push({
        ic: 'triangle-alert',
        col: 'var(--warn)',
        t: `Unusual: ${t.mer} for ${M(t.amt)} on ${dshort(t.date)} is ${Math.round(t.amt / med)}× your typical ${mainOfTx(t)} spend.`,
        go: 'txn',
        p: { id: t.id },
      });
  });
  return found;
}

/** What subscriptions cost last month. */
function insightSubscriptions(pk) {
  const subs = sum(
    S.txns.filter(t => t.cat == 'Subscriptions' && mkOf(t.date) == pk),
    t => t.amt
  );
  if (!subs) return [];
  return [
    {
      ic: 'repeat',
      col: '#7A62C9',
      t: `Subscriptions cost you ${M(subs)} last month, ${MS(subs * 12)} a year.`,
      go: 'recurring',
    },
  ];
}

function insightList(n) {
  const L = insights();
  return L.length
    ? L.slice(0, n).map(insightRow).join('')
    : empty('sparkles', 'Insights appear once you have a month of data');
}

/** One insight as a list row: a tinted icon and the sentence, linking to where it applies. */
function insightRow(x) {
  return li({
    icon: [
      `<span class="ib" style="background:color-mix(in srgb,${x.col} 16%,transparent);color:${x.col}">`,
      ic(x.ic),
      `</span>`,
    ].join(''),
    t1: [
      `<span style="white-space:normal;font-weight:400;font-size:14px;line-height:1.4">${esc(x.t)}</span>`,
    ].join(''),
    go: x.go,
    p: x.p,
  });
}
