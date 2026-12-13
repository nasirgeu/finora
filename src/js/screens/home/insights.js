/**
 * Home insights
 *
 * Short, factual insights shown on Home.
 *
 * insights() builds a small context (months, averages) and asks each generator below for its
 * insights, in order. To add an insight, write `(ctx, soFar) => insight[]` and list it in
 * INSIGHT_GENERATORS. An insight is { ic, col, t, go?, p? }: icon, colour, text, and an
 * optional screen to open.
 */

const UNUSUAL_SPEND_MAX_INSIGHTS = 14;
const UNUSUAL_SPEND_WINDOW_DAYS = 30;
const UNUSUAL_SPEND_HISTORY_DAYS = 400;
const DISCRETIONARY_CATS = ['Food', 'Shopping', 'Entertainment'];

function insights() {
  const ctx = insightContext();
  const out = [];
  for (const generate of INSIGHT_GENERATORS) out.push(...generate(ctx, out));
  return out;
}

function insightContext() {
  const c = agg();
  const k = CURM;
  const l12 = c.keys.filter(x => x < k).slice(-12);
  return {
    c,
    by: c.by,
    k,
    pk: addM(k, -1),
    dn: TODAY.getDate(),
    l12,
    avgE: l12.length ? sum(l12, x => c.by[x].exp) / l12.length : 0,
  };
}

const expensesOf = (from, to, keep = () => true) =>
  sum(
    periodTx(from, to, t => t.type == 'expense' && keep(t)),
    t => t.amt
  );

function expensesVsLastMonth({ k, pk, dn }) {
  const mtd = expensesOf(k + '-01', TD);
  const pmtd = expensesOf(pk + '-01', dayK(pk, dn));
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

function foodAheadOfAverage({ k, dn, by, l12 }) {
  const food = expensesOf(k + '-01', TD, t => mainOf(t.cat) == 'Food & Dining');
  const foodAvg = l12.length ? sum(l12, x => by[x].cats.Food || 0) / l12.length : 0;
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

function netWorthChange() {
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

function emergencyFund({ avgE }) {
  if (!avgE) return [];
  const liq = sum(S.accounts, a => acctBal(a.id)) + fdAll().val;
  return [
    {
      ic: 'umbrella',
      col: '#3A7BD5',
      t: `Your emergency fund (bank balances and FDs) covers ${(liq / avgE).toFixed(1)} months of expenses${liq / avgE < 6 ? ' — aim for 6' : ''}.`,
    },
  ];
}

function safeAmountToInvest({ avgE }) {
  const ls = lastSal();
  const sips = sum(
    S.sips.filter(x => x.on),
    x => x.amt
  );
  const inv = Math.max(0, Math.floor(((ls - avgE - sips) * 0.8) / 500) * 500);
  if (!ls || !avgE) return [];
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

function lastMonthSavingsRate({ by, pk }) {
  const L = by[pk];
  if (!L || !L.inc) return [];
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

// How many months an extra ₹10,000 a month would take off the first expensive loan (rate >= 9%).
function loanPrepaymentSaving() {
  const car = S.loans.find(l => loanInfo(l).out > 0 && l.rate >= 9);
  if (!car) return [];
  const li = loanInfo(car);
  const r = car.rate / 1200;
  let b = li.out;
  let n = 0;
  let it = 0;
  while (b > 0.5 && n < 600) {
    const x = b * r;
    it += x;
    b -= Math.min(b, car.emi + 10000 - x);
    n++;
  }
  const save = sum(li.proj, x => x.int) - it;
  if (!(li.left - n > 0)) return [];
  return [
    {
      ic: 'hand-coins',
      col: '#8C6A3B',
      t: `Paying ₹10,000 extra a month could close your ${car.name.toLowerCase()} ${li.left - n} months earlier and save about ${MS(save)} in interest.`,
      go: 'loan',
      p: { id: car.id },
    },
  ];
}

function goalBehindSchedule() {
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

function discretionaryCut({ c, k, by }) {
  const last3 = c.keys.filter(x => x < k).slice(-3);
  const avg = last3.length
    ? sum(last3, x => sum(DISCRETIONARY_CATS, d => by[x].cats[d] || 0)) / last3.length
    : 0;
  if (!avg) return [];
  return [
    {
      ic: 'lightbulb',
      col: 'var(--warn)',
      t: `Cutting food delivery, shopping and entertainment by 20% would save about ${MS(avg * 0.2)} a month (${MS(avg * 0.2 * 12)} a year).`,
    },
  ];
}

// Budgets nearly used up, and budgets that are always over (or well under) for three months.
function budgetInsights({ k }) {
  const out = [];
  S.budgets.forEach(b => {
    const bi = budInfo(b);
    if (bi.lvl >= 2 && b.cat != 'Housing')
      out.push({
        ic: 'gauge',
        col: bi.lvl >= 3 ? 'var(--neg)' : 'var(--warn)',
        t: `${b.cat} budget is ${Math.round(bi.pct)}% used with ${period().left} days left.`,
        go: 'budgets',
      });
    const prev = [1, 2, 3].map(n =>
      sum(
        S.txns.filter(
          t => t.type == 'expense' && mainOf(t.cat) == b.cat && mkOf(t.date) == addM(k, -n)
        ),
        t => t.amt
      )
    );
    if (prev.every(v => v > b.limit * 1.05))
      out.push({
        ic: 'sliders-horizontal',
        col: 'var(--warn)',
        t: `${b.cat} has gone over budget 3 months running (avg ${MS(sum(prev) / 3)}). Consider a realistic limit or a plan to cut back.`,
        go: 'budgets',
      });
    else if (prev.every(v => v < b.limit * 0.6) && b.limit > 2000)
      out.push({
        ic: 'sliders-horizontal',
        col: 'var(--pos)',
        t: `You’ve used under 60% of the ${b.cat} budget for 3 months. You could lower it and move ${MS(b.limit - Math.max(...prev))} to savings.`,
        go: 'budgets',
      });
  });
  return out;
}

// Recent expenses much larger than the usual amount in the same category.
function unusualSpends(ctx, soFar) {
  const out = [];
  const windowStart = addD(TD, -UNUSUAL_SPEND_WINDOW_DAYS);
  periodTx(windowStart, TD, t => t.type == 'expense').forEach(t => {
    const hist = S.txns
      .filter(
        x =>
          mainOfTx(x) == mainOfTx(t) &&
          x.type == 'expense' &&
          x.date < windowStart &&
          x.date > addD(TD, -UNUSUAL_SPEND_HISTORY_DAYS)
      )
      .map(x => x.amt)
      .sort((a, b) => a - b);
    const med = hist[Math.floor(hist.length / 2)];
    const room = soFar.length + out.length < UNUSUAL_SPEND_MAX_INSIGHTS;
    if (hist.length > 8 && t.amt > med * 3.5 && t.amt > 2000 && room)
      out.push({
        ic: 'triangle-alert',
        col: 'var(--warn)',
        t: `Unusual: ${t.mer} for ${M(t.amt)} on ${dshort(t.date)} is ${Math.round(t.amt / med)}× your typical ${mainOfTx(t)} spend.`,
        go: 'txn',
        p: { id: t.id },
      });
  });
  return out;
}

function subscriptionCost({ pk }) {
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

// The order here is the order insights appear on Home.
const INSIGHT_GENERATORS = [
  expensesVsLastMonth,
  foodAheadOfAverage,
  netWorthChange,
  emergencyFund,
  safeAmountToInvest,
  lastMonthSavingsRate,
  loanPrepaymentSaving,
  goalBehindSchedule,
  discretionaryCut,
  budgetInsights,
  unusualSpends,
  subscriptionCost,
];

function insightList(n) {
  const L = insights();
  return L.length
    ? L.slice(0, n)
        .map(x =>
          li({
            icon: `<span class="ib" style="background:color-mix(in srgb,${x.col} 16%,transparent);color:${x.col}">${ic(x.ic)}</span>`,
            t1: `<span style="white-space:normal;font-weight:400;font-size:14px;line-height:1.4">${esc(x.t)}</span>`,
            go: x.go,
            p: x.p,
          })
        )
        .join('')
    : empty('sparkles', 'Insights appear once you have a month of data');
}
