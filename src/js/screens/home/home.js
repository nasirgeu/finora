/**
 * Home
 *
 * Dashboard: net worth card, safe to spend, savings, sections ordered by S.set.dash.
 */

let IVE = '12';
let HP = 'cur';
let HMK = null;

/** The ranges offered by the Overview switch: [key, label]. */
const HOME_PERIODS = [
  ['cur', 'Month'],
  ['prev', 'Last'],
  ['q', 'Quarter'],
  ['y', 'Year'],
  ['life', 'Lifetime'],
];

/** The ranges offered by the Income vs expenses switch: [key, label]. */
const HOME_IVE_RANGES = [
  ['6', '6M'],
  ['12', '12M'],
  ['24', '2Y'],
  ['all', 'All'],
];

/** The quick-action chips under the title: [screen, label, icon]. */
const HOME_QUICK_ACTIONS = [
  ['update', 'Update', 'circle-plus'],
  ['accounts', 'Accounts', 'landmark'],
  ['given', 'Family', 'hand-coins'],
];

function hpRange(p) {
  const fy = fyOf(CURM);
  const fs = S.set.fyStart || 4;
  return p == 'prev'
    ? [addM(CURM, -1) + '-01', dayK(addM(CURM, -1), 31), mlong(addM(CURM, -1)), 1]
    : p == 'q'
      ? [addM(CURM, -2) + '-01', TD, 'Last 3 months', 3]
      : p == 'y'
        ? [
            fy + '-' + pad(fs) + '-01',
            TD,
            fyLab(fy) + ' so far',
            mdiff(fy + '-' + pad(fs), CURM) + 1,
          ]
        : p == 'life'
          ? [S.start + '-01', TD, 'Since ' + mlab(S.start), mdiff(S.start, CURM) + 1]
          : [CURM + '-01', TD, mlong(CURM), 1];
}

/** Every Home section by its key in S.set.dash.order; each is given the shared Home context. */
const HOME_SECTIONS = {
  spent: homeSpentSection,
  top: homeTopSection,
  nw: homeNetWorthSection,
  month: homeOverviewSection,
  safe: homeSafeSection,
  kpi: homeGlanceSection,
  ive: homeIncomeVsExpensesSection,
  savings: homeSavingsTrendSection,
  cats: homeCategoriesSection,
  alloc: homeAllocationSection,
  goals: homeGoalsSection,
  recent: homeRecentSection,
  upcoming: homeUpcomingSection,
  insights: homeInsightsSection,
  health: homeHealthSection,
};

SC.home = () => {
  const order = S.set.dash.order.filter(x => !S.set.dash.off.includes(x));
  const ctx = homeContext();
  const hr = new Date().getHours();
  const fresh = !S.txns.length;
  return {
    title: 'Finora',
    wide: true,
    sub: homeSubtitle(hr),
    right: homeHeaderButtons(),
    body: homeBody(order, ctx, fresh),
  };
};

/** The numbers several Home sections share: net worth now and its monthly change, and the chosen period. */
function homeContext() {
  const N = nw();
  const h = nwHist();
  const prev = h.length > 1 ? h[h.length - 2].v : N.net;
  const chg = N.net - prev;
  const [hs, he, hl, hn] = hpRange(HP);
  const ptx = periodTx(hs, he);
  const ps = sumUp(ptx);
  return { N, h, prev, chg, hl, hn, ptx, ps };
}

/** The Search and Customize buttons at the top right. */
function homeHeaderButtons() {
  return [
    `<button class="nbtn" ${gp('search')} aria-label="Search">${ic('search')}</button>`,
    [
      `<button class="nbtn" data-act="customize" aria-label="Customize dashboard" style="margin-left:6px">${ic('sliders-horizontal')}</button>`,
    ].join(''),
  ].join('');
}

/** The greeting under the title: time of day, today's date and the demo badge in demo mode. */
function homeSubtitle(hr) {
  const greeting = hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening';
  const demo = isDemo() ? `<span class="demo">${ic('flask-conical', '')}Demo data</span>` : '';
  return `Good ${greeting} · ${TODAY.getDate()} ${MFULL[TODAY.getMonth()]} ${demo}`;
}

/** The whole Home body: quick chips, first-run steps, backup nudge, the ordered sections and the privacy line. */
function homeBody(order, ctx, fresh) {
  const privacy = [
    `<div class="tiny sub" style="text-align:center;margin-top:16px">All data stays on this device. <a class="lnk" ${gp('privacy')}>Privacy</a>`,
    `</div>`,
  ].join('');
  // The parts are joined with a newline and two spaces, exactly as the old single template did.
  return [
    homeQuickChips(),
    fresh ? homeGetStarted() : '',
    homeBackupCard(),
    (fresh ? '' : homeSectionGrid(order, ctx)) + privacy,
  ].join('\n  ');
}

/** The grid of sections the owner has switched on, in their chosen order. */
function homeSectionGrid(order, ctx) {
  const sections = order.map(k => (HOME_SECTIONS[k] ? HOME_SECTIONS[k](ctx) : ''));
  return `<div class="dgrid">${sections.join('')}</div>`;
}

/** The row of quick-action chips. */
function homeQuickChips() {
  const chips = HOME_QUICK_ACTIONS.map(homeQuickChip).join('');
  return `<div class="chips" style="margin-bottom:4px">${chips}</div>`;
}

/** One quick-action chip: icon and label, linking to its screen. */
function homeQuickChip(q) {
  const link = q[0] == 'scan' || q[0] == 'voice' ? `data-act="${q[0]}"` : gp(q[0]);
  const badge = q[3] ? ` <span class="pill r" style="padding:1px 6px">${q[3]}</span>` : '';
  return `<button class="chip" ${link}>${ic(q[2])}${q[1]}${badge}</button>`;
}

/** First-run steps shown while there are no transactions. */
function homeGetStarted() {
  const steps = [
    li({
      icon: ibx('landmark'),
      t1: 'Add your bank account',
      t2: 'So balances match your real ones',
      act: 'addAcct',
      chev: 1,
    }),
    li({
      icon: ibx('plus'),
      t1: 'Add a transaction',
      t2: 'Your salary, a bill or an expense',
      act: 'add',
      chev: 1,
    }),
    li({
      icon: ibx('file-up'),
      t1: 'Import a statement',
      t2: 'CSV, Excel or PDF from your bank',
      go: 'import',
    }),
    li({
      icon: ibx('database-backup'),
      t1: 'Restore a backup',
      t2: 'Moving from another phone or browser?',
      go: 'backup',
    }),
  ];
  return `<div class="sh">Get started</div><div class="list">${steps.join('')}</div>`;
}

/** The "Back up your data" card, shown only when a backup is due. */
function homeBackupCard() {
  if (!bkNeeded()) return '';
  const last = bkDays() == null ? 'No backup yet' : 'Last backup ' + bkDays() + ' days ago';
  return [
    [
      `<div class="card tap flex"`,
      ` style="gap:12px;border:1px solid color-mix(in srgb,var(--neg) 35%,transparent)"`,
      ` data-act="bkNow">`,
    ].join(''),
    `<span class="ib" style="background:#c8352c">${ic('database-backup')}</span>`,
    [
      `<div class="grow">`,
      `<b>Back up your data</b>`,
      `<div class="small sub">`,
      `${last} · removing the app deletes its data</div>`,
      `</div>`,
      ic('chevron-right', 'chev'),
      `</div>`,
    ].join(''),
  ].join('');
}

/** Spent this month: month switch, the big number with its usual-month bar, and the Income / Saved tiles. */
function homeSpentSection() {
  const c = agg();
  const k = hmK();
  const b = c.by[k];
  const cur = k == CURM;
  const nd = cur ? TODAY.getDate() : dimk(k);
  const usual = usualOf(c);
  const pct = usual ? Math.min(100, (b.exp / usual) * 100) : 0;
  const cnt = S.txns.filter(t => t.type == 'expense' && mkOf(t.date) == k).length;
  // The parts are joined with a newline and two spaces, exactly as the old single template did.
  return [
    homeMonthSwitch(k, cur),
    homeSpentHead(b, cur),
    homeSpentBar(pct),
    homeSpentCaption(cur, nd, usual, cnt),
    homeIncomeSavedTiles(c, b, k),
  ].join('\n  ');
}

/** Opens the section with the previous / next month buttons around the month name. */
function homeMonthSwitch(k, cur) {
  return [
    [
      `<div class="span">`,
      `<div class="flex" style="justify-content:space-between;align-items:center;padding:0 4px 8px">`,
      `<div class="flex" style="gap:4px;align-items:center">`,
    ].join(''),
    [
      `<button class="nbtn" data-act="hmk" data-d="-1" aria-label="Previous month">${ic('chevron-left')}</button>`,
    ].join(''),
    `<b style="font-size:16px">${mlong(k)}</b>`,
    [
      `<button class="nbtn" data-act="hmk" data-d="1" aria-label="Next month" ${cur ? 'disabled style="opacity:.3"' : ''}>`,
      ic('chevron-right'),
      `</button>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Opens the Spent card with its label and the amount spent. */
function homeSpentHead(b, cur) {
  return [
    [
      `<div class="card tap" data-act="spDet" style="margin:0 0 10px;position:relative">`,
      `<span class="exp">${ic('chevron-right')}</span>`,
    ].join(''),
    `<div class="tiny sub">Spent ${cur ? 'this month' : 'in the month'}</div>`,
    `<div class="num" style="font-size:30px;font-weight:700;margin:2px 0">${M(b.exp)}</div>`,
  ].join('');
}

/** The thin bar showing the month's spending against a usual month. */
function homeSpentBar(pct) {
  return [
    `<div`,
    ` style="height:6px;margin:8px 0 6px;background:var(--line);border-radius:3px;overflow:hidden">`,
    `<i style="display:block;height:100%;width:${pct}%;background:var(--acc)">`,
    `</i>`,
    `</div>`,
  ].join('');
}

/** Closes the Spent card: days in, the usual month and the transaction count. */
function homeSpentCaption(cur, nd, usual, cnt) {
  const days = cur ? nd + ' days in · ' : '';
  const compare = usual ? 'usual month ' + MS(usual) : 'no earlier months yet';
  const plural = cnt == 1 ? '' : 's';
  return [
    `<div class="flex tiny sub" style="justify-content:space-between">`,
    `<span>`,
    `${days}${compare}`,
    `</span>`,
    `<span>`,
    `${cnt} transaction${plural}`,
    `</span>`,
    `</div>`,
    `</div>`,
  ].join('');
}

/** The Income and Saved tiles side by side; closes the section. */
function homeIncomeSavedTiles(c, b, k) {
  return [
    `<div class="g2" style="gap:10px;margin-bottom:10px">`,
    `${homeIncomeTile(c, b, k)}${savedTile(b)}`,
    `</div>`,
    `</div>`,
  ].join('');
}

/** The Income tile: amount received, saving rate and the change from last month. */
function homeIncomeTile(c, b, k) {
  const rate = b.inc ? 'Saving rate ' + P((b.sav / b.inc) * 100, 0) : 'none received yet';
  return [
    [
      `<div class="card tap" data-act="incDet" style="margin:0;padding:12px 14px;position:relative">`,
      `<span class="exp">${ic('chevron-right')}</span>`,
    ].join(''),
    `<div class="tiny sub">Income</div>`,
    `<div class="num" style="font-size:18px;font-weight:600;margin-top:2px">${M(b.inc)}</div>`,
    `<div class="tiny sub">${rate}</div>${homeIncomeChange(c, b, k)}</div>`,
  ].join('');
}

/** "▲ ₹x vs <last month>" under the Income tile, when both months have income. */
function homeIncomeChange(c, b, k) {
  const pb = c.by[addM(k, -1)];
  if (!pb || !pb.inc || !b.inc) return '';
  const d = b.inc - pb.inc;
  const lastMonth = esc(mlong(addM(k, -1)).split(' ')[0]);
  return [
    `<div class="tiny" style="margin-top:6px;color:var(--${d >= 0 ? 'pos' : 'neg'})">`,
    `${d >= 0 ? '▲' : '▼'} ${MS(Math.abs(d))} vs ${lastMonth}`,
    `</div>`,
  ].join('');
}

/** "Where it went": the month's three biggest categories with bars. */
function homeTopSection() {
  const c = agg();
  const k = hmK();
  const it = Object.entries(c.by[k].cats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const mx = it.length ? it[0][1] : 1;
  const rows = it.length
    ? it.map(([n, v]) => homeTopRow(n, v, mx)).join('')
    : '<div class="tiny sub">No spending recorded yet.</div>';
  return [
    `<div>`,
    `<div class="sh">`,
    `<span>Where it went</span>`,
    `<a data-act="spDet">All categories</a>`,
    `</div>`,
    `<div class="card">${rows}</div>`,
    `</div>`,
  ].join('');
}

/** One category line with its amount and a bar scaled to the biggest category. */
function homeTopRow(n, v, mx) {
  return [
    [
      `<div style="padding:5px 0;cursor:pointer" data-act="catGo" data-c="${esc(n)}">`,
      `<div class="flex" style="justify-content:space-between;font-size:14px">`,
      `<span>${esc(n)}</span>`,
      `<b class="num">${M(v)}</b>`,
      `</div>`,
    ].join(''),
    [
      `<div style="height:5px;border-radius:3px;background:var(--line);margin-top:4px;overflow:hidden">`,
      `<i style="display:block;height:100%;width:${Math.round((v / mx) * 100)}%;background:var(--acc)">`,
      `</i>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** The net worth hero card: figure, monthly change, savings tabs and the assets / liabilities footer. */
function homeNetWorthSection(ctx) {
  // The parts are joined with a newline and two spaces, exactly as the old single template did.
  return [
    homeNetWorthHead(ctx.N),
    homeNetWorthChange(ctx.chg, ctx.prev),
    svBlock() + homeNetWorthFooter(ctx.N),
  ].join('\n  ');
}

/** Opens the hero card: the hide-amounts eye and the net worth figure. */
function homeNetWorthHead(N) {
  const hidden = S.set.hide;
  return [
    [
      `<div class="hero tap span" ${gp('networth')}>`,
      `<button class="eye" data-act="hide" aria-label="${hidden ? 'Show' : 'Hide'} amounts">`,
      ic(hidden ? 'eye-off' : 'eye'),
      `</button>`,
    ].join(''),
    `<div class="l">Net worth</div><div class="big" style="margin:4px 0 2px">${M(N.net)}</div>`,
  ].join('');
}

/** The "▲ ₹x (y%) this month" line, hidden together with the amounts. */
function homeNetWorthChange(chg, prev) {
  if (S.set.hide) return '';
  const pct = prev ? '(' + PS(Math.abs((chg / Math.abs(prev)) * 100)) + ') ' : '';
  return [
    [
      `<div class="nwchg" style="color:${chg >= 0 ? '#8CF2B4' : '#FFB4AE'}">`,
      `<span>${chg >= 0 ? '▲' : '▼'}</span>`,
      `<b>${MS(Math.abs(chg))}</b>`,
    ].join(''),
    `<span style="color:#E0E7FF">${pct}this month</span></div>`,
  ].join('');
}

/** Closes the hero card with the assets and liabilities totals. */
function homeNetWorthFooter(N) {
  return [
    [
      `<div class="svf">`,
      `<div>`,
      `<div class="k">Assets</div>`,
      `<div class="num" style="font-weight:600">${MS(N.A)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div>`,
      `<div class="k">Liabilities</div>`,
      `<div class="num" style="font-weight:600">${MS(N.L)}</div>`,
      `</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Overview for the chosen period: income, expenses, savings, the spending bar and a few rates. */
function homeOverviewSection(ctx) {
  const { hl, hn, ps } = ctx;
  const bud = HP == 'cur' ? sum(S.budgets, b => Math.max(0, budInfo(b).left)) : null;
  const spendBar = bar(
    ps.inc ? (ps.exp / ps.inc) * 100 : 0,
    ps.exp > ps.inc ? 'var(--neg)' : 'var(--acc)'
  );
  // The parts are joined with a newline and two spaces, exactly as the old single template did.
  return [
    homeOverviewHead(hl),
    homeOverviewTotals(ps),
    `<div style="margin:10px 0 6px">${spendBar}</div>`,
    homeOverviewRates(ps, hn, bud),
  ].join('\n  ');
}

/** Opens the Overview section: heading, the period switch and the start of the card. */
function homeOverviewHead(hl) {
  return [
    `<div class="span">`,
    `<div class="sh">`,
    `<span>Overview · ${esc(hl)}`,
    `</span>`,
    `<a ${gp('an')}>Analytics</a>`,
    `</div>`,
    seg('hp', HOME_PERIODS, HP),
    `<div class="card">`,
  ].join('');
}

/** Income, expenses and savings (with where the savings went) for the period. */
function homeOverviewTotals(ps) {
  return [
    [
      `<div class="g3">`,
      `<div>`,
      `<div class="tiny sub">Income</div>`,
      `<div class="num pos" style="font-weight:600">${MS(ps.inc)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div>`,
      `<div class="tiny sub">Expenses</div>`,
      `<div class="num" style="font-weight:600">${MS(ps.exp)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div>`,
      `<div class="tiny sub">Savings</div>`,
      `<div class="num" style="font-weight:600">${MS(ps.sav)}</div>`,
    ].join(''),
    [
      `<div class="tiny sub">Put aside ${MS(ps.inv || 0)} · Debt ${MS(ps.debt || 0)} · In bank ${MS(ps.kept || 0)}`,
      `</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Savings rate, average monthly expenses and budget left; closes the section. */
function homeOverviewRates(ps, hn, bud) {
  const tone = !ps.inc ? '' : ps.rate >= 20 ? 'pos' : ps.rate < 0 ? 'neg' : '';
  const avg = hn > 1 ? `<span>Avg expenses <b>${MS(ps.exp / hn)}</b>/mo</span>` : '';
  const left = bud != null ? `<span>Budget left <b>${MS(bud)}</b></span>` : '';
  return [
    [
      `<div class="flex small sub" style="justify-content:space-between;flex-wrap:wrap;gap:4px">`,
      `<span>Savings rate <b class="${tone}">`,
      ps.inc ? P(ps.rate, 0) : '—',
      `</b>`,
      `</span>`,
    ].join(''),
    `${avg}${left}</div></div></div>`,
  ].join('');
}

/** Safe to spend: what is left for today and the period. */
function homeSafeSection() {
  const s = safe();
  // The parts are joined with a newline and two spaces, exactly as the old single template did.
  return [
    homeSafeHead(s),
    homeSafeRows(s),
    [
      `<div class="tiny sub"`,
      ` style="margin-top:6px">A planning estimate, not your available bank balance.</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('\n  ');
}

/** Opens the card: a ring showing today's spend against the daily limit, and what is left today. */
function homeSafeHead(s) {
  const used = s.daily ? clamp((1 - s.today / Math.max(1, s.daily)) * 100, 0, 100) : 0;
  const ringColor = s.safeToday > 0 ? 'var(--pos)' : 'var(--neg)';
  return [
    `<div><div class="sh"><span>Safe to spend</span><a data-act="safeInfo">How it works</a></div>`,
    `<div class="card"><div class="flex" style="gap:14px">${ring(used, 74, ringColor, 8, '')}`,
    [
      `<div class="grow">`,
      `<div class="tiny sub">Left for today</div>`,
      `<div class="big num" style="font-size:28px">${M(s.safeToday)}</div>`,
    ].join(''),
    `<div class="small sub">Daily limit ${M(s.daily)} · spent today ${M(s.today)}</div></div></div>`,
  ].join('');
}

/** Left for the period, bills and EMIs still due, and days left. */
function homeSafeRows(s) {
  return [
    [
      `<div class="row small" style="margin-top:8px">`,
      `<span class="sub">Left for this period</span>`,
      `<b class="num">${M(Math.max(0, s.remaining))}</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row small">`,
      `<span class="sub">Bills and EMIs still due</span>`,
      `<b class="num">${M(s.commit)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row small"><span class="sub">Days left</span><b>${s.p.left} of ${s.p.days}</b></div>`,
  ].join('');
}

/** "At a glance": emergency fund cover, investments and the health score. */
function homeGlanceSection(ctx) {
  const hs2 = health();
  const liq = sum(S.accounts, a => acctBal(a.id)) + fdAll().val;
  const ef = S.goals.find(g => /emergency/i.test(g.name));
  const efT = ef ? ef.target : hs2.avgExp * 6;
  const efP = efT ? (liq / efT) * 100 : 0;
  const m = mfAll();
  // The parts are joined with a newline and two spaces, exactly as the old single template did.
  return [homeEmergencyFundCard(liq, efT, efP, hs2), homeGlanceTiles(ctx.h, m, hs2)].join('\n  ');
}

/** The emergency fund card: liquid money against the target, and the months of expenses it covers. */
function homeEmergencyFundCard(liq, efT, efP, hs2) {
  const months = hs2.avgExp
    ? (liq / hs2.avgExp).toFixed(1) + ' months of expenses covered'
    : 'Add expenses to measure coverage';
  return [
    `<div><div class="sh"><span>At a glance</span></div><div class="card tap" ${gp('goals')}>`,
    [
      `<div class="flex small" style="justify-content:space-between">`,
      `<b>Emergency fund</b>`,
      `<span class="sub">`,
      `${MS(liq)} of ${MS(efT)}`,
      `</span>`,
      `</div>`,
    ].join(''),
    `<div style="margin:7px 0 3px">${bar(efP, efP >= 100 ? 'var(--pos)' : '#3A7BD5')}</div>`,
    `<div class="tiny sub">${months}</div></div>`,
  ].join('');
}

/** The Investments and Health score tiles; closes the section. */
function homeGlanceTiles(h, m, hs2) {
  const invested = h.length ? h[h.length - 1].inv : 0;
  const tone = hs2.score >= 70 ? 'pos' : hs2.score >= 50 ? 'warn' : 'neg';
  return [
    [
      `<div class="g2">`,
      `<div class="stat tap" ${gp('inv')} style="cursor:pointer">`,
      `<div class="l">Investments</div>`,
      `<div class="v">${MS(invested)}</div>`,
    ].join(''),
    `<div class="tiny ${m.gain >= 0 ? 'pos' : 'neg'}">MF ${PS(m.ret)} · XIRR ${P(m.xirr)}</div></div>`,
    [
      `<div class="stat" ${gp('health')} style="cursor:pointer">`,
      `<div class="l">Health score</div>`,
      `<div class="v ${tone}">`,
      `${hs2.score}/100</div>`,
    ].join(''),
    [
      `<div class="tiny sub">`,
      hs2.score >= 70 ? 'Good shape' : 'Room to improve',
      `</div>`,
      `</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Income vs expenses bars for the last 6, 12, 24 months or all months. */
function homeIncomeVsExpensesSection() {
  const c = agg();
  const n = IVE == 'all' ? c.keys.length : +IVE;
  const ks = c.keys.slice(-n);
  const chart = cBars({
    labels: ks.map(k =>
      n > 14
        ? MN[+k.slice(5) - 1][0] + (k.slice(5) == '01' ? "'" + k.slice(2, 4) : '')
        : MN[+k.slice(5) - 1]
    ),
    series: [
      { name: 'Income', col: 'var(--pos)', vals: ks.map(k => c.by[k].inc) },
      { name: 'Expenses', col: 'var(--acc)', vals: ks.map(k => c.by[k].exp) },
    ],
    h: 150,
    maxLabels: n > 24 ? 8 : 12,
  });
  return [
    `<div>`,
    `<div class="sh">`,
    `<span>Income vs expenses</span>`,
    `<a ${gp('an')}>Analytics</a>`,
    `</div>`,
    `<div class="card">`,
    `${seg('ive', HOME_IVE_RANGES, IVE)}${chart}`,
    `</div>`,
    `</div>`,
  ].join('');
}

/** Line chart of the last 12 months of savings with the monthly average. */
function homeSavingsTrendSection() {
  const c = agg();
  const ks = c.keys.slice(-12);
  const chart = cLine({
    labels: ks.map(mlab),
    series: [
      { name: 'Saved', col: 'var(--pos)', vals: ks.map(k => Math.max(0, c.by[k].sav)), area: true },
    ],
    h: 130,
    zero: true,
  });
  const average = M(sum(ks, k => c.by[k].sav) / (ks.length || 1));
  return [
    `<div>`,
    `<div class="sh">`,
    `<span>Monthly savings · 12 months</span>`,
    `</div>`,
    `<div class="card">`,
    `${chart}`,
    `<div class="tiny sub">Average ${average} a month</div>`,
    `</div>`,
    `</div>`,
  ].join('');
}

/** Where money went in the chosen period: a donut of the top six categories plus "Other". */
function homeCategoriesSection(ctx) {
  const { ptx, ps, hl } = ctx;
  const o = {};
  ptx
    .filter(t => t.type == 'expense')
    .forEach(t => {
      const mc = mainOfTx(t);
      o[mc] = (o[mc] || 0) + t.amt;
    });
  const it = Object.entries(o).sort((a, b) => b[1] - a[1]);
  const top = it.slice(0, 6).map(([k, v]) => ({ label: k, val: v, col: catIc(k)[1] }));
  const rest = sum(it.slice(6), e => e[1]);
  if (rest) top.push({ label: 'Other', val: rest, col: '#b9b9be' });
  const body = top.length
    ? homeCategoryDonut(top, ps)
    : empty('chart-pie', 'No expenses in this period');
  return [
    `<div>`,
    `<div class="sh">`,
    `<span>Where money went · ${esc(hl)}`,
    `</span>`,
    `</div>`,
    `<div class="card">${body}</div>`,
    `</div>`,
  ].join('');
}

/** The donut with a legend of the categories and their share of spending. */
function homeCategoryDonut(top, ps) {
  const donut = cDonut({ items: top, size: 132, c1: MS(ps.exp), c2: 'spent' });
  const legend = top.map(i => homeCategoryLegendRow(i, ps)).join('');
  return `<div class="flex" style="gap:14px">${donut}<div class="grow small">${legend}</div></div>`;
}

/** One legend line: colour dot, category name and its percentage; tapping opens that category. */
function homeCategoryLegendRow(i, ps) {
  const link = i.label != 'Other' ? `data-act="catGo" data-c="${esc(i.label)}"` : '';
  return [
    `<div class="flex" style="justify-content:space-between;padding:2px 0;cursor:pointer" ${link}>`,
    [
      `<span class="flex" style="gap:6px;overflow:hidden">`,
      `<b style="width:9px;height:9px;border-radius:3px;background:${i.col};flex:none">`,
      `</b>`,
    ].join(''),
    [
      `<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(i.label)}</span>`,
      `</span>`,
    ].join(''),
    `<span class="sub">${Math.round((i.val / ps.exp) * 100)}%</span></div>`,
  ].join('');
}

/** Investment allocation as a stacked bar of asset classes. */
function homeAllocationSection() {
  const cl = invClasses().filter(c => c.val > 0);
  const body = cl.length
    ? stackBar(cl.map(c => ({ label: c.name, val: c.val, col: c.col })))
    : empty('chart-pie', 'No investments yet');
  return [
    `<div>`,
    `<div class="sh">`,
    `<span>Investment allocation</span>`,
    `<a ${gp('inv')}>Portfolio</a>`,
    `</div>`,
    `<div class="card">${body}</div>`,
    `</div>`,
  ].join('');
}

/** Up to four goals as progress rings. */
function homeGoalsSection() {
  const G = S.goals.map(goalInfo);
  const body = G.length
    ? [
        `<div class="flex" style="justify-content:space-around;gap:8px;flex-wrap:wrap">${G.slice(0, 4).map(homeGoalRing).join('')}</div>`,
      ].join('')
    : empty('target', 'No goals yet');
  return [
    `<div>`,
    `<div class="sh">`,
    `<span>Goals</span>`,
    `<a ${gp('goals')}>All goals</a>`,
    `</div>`,
    `<div class="card">${body}</div>`,
    `</div>`,
  ].join('');
}

/** One goal: progress ring, name and estimated completion. */
function homeGoalRing(g) {
  return [
    [
      `<div style="text-align:center;cursor:pointer;width:88px" ${gp('goals')}>`,
      ring(g.pct, 64, g.pct >= 100 ? 'var(--pos)' : 'var(--acc)', 7),
    ].join(''),
    `<div class="tiny" style="margin-top:4px;font-weight:500">${esc(g.name)}</div>`,
    `<div class="tiny sub">${g.est ? 'Est. ' + mlab(g.est) : '—'}</div></div>`,
  ].join('');
}

/** The five latest transactions. */
function homeRecentSection() {
  const rows =
    S.txns
      .slice(0, 5)
      .map(t => txRow(t))
      .join('') || empty('list', 'No transactions yet');
  return [
    `<div>`,
    `<div class="sh">`,
    `<span>Recent transactions</span>`,
    `<a data-act="goTab" data-t="txns" data-s="txns" data-p="{}">View all</a>`,
    `</div>`,
    `<div class="list">${rows}</div>`,
    `</div>`,
  ].join('');
}

/** Bills, EMIs, SIPs and reminders due in the next 30 days (up to six). */
function homeUpcomingSection() {
  const ev = upcoming(TD, addD(TD, 30))
    .filter(e => !e.paid && (e.amt > 0 || e.kind == 'Reminder'))
    .slice(0, 6);
  const rows = ev.length
    ? ev.map(homeUpcomingRow).join('')
    : empty('calendar-check', 'Nothing due in 30 days');
  return [
    `<div>`,
    `<div class="sh">`,
    `<span>Upcoming</span>`,
    `<a ${gp('reminders')}>Reminders</a>`,
    `</div>`,
    `<div class="list">${rows}</div>`,
    `</div>`,
  ].join('');
}

/** Icon colour for an upcoming event: green for inflows, then a colour per kind. */
function homeEventColor(e) {
  return e.inflow
    ? 'var(--pos)'
    : e.kind == 'EMI'
      ? '#8C6A3B'
      : e.kind == 'SIP'
        ? '#635BFF'
        : e.kind == 'Reminder'
          ? '#D97706'
          : '#5F6BD8';
}

/** One upcoming event row; tapping it opens the event sheet. */
function homeUpcomingRow(e) {
  return li({
    icon: ibd(e.ic, homeEventColor(e)),
    t1: esc(e.name),
    t2: e.kind + ' · ' + relDay(e.d),
    rt: e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${M(e.amt)}</span>` : '',
    act: 'evt',
    ds: `data-e="${esc(JSON.stringify(e))}"`,
  });
}

/** The Finora AI insights list (top five). */
function homeInsightsSection() {
  return [
    `<div class="span">`,
    `<div class="sh">`,
    `<span>Finora AI insights</span>`,
    `<a ${gp('cfo')}>Ask Finora AI</a>`,
    `</div>`,
    `<div class="list">${insightList(5)}</div>`,
    `</div>`,
  ].join('');
}

/** The health score card with the weakest area. */
function homeHealthSection() {
  const hs = health();
  const weakest = hs.comp
    .slice()
    .sort((a, b) => a.s - b.s)[0]
    .k.toLowerCase();
  const verdict = hs.score >= 70 ? 'Good shape' : 'Room to improve';
  return [
    [
      `<div class="card tap flex" style="gap:14px" ${gp('health')}>`,
      ring(hs.score, 64, healthScoreColor(hs.score), 7, hs.score),
    ].join(''),
    [
      `<div class="grow">`,
      `<div style="font-weight:600">Financial health score</div>`,
      `<div class="small sub">`,
      `${verdict} · weakest area: ${weakest}`,
      `</div>`,
      `</div>`,
      ic('chevron-right', 'chev'),
      `</div>`,
    ].join(''),
  ].join('');
}

A.hp = d => {
  HP = d.v;
  rr();
};

A.hide = (d, el, e) => {
  e.stopPropagation();
  S.set.hide = !S.set.hide;
  save();
  rr();
};

A.ive = d => {
  IVE = d.v;
  rr();
};

A.safeInfo = () => {
  const s = safe();
  sheet({
    title: 'Safe to spend',
    body: homeSafeInfoBody(s),
  });
};

/** Sheet body explaining how safe to spend is worked out, plus the bills still due this period. */
function homeSafeInfoBody(s) {
  const intro = note(
    'This is a planning estimate based on what Finora knows. It is not your available bank balance.',
    'info'
  );
  const hint = `<p class="hint">Change the savings target and the budget period start day in Settings.</p>`;
  // The two parts are joined with a newline and two spaces, exactly as the old single template did.
  return [intro + homeSafeBreakdown(s), homeSafeDueList(s) + hint].join('\n  ');
}

/** The step-by-step sum: income, minus spent, bills, SIPs and the savings target, equals what is left. */
function homeSafeBreakdown(s) {
  const target = Math.max(0, s.inc - s.spent - s.commit - s.sips - s.remaining);
  return [
    [
      `<div class="card">`,
      `<div class="row">`,
      `<span>Income this period</span>`,
      `<b class="num">${M(s.inc)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><span>− Already spent</span><b class="num">${M(s.spent)}</b></div>`,
    [
      `<div class="row">`,
      `<span>− Bills, EMIs and premiums still due</span>`,
      `<b class="num">${M(s.commit)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><span>− SIPs still due</span><b class="num">${M(s.sips)}</b></div>`,
    [
      `<div class="row">`,
      `<span>− Savings target (${S.set.saveRate}% of income, net of SIPs)</span>`,
      `<b class="num">${M(target)}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><b>= Left for the period</b><b class="num">${M(s.remaining)}</b></div>`,
    [
      `<div class="row">`,
      `<span>÷ ${s.p.left} days left (to ${dshort(s.p.e)})</span>`,
      `<b class="num">`,
      `${M(s.daily)}/day</b>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** The list of bills and EMIs still due this period, or nothing when there are none. */
function homeSafeDueList(s) {
  if (!s.up.length) return '';
  const rows = s.up
    .map(e => li({ icon: ibx(e.ic, '#8E8E93'), t1: esc(e.name), t2: relDay(e.d), rt: M(e.amt) }))
    .join('');
  return `<div class="sh">Still due this period</div><div class="list">${rows}</div>`;
}
