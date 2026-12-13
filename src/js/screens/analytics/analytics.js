/**
 * Analytics
 *
 * Month, year, lifetime and custom-range analytics.
 */

/** The period switch at the top: [mode, label]. */
const AN_MODES = [
  ['month', 'Month'],
  ['year', 'Year'],
  ['life', 'Lifetime'],
  ['range', 'Custom'],
];

/** The quick range chips of the custom range: [label, days]. */
const AN_RANGE_CHIPS = [
  ['30 days', 30],
  ['90 days', 90],
  ['6 months', 182],
  ['1 year', 365],
];

SC.an = p => {
  if (p && p.mode && !p.used) {
    AN.mode = p.mode;
    if (p.k) AN.k = p.k;
    p.used = 1;
  }
  const c = agg();
  const body = anModeBody(c);
  return {
    title: 'Analytics',
    right: `<button class="nbtn" ${gp('reports')} aria-label="Reports">${ic('file-chart-column')}</button>`,
    body: seg('anMode', AN_MODES, AN.mode) + body,
  };
};

/** The body for the chosen mode: month, year, lifetime, or (anything else) the custom range. */
function anModeBody(c) {
  if (AN.mode == 'month') return anMonthBody();
  if (AN.mode == 'year') return anYearBody(c);
  if (AN.mode == 'life') return anLifeBody(c);
  return anRangeBody();
}

/** A summary tile that opens the matching transactions when tapped; `extra` goes under the value. */
function anOpenStat(type, label, tone, value, extra) {
  return [
    [
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen" data-t="${type}">`,
    ].join(''),
    [
      `<div class="l">${label}</div>`,
      `<div class="v${tone ? ' ' + tone : ''}">`,
      `${value}`,
      `</div>`,
      `${extra || ''}`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** A plain summary tile: label and value (the value is coloured by `tone` when given). */
function anStat(label, tone, value) {
  return [
    `<div class="stat">`,
    `<div class="l">${label}</div>`,
    `<div class="v${tone ? ' ' + tone : ''}">`,
    `${value}`,
    `</div>`,
    `</div>`,
  ].join('');
}

/** "Put aside · Debt · In bank" under a Savings tile; amounts are formatted by `fmt` (M or MS). */
function anSavingsSplit(s, fmt) {
  return [
    `<div class="tiny sub">Put aside ${fmt(s.sinv)} · Debt ${fmt(s.sdebt)} · In bank ${fmt(s.skept)}`,
    `</div>`,
  ].join('');
}

/** The two sections that close every mode: spending by category and by payment method. */
function anCategorySections(s, heading) {
  return [
    `<div class="sh">${heading}</div>`,
    donutBlock(s.cats, s.exp),
    `<div class="sh">By payment method</div>`,
    methBlock(s.meth),
  ].join('');
}

/** Month mode: month switch, totals, highest expense, cumulative trend and the category splits. */
function anMonthBody() {
  const k = AN.k;
  const tx = S.txns.filter(t => mkOf(t.date) == k);
  const s = anSummary(tx);
  const nd = k == CURM ? TODAY.getDate() : dimk(k);
  const mx = tx.filter(t => t.type == 'expense' && catFilt(t)).sort((a, b) => b.amt - a.amt)[0];
  const pk = addM(k, -1);
  const highest = mx
    ? `<div class="sh">Highest expense</div><div class="list">${txRow(mx)}</div>`
    : '';
  // The sections are joined with a newline and two spaces, exactly as the old single template did.
  return [
    anMonthNav(k) + catChips(),
    anMonthStats(s, k, pk, nd),
    highest,
    anCumulativeSection(k, pk, nd),
    anCategorySections(s, 'By category'),
  ].join('\n  ');
}

/** The card with the previous / next month buttons around the month name. */
function anMonthNav(k) {
  return [
    `<div class="card flex" style="justify-content:space-between;padding:8px 10px">`,
    [
      `<button class="nbtn" data-act="anK" data-d="-1" aria-label="Previous month">${ic('chevron-left')}</button>`,
    ].join(''),
    `<b style="font-size:16px">${mlong(k)}</b>`,
    [
      `<button class="nbtn" data-act="anK" data-d="1" aria-label="Next month" ${k >= CURM ? 'disabled style="opacity:.3"' : ''}>`,
      ic('chevron-right'),
      `</button>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** The month's summary tiles, followed by the growth tiles against last month. */
function anMonthStats(s, k, pk, nd) {
  const tiles = [
    anOpenStat('income', 'Income', 'pos', M(s.inc)),
    anOpenStat('expense', 'Spending', '', M(s.exp)),
    anOpenStat('all', 'Savings', '', M(s.sav), anSavingsSplit(s, M)),
    anStat('Savings rate', '', s.inc ? P(s.rate, 0) : '—'),
    anStat('Avg daily spending', '', M(s.exp / nd)),
    anOpenStat('all', 'Transactions', '', s.n),
    anMonthGrowthStats(s, k, pk, nd),
  ];
  return `<div class="g2">${tiles.join('')}</div>`;
}

/** Expense and income growth against last month (this month is compared over the same days). */
function anMonthGrowthStats(s, k, pk, nd) {
  const p = anSummary(S.txns.filter(t => mkOf(t.date) == pk));
  const pp = k == CURM ? anSummary(periodTx(pk + '-01', dayK(pk, nd))) : p;
  const expense = pp.exp
    ? anStat(
        'Expense growth vs ' + MN[+pk.slice(5) - 1] + (k == CURM ? ' (same days)' : ''),
        s.exp > pp.exp ? 'neg' : 'pos',
        PS(((s.exp - pp.exp) / pp.exp) * 100)
      )
    : '';
  const income = p.inc ? anStat('Income growth', '', PS(((s.inc - p.inc) / p.inc) * 100)) : '';
  return expense + income;
}

/** Running total of spending (within the category filter) for each of the first n days of a month. */
function anCumulative(kk, n) {
  let a = 0;
  const r = [];
  for (let d = 1; d <= n; d++) {
    a += sum(
      S.txns.filter(t => t.date == dayK(kk, d) && t.type == 'expense' && catFilt(t)),
      t => t.amt
    );
    r.push(a);
  }
  return r;
}

/** This month's cumulative spending against last month's, as two lines. */
function anCumulativeSection(k, pk, nd) {
  const cur = anCumulative(k, nd);
  const prev = anCumulative(pk, dimk(pk));
  const L = Math.max(cur.length, prev.length);
  const chart = cLine({
    labels: Array.from({ length: L }, (_, i) => String(i + 1)),
    series: [
      {
        name: mlab(k),
        col: 'var(--acc)',
        vals: Array.from({ length: L }, (_, i) => (i < cur.length ? cur[i] : null)),
        area: true,
      },
      { name: mlab(pk), col: 'var(--sub)', vals: prev, dash: true, w: 1.5 },
    ],
    h: 150,
    maxLabels: 7,
  });
  return `<div class="sh">Spending trend · cumulative</div><div class="card">${chart}</div>`;
}

/** The figures a year view works from: its months, this year's and last year's summaries, per-month totals. */
function anYearData(c) {
  const y = AN.y;
  const ks = c.keys.filter(k => +k.slice(0, 4) == y);
  const s = anSummary(S.txns.filter(t => +t.date.slice(0, 4) == y));
  const mon = ks.map(k => ({
    k,
    exp: sum(
      S.txns.filter(t => mkOf(t.date) == k && t.type == 'expense' && catFilt(t)),
      t => t.amt
    ),
    inc: c.by[k].inc,
  }));
  const hi = mon.slice().sort((a, b) => b.exp - a.exp)[0];
  const lo = mon.filter(m => m.k < CURM || ks.length == 1).sort((a, b) => a.exp - b.exp)[0] || hi;
  const py = y - 1;
  const ps = anSummary(S.txns.filter(t => +t.date.slice(0, 4) == py));
  return { c, y, py, ks, s, ps, mon, hi, lo };
}

/** Year mode: year chips, totals, the month-by-month charts, year on year and the category splits. */
function anYearBody(c) {
  const d = anYearData(c);
  const years = [...new Set(c.keys.map(k => +k.slice(0, 4)))];
  // The sections are joined with a newline and two spaces, exactly as the old single template did.
  return [
    anYearChips(years, d.y) + catChips(),
    anYearStats(d),
    anYearHint(d),
    anYearIncomeVsExpenses(d),
    anYearSavings(d),
    anYearOnYear(d),
    anCategorySections(d.s, 'By category'),
  ].join('\n  ');
}

/** One chip per year with data; the chosen year is highlighted. */
function anYearChips(years, y) {
  const chips = years
    .map(
      x => `<button class="chip ${x == y ? 'on' : ''}" data-act="anY" data-v="${x}">${x}</button>`
    )
    .join('');
  return `<div class="chips">${chips}</div>`;
}

/** The year's summary tiles, followed by the highest income month and the growth versus last year. */
function anYearStats(d) {
  const { s, ks, hi, lo } = d;
  const tiles = [
    anOpenStat('income', 'Income', 'pos', MS(s.inc)),
    anOpenStat('expense', 'Expenses', '', MS(s.exp)),
    anOpenStat('all', 'Savings', '', MS(s.sav), anSavingsSplit(s, MS)),
    anStat('Avg monthly spending', '', M(s.exp / (ks.length || 1))),
    anStat('Highest · ' + (hi ? MN[+hi.k.slice(5) - 1] : ''), '', hi ? M(hi.exp) : '—'),
    anStat('Lowest · ' + (lo ? MN[+lo.k.slice(5) - 1] : ''), '', lo ? M(lo.exp) : '—'),
    anYearGrowthStats(d),
  ];
  return `<div class="g2">${tiles.join('')}</div>`;
}

/** Highest income month, average monthly savings and income / expense growth versus the year before. */
function anYearGrowthStats(d) {
  const { c, s, ks, mon, py } = d;
  const hi2 = mon.slice().sort((a, b) => b.inc - a.inc)[0];
  const pk2 = ks.map(k => +k.slice(0, 4) - 1 + k.slice(4));
  const pi = sum(pk2, k => (c.by[k] ? c.by[k].inc : 0));
  const pe = sum(pk2, k => (c.by[k] ? c.by[k].exp : 0));
  return [
    anStat(
      'Highest income · ' + (hi2 ? MN[+hi2.k.slice(5) - 1] : ''),
      'pos',
      hi2 ? M(hi2.inc) : '—'
    ),
    anStat('Avg monthly savings', '', M(s.sav / (ks.length || 1))),
    anStat('Income growth vs ' + py, '', pi ? PS(((s.inc - pi) / pi) * 100) : '—'),
    anStat(
      'Expense growth vs ' + py,
      s.exp > pe ? 'neg' : 'pos',
      pe ? PS(((s.exp - pe) / pe) * 100) : '—'
    ),
  ].join('');
}

/** A hint when the year has fewer than 12 months of data (year to date, or when tracking started). */
function anYearHint(d) {
  const { y, ks } = d;
  if (ks.length >= 12) return '';
  const text =
    y == +CURM.slice(0, 4)
      ? 'Year to date — ' + ks.length + ' months.'
      : 'Tracking started in ' + mlong(ks[0]) + '.';
  return `<p class="hint" style="margin-top:8px">${text}</p>`;
}

/** Income and expenses bars for each month of the year. */
function anYearIncomeVsExpenses(d) {
  const { ks, mon } = d;
  const chart = cBars({
    labels: ks.map(k => MN[+k.slice(5) - 1].slice(0, 3)),
    series: [
      { name: 'Income', col: 'var(--pos)', vals: mon.map(m => m.inc) },
      { name: 'Expenses', col: 'var(--acc)', vals: mon.map(m => m.exp) },
    ],
    h: 150,
    maxLabels: 12,
  });
  return `<div class="sh">Income vs expenses</div><div class="card">${chart}</div>`;
}

/** Line chart of the savings of each month of the year. */
function anYearSavings(d) {
  const { c, ks } = d;
  const chart = cLine({
    labels: ks.map(k => MN[+k.slice(5) - 1]),
    series: [{ name: 'Savings', col: 'var(--pos)', vals: ks.map(k => c.by[k].sav), area: true }],
    h: 130,
    zero: true,
    maxLabels: 12,
  });
  return `<div class="sh">Monthly savings</div><div class="card">${chart}</div>`;
}

/** Year on year: spending by category this year against last year, with the overall change. */
function anYearOnYear(d) {
  const { s, ps, y, py } = d;
  const allC = [...new Set([...Object.keys(s.cats), ...Object.keys(ps.cats)])]
    .sort((a, b) => (s.cats[b] || 0) - (s.cats[a] || 0))
    .slice(0, 8);
  const chart = ps.exp
    ? cBars({
        labels: allC.map(x => (x.length > 8 ? x.slice(0, 7) + '…' : x)),
        series: [
          { name: String(py), col: 'var(--sub)', vals: allC.map(x => ps.cats[x] || 0) },
          { name: String(y), col: 'var(--acc)', vals: allC.map(x => s.cats[x] || 0) },
        ],
        h: 150,
        maxLabels: 8,
      })
    : '<div class="sub small">No data for ' + py + '.</div>';
  const change = ps.exp ? PS(((s.exp - ps.exp) / ps.exp) * 100) : '';
  return [
    [
      `<div class="sh">`,
      `<span>Year on year · ${py} vs ${y}`,
      `</span>`,
      `<span class="${s.exp > ps.exp ? 'neg' : 'pos'}">`,
      `${change}`,
      `</span>`,
      `</div>`,
    ].join(''),
    `<div class="card">${chart}</div>`,
  ].join('');
}

/** The figures a lifetime view works from: every month, the full months, totals and per-year totals. */
function anLifeData(c) {
  const ks = c.keys;
  const B = ks.map(k => c.by[k]);
  const full = B.filter(b => b.k < CURM);
  const inc = sum(B, b => b.inc);
  const exp = sum(B, b => b.exp);
  const hi = full.slice().sort((a, b) => b.exp - a.exp)[0];
  const lo = full.slice().sort((a, b) => a.exp - b.exp)[0];
  const years = [...new Set(ks.map(k => +k.slice(0, 4)))];
  const yr = years.map(y => {
    const b = B.filter(x => +x.k.slice(0, 4) == y);
    return { y, inc: sum(b, x => x.inc), exp: sum(b, x => x.exp), n: b.length };
  });
  const h = nwHist();
  const s = anSummary(S.txns);
  return { c, ks, B, full, inc, exp, hi, lo, yr, h, s };
}

/** Lifetime mode: totals, net worth and investment growth, yearly table, spending trend and category splits. */
function anLifeBody(c) {
  const d = anLifeData(c);
  // The sections are joined with a newline and two spaces, exactly as the old single template did.
  return [
    catChips() + anLifeSummaryCard(d),
    anLifeStats(d),
    anLifeYearly(d.yr),
    anLifeNetWorth(d.h),
    anLifeInvestments(d.h),
    anLifeSpendingTrend(d),
    anCategorySections(d.s, 'By category · lifetime'),
  ].join('\n  ');
}

/** One big figure of the lifetime card: label and value. */
function anLifeFigure(label, cls, value) {
  return `<div><div class="tiny sub">${label}</div><div class="${cls}">${value}</div></div>`;
}

/** The lifetime card: income, expenses, savings and the savings rate, with what the rate means. */
function anLifeSummaryCard(d) {
  const { ks, B, inc, exp, s } = d;
  const figures = [
    anLifeFigure('Lifetime income', 'mid2 num pos', MS(inc)),
    anLifeFigure('Lifetime expenses', 'mid2 num', MS(AN.cats.length ? s.exp : exp)),
    anLifeFigure('Lifetime savings', 'mid2 num', MS(sum(B, b => b.sav))),
    anLifeFigure('Savings rate', 'mid2', inc ? P(((inc - exp) / inc) * 100) : '—'),
  ].join('');
  return [
    `<div class="card"><div class="tiny sub">Since ${mlong(S.start)} · ${ks.length} months</div>`,
    `<div class="g2" style="margin-top:8px">${figures}</div>`,
    [
      `<div class="tiny sub"`,
      ` style="margin-top:8px">Savings rate = (income − expenses) ÷ income. This is cash saved, not net worth — net worth also includes market gains, EPF and loans.</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Averages, highest and lowest month, transaction count and net worth, then the growth tiles. */
function anLifeStats(d) {
  const { ks, inc, exp, hi, lo } = d;
  const tiles = [
    anStat('Avg monthly income', '', M(inc / ks.length)),
    anStat('Avg monthly expenses', '', M(exp / ks.length)),
    anStat('Highest · ' + (hi ? mlab(hi.k) : ''), '', hi ? M(hi.exp) : ''),
    anStat('Lowest · ' + (lo ? mlab(lo.k) : ''), '', lo ? M(lo.exp) : ''),
    anOpenStat('all', 'Transactions', '', S.txns.length.toLocaleString('en-IN')),
    anStat('Net worth now', '', MS(nw().net)),
    anLifeGrowthStats(d),
  ];
  return `<div class="g2">${tiles.join('')}</div>`;
}

/** Highest income month, average monthly savings and yearly income / expense growth over full years. */
function anLifeGrowthStats(d) {
  const { ks, inc, exp, full, yr } = d;
  const hi2 = full.slice().sort((a, b) => b.inc - a.inc)[0];
  const fy = yr.filter(x => x.n == 12);
  const g = (a, b, n) => (a && n > 0 ? ((b / a) ** (1 / n) - 1) * 100 : 0);
  const incGrowth = fy.length > 1 ? PS(g(fy[0].inc, fy[fy.length - 1].inc, fy.length - 1)) : '—';
  const expGrowth = fy.length > 1 ? PS(g(fy[0].exp, fy[fy.length - 1].exp, fy.length - 1)) : '—';
  return [
    anStat('Highest income · ' + (hi2 ? mlab(hi2.k) : ''), 'pos', hi2 ? M(hi2.inc) : ''),
    anStat('Avg monthly savings', '', M((inc - exp) / ks.length)),
    anStat('Income growth / yr', '', incGrowth),
    anStat('Expense growth / yr', '', expGrowth),
  ].join('');
}

/** Yearly comparison: income and expenses bars per year and a table of the yearly totals. */
function anLifeYearly(yr) {
  const chart = cBars({
    labels: yr.map(x => String(x.y)),
    series: [
      { name: 'Income', col: 'var(--pos)', vals: yr.map(x => x.inc) },
      { name: 'Expenses', col: 'var(--acc)', vals: yr.map(x => x.exp) },
    ],
    h: 150,
  });
  return [
    `<div class="sh">Yearly comparison</div><div class="card">${chart}`,
    [
      `<table class="tb" style="margin-top:8px">`,
      `<thead>`,
      `<tr>`,
      `<th>Year</th>`,
      `<th>Income</th>`,
      `<th>Spent</th>`,
      `<th>Avg/mo</th>`,
      `<th>Saved</th>`,
      `</tr>`,
      `</thead>`,
    ].join(''),
    [
      `<tbody>${yr.map(anLifeYearRow).join('')}</tbody>`,
      `</table>`,
      `<div class="tiny sub">* partial year</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** One row of the yearly table (a * marks a partial year). */
function anLifeYearRow(x) {
  return [
    `<tr><td>${x.y}${x.n < 12 ? '*' : ''}</td><td>${MS(x.inc)}</td><td>${MS(x.exp)}</td>`,
    `<td>${MS(x.exp / x.n)}</td><td>${P(((x.inc - x.exp) / x.inc) * 100, 0)}</td></tr>`,
  ].join('');
}

/** Line chart of net worth at every month end. */
function anLifeNetWorth(h) {
  const chart = cLine({
    labels: h.map(x => mlab(x.k)),
    series: [{ name: 'Net worth', col: 'var(--acc)', vals: h.map(x => x.v), area: true }],
    h: 150,
  });
  return `<div class="sh">Net worth growth</div><div class="card">${chart}</div>`;
}

/** Cumulative money put into investments, month by month: investment transfers plus PF contributions. */
function anLifeMoneyPutIn(h) {
  const base = S.ppf.bal0 + S.epf.bal0;
  return h.map(
    x =>
      base +
      sum(
        S.txns.filter(t => t.cat == 'Investment' && mkOf(t.date) <= x.k),
        t => t.amt
      ) +
      sum(
        S.sal.filter(s => s.m <= x.k),
        s => s.pf + Math.round(s.basic * 0.0367)
      )
  );
}

/** Investment value against the money put in, month by month. */
function anLifeInvestments(h) {
  const chart = cLine({
    labels: h.map(x => mlab(x.k)),
    series: [
      { name: 'Investments', col: '#5F6BD8', vals: h.map(x => x.inv), area: true },
      { name: 'Money put in', col: 'var(--sub)', dash: true, w: 1.5, vals: anLifeMoneyPutIn(h) },
    ],
    h: 150,
  });
  return [
    `<div class="sh">Investment growth</div><div class="card">${chart}`,
    [
      `<div`,
      ` class="tiny sub">Mutual funds, gold, FDs, PPF, EPF, stocks and NPS at month end. NAVs and gold history are simulated.</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Line chart of monthly spending (within the category filter). */
function anLifeSpendingTrend(d) {
  const { c, ks } = d;
  const chart = cLine({
    labels: ks.map(mlab),
    series: [
      {
        name: 'Spending',
        col: '#E0673A',
        vals: ks.map(k =>
          AN.cats.length
            ? sum(
                Object.entries(c.by[k].cats).filter(([x]) => AN.cats.includes(x)),
                e => e[1]
              )
            : c.by[k].exp
        ),
      },
    ],
    h: 140,
  });
  return `<div class="sh">Monthly spending trend</div><div class="card">${chart}</div>`;
}

/** Custom range mode: the date pickers, totals, spending over time and the category splits. */
function anRangeBody() {
  const tx = periodTx(AN.from, AN.to);
  const s = anSummary(tx, 0, false);
  const days = ddiff(AN.from, AN.to) + 1;
  const byD = {};
  tx.filter(t => t.type == 'expense' && catFilt(t)).forEach(t => {
    const k = days > 62 ? mkOf(t.date) : t.date;
    byD[k] = (byD[k] || 0) + t.amt;
  });
  const keys = Object.keys(byD).sort();
  // The sections are joined with a newline and two spaces, exactly as the old single template did.
  return [
    anRangeDateCard() + catChips(),
    anRangeStats(s, days),
    anRangeOverTime(byD, keys),
    anCategorySections(s, 'By category'),
  ].join('\n  ');
}

/** The card with the From / To date fields and the quick range chips. */
function anRangeDateCard() {
  const chips = AN_RANGE_CHIPS.map(
    ([l, n]) => `<button class="chip" data-act="anRng" data-n="${n}">${l}</button>`
  ).join('');
  return [
    [
      `<div class="card">`,
      `<div class="g2">`,
      `<label class="small sub">From<input type="date" class="inp box" style="text-align:left" value="${AN.from}" data-ch="anFrom" max="${TD}">`,
      `</label>`,
    ].join(''),
    [
      `<label class="small sub">To<input type="date" class="inp box" style="text-align:left" value="${AN.to}" data-ch="anTo" max="${TD}">`,
      `</label>`,
      `</div>`,
    ].join(''),
    `<div class="chips" style="margin-top:8px;margin-bottom:-6px">${chips}</div></div>`,
  ].join('');
}

/** Income, spending, average per day and savings rate for the range. */
function anRangeStats(s, days) {
  const tiles = [
    anOpenStat('income', 'Income', 'pos', M(s.inc)),
    anOpenStat('expense', 'Spending', '', M(s.exp)),
    anStat('Avg per day', '', M(s.exp / days)),
    anStat('Savings rate', '', P(s.rate, 0)),
  ];
  return `<div class="g2">${tiles.join('')}</div>`;
}

/** Bars of spending per day (or per month for long ranges), or a note when there is none. */
function anRangeOverTime(byD, keys) {
  const chart = keys.length
    ? cBars({
        labels: keys.map(k => (k.length == 7 ? mlab(k) : dshort(k))),
        series: [{ name: 'Spent', col: 'var(--acc)', vals: keys.map(k => byD[k]) }],
        h: 140,
        maxLabels: 6,
      })
    : '<div class="sub small">No spending in this range.</div>';
  return `<div class="sh">Spending over time</div><div class="card">${chart}</div>`;
}

A.anMode = d => {
  AN.mode = d.v;
  rr();
};

A.anK = d => {
  const n = addM(AN.k, +d.d);
  if (n <= CURM && n >= S.start) {
    AN.k = n;
    rr();
  }
};

A.anY = d => {
  AN.y = +d.v;
  rr();
};

A.anOpen = d => {
  let from = '';
  let to = '';
  if (AN.mode == 'month') {
    from = dayK(AN.k, 1);
    to = dayK(AN.k, dimk(AN.k));
  } else if (AN.mode == 'year') {
    from = AN.y + '-01-01';
    to = AN.y + '-12-31';
  } else if (AN.mode == 'custom') {
    from = AN.from;
    to = AN.to;
  }
  TXF = {
    ...TXF,
    type: d.t || 'all',
    cats: AN.cats.slice(),
    meths: [],
    accts: [],
    q: '',
    from,
    to,
    lim: 60,
  };
  goTab('txns', 'txns');
};

A.anCat = d => {
  const v = d.v;
  if (!v || v == 'Other') return;
  AN.cats = AN.cats.includes(v) ? AN.cats.filter(x => x != v) : [...AN.cats, v];
  rr();
};

A.anCatClr = () => {
  AN.cats = [];
  rr();
};

A.anCatPick = () =>
  sheet({
    title: 'Filter by category',
    ok: 'Apply',
    body: anCatPickBody(),
    mount(sb) {
      sb.addEventListener('click', e => {
        const b = e.target.closest('[data-pc]');
        if (b) b.classList.toggle('on');
      });
    },
    onOk(sb) {
      AN.cats = [...sb.querySelectorAll('[data-pc].on')].map(b => b.dataset.pc);
      rr();
    },
  });

/** The category filter sheet: one toggle chip per expense category. */
function anCatPickBody() {
  const chips = EXPCATS.map(c =>
    [
      `<button class="chip ${AN.cats.includes(c) ? 'on' : ''}" data-pc="${c}">`,
      `${ic(catIc(c)[0])}${c}`,
      `</button>`,
    ].join('')
  ).join('');
  return `<div class="chips" style="flex-wrap:wrap;margin:0">${chips}</div>`;
}

I.anFrom = el => {
  if (el.value) {
    AN.from = el.value;
    if (AN.from > AN.to) AN.to = AN.from;
    rr();
  }
};

I.anTo = el => {
  if (el.value) {
    AN.to = el.value;
    if (AN.to < AN.from) AN.from = AN.to;
    rr();
  }
};

A.anRng = d => {
  AN.to = TD;
  AN.from = addD(TD, -+d.n + 1);
  rr();
};
