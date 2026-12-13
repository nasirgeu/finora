/**
 * Home
 *
 * Dashboard: net worth card, safe to spend, savings, sections ordered by S.set.dash.
 */

let IVE = '12';
let HP = 'cur';
let HMK = null;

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

SC.home = () => {
  const order = S.set.dash.order.filter(x => !S.set.dash.off.includes(x));
  const N = nw();
  const h = nwHist();
  const prev = h.length > 1 ? h[h.length - 2].v : N.net;
  const chg = N.net - prev;
  const [hs, he, hl, hn] = hpRange(HP);
  const ptx = periodTx(hs, he);
  const ps = sumUp(ptx);
  const sec = {
    spent: () => {
      const c = agg();
      const k = HMK && c.by[HMK] ? HMK : CURM;
      const b = c.by[k];
      const cur = k == CURM;
      const nd = cur ? TODAY.getDate() : dimk(k);
      const past = c.keys.filter(x => x < CURM && c.by[x].exp > 0).slice(-12);
      const usual = past.length ? Math.round(sum(past, x => c.by[x].exp) / past.length) : 0;
      const pct = usual ? Math.min(100, (b.exp / usual) * 100) : 0;
      const cnt = S.txns.filter(t => t.type == 'expense' && mkOf(t.date) == k).length;
      const incVs = k => {
        const pb = c.by[addM(k, -1)];
        if (!pb || !pb.inc || !b.inc) return '';
        const d = b.inc - pb.inc;
        return [
          `<div class="tiny" style="margin-top:6px;color:var(--${d >= 0 ? 'pos' : 'neg'})">`,
          `${d >= 0 ? '▲' : '▼'} ${MS(Math.abs(d))} vs ${esc(mlong(addM(k, -1)).split(' ')[0])}`,
          `</div>`,
        ].join('');
      };
      const tile = (l, v, s) =>
        [
          `<div class="card tap" data-act="incDet" style="margin:0;padding:12px 14px;position:relative">`,
          `<span class="exp">${ic('chevron-right')}</span>`,
          `<div class="tiny sub">${l}</div>`,
          `<div class="num" style="font-size:18px;font-weight:600;margin-top:2px">${M(v)}</div>`,
          `<div class="tiny sub">${s}</div>`,
          `${l == 'Income' ? incVs(k) : ''}`,
          `</div>`,
        ].join('');
      return [
        `<div class="span">`,
        `<div class="flex" style="justify-content:space-between;align-items:center;padding:0 4px 8px">`,
        `<div class="flex" style="gap:4px;align-items:center">`,
        `<button class="nbtn" data-act="hmk" data-d="-1" aria-label="Previous month">${ic('chevron-left')}</button>`,
        `<b style="font-size:16px">${mlong(k)}</b>`,
        `<button class="nbtn" data-act="hmk" data-d="1" aria-label="Next month" ${cur ? 'disabled style="opacity:.3"' : ''}>`,
        ic('chevron-right'),
        `</button>`,
        `</div>`,
        `</div>\n  <div class="card tap" data-act="spDet" style="margin:0 0 10px;position:relative">`,
        `<span class="exp">${ic('chevron-right')}</span>`,
        `<div class="tiny sub">Spent ${cur ? 'this month' : 'in the month'}`,
        `</div>`,
        `<div class="num" style="font-size:30px;font-weight:700;margin:2px 0">${M(b.exp)}</div>\n  <div style="height:6px;margin:8px 0 6px;background:var(--line);border-radius:3px;overflow:hidden">`,
        `<i style="display:block;height:100%;width:${pct}%;background:var(--acc)">`,
        `</i>`,
        `</div>\n  <div class="flex tiny sub" style="justify-content:space-between">`,
        `<span>`,
        cur ? nd + ' days in · ' : '',
        usual ? 'usual month ' + MS(usual) : 'no earlier months yet',
        `</span>`,
        `<span>`,
        `${cnt} transaction${cnt == 1 ? '' : 's'}`,
        `</span>`,
        `</div>`,
        `</div>\n  <div class="g2" style="gap:10px;margin-bottom:10px">`,
        `${tile('Income', b.inc, b.inc ? 'Saving rate ' + P((b.sav / b.inc) * 100, 0) : 'none received yet')}`,
        savedTile(b),
        `</div>`,
        `</div>`,
      ].join('');
    },
    top: () => {
      const c = agg();
      const k = HMK && c.by[HMK] ? HMK : CURM;
      const it = Object.entries(c.by[k].cats)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
      const mx = it.length ? it[0][1] : 1;
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>Where it went</span>`,
        `<a data-act="spDet">All categories</a>`,
        `</div>`,
        `<div class="card">`,
        it.length
          ? it
              .map(([n, v]) =>
                [
                  `<div style="padding:5px 0;cursor:pointer" data-act="catGo" data-c="${esc(n)}">`,
                  `<div class="flex" style="justify-content:space-between;font-size:14px">`,
                  `<span>${esc(n)}</span>`,
                  `<b class="num">${M(v)}</b>`,
                  `</div>`,
                  `<div style="height:5px;border-radius:3px;background:var(--line);margin-top:4px;overflow:hidden">`,
                  `<i style="display:block;height:100%;width:${Math.round((v / mx) * 100)}%;background:var(--acc)">`,
                  `</i>`,
                  `</div>`,
                  `</div>`,
                ].join('')
              )
              .join('')
          : '<div class="tiny sub">No spending recorded yet.</div>',
        `</div>`,
        `</div>`,
      ].join('');
    },
    nw: () =>
      [
        `<div class="hero tap span" ${gp('networth')}>`,
        `<button class="eye" data-act="hide" aria-label="${S.set.hide ? 'Show' : 'Hide'} amounts">`,
        ic(S.set.hide ? 'eye-off' : 'eye'),
        `</button>`,
        `<div class="l">Net worth</div>`,
        `<div class="big" style="margin:4px 0 2px">${M(N.net)}</div>\n  `,
        S.set.hide
          ? ''
          : [
              `<div class="nwchg" style="color:${chg >= 0 ? '#8CF2B4' : '#FFB4AE'}">`,
              `<span>${chg >= 0 ? '▲' : '▼'}</span>`,
              `<b>${MS(Math.abs(chg))}</b>`,
              `<span style="color:#E0E7FF">`,
              prev ? '(' + PS(Math.abs((chg / Math.abs(prev)) * 100)) + ') ' : '',
              `this month</span>`,
              `</div>`,
            ].join(''),
        `\n  ${svBlock()}`,
        `<div class="svf">`,
        `<div>`,
        `<div class="k">Assets</div>`,
        `<div class="num" style="font-weight:600">${MS(N.A)}</div>`,
        `</div>`,
        `<div>`,
        `<div class="k">Liabilities</div>`,
        `<div class="num" style="font-weight:600">${MS(N.L)}</div>`,
        `</div>`,
        `</div>`,
        `</div>`,
      ].join(''),
    month: () => {
      const bud = HP == 'cur' ? sum(S.budgets, x => Math.max(0, budInfo(x).left)) : null;
      return [
        `<div class="span">`,
        `<div class="sh">`,
        `<span>Overview · ${esc(hl)}`,
        `</span>`,
        `<a ${gp('an')}>Analytics</a>`,
        `</div>`,
        seg(
          'hp',
          [
            ['cur', 'Month'],
            ['prev', 'Last'],
            ['q', 'Quarter'],
            ['y', 'Year'],
            ['life', 'Lifetime'],
          ],
          HP
        ),
        `<div class="card">\n  <div class="g3">`,
        `<div>`,
        `<div class="tiny sub">Income</div>`,
        `<div class="num pos" style="font-weight:600">${MS(ps.inc)}</div>`,
        `</div>`,
        `<div>`,
        `<div class="tiny sub">Expenses</div>`,
        `<div class="num" style="font-weight:600">${MS(ps.exp)}</div>`,
        `</div>`,
        `<div>`,
        `<div class="tiny sub">Savings</div>`,
        `<div class="num" style="font-weight:600">${MS(ps.sav)}</div>`,
        `<div class="tiny sub">Put aside ${MS(ps.inv || 0)} · Debt ${MS(ps.debt || 0)} · In bank ${MS(ps.kept || 0)}`,
        `</div>`,
        `</div>`,
        `</div>\n  <div style="margin:10px 0 6px">`,
        bar(ps.inc ? (ps.exp / ps.inc) * 100 : 0, ps.exp > ps.inc ? 'var(--neg)' : 'var(--acc)'),
        `</div>\n  <div class="flex small sub"`,
        ` style="justify-content:space-between;flex-wrap:wrap;gap:4px">`,
        `<span>Savings rate <b class="`,
        !ps.inc ? '' : ps.rate >= 20 ? 'pos' : ps.rate < 0 ? 'neg' : '',
        `">`,
        ps.inc ? P(ps.rate, 0) : '—',
        `</b>`,
        `</span>`,
        hn > 1 ? `<span>Avg expenses <b>${MS(ps.exp / hn)}</b>/mo</span>` : '',
        bud != null ? `<span>Budget left <b>${MS(bud)}</b></span>` : '',
        `</div>`,
        `</div>`,
        `</div>`,
      ].join('');
    },
    safe: () => {
      const s = safe();
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>Safe to spend</span>`,
        `<a data-act="safeInfo">How it works</a>`,
        `</div>`,
        `<div class="card">`,
        `<div class="flex" style="gap:14px">`,
        ring(
          s.daily ? clamp((1 - s.today / Math.max(1, s.daily)) * 100, 0, 100) : 0,
          74,
          s.safeToday > 0 ? 'var(--pos)' : 'var(--neg)',
          8,
          ''
        ),
        `<div class="grow">`,
        `<div class="tiny sub">Left for today</div>`,
        `<div class="big num" style="font-size:28px">${M(s.safeToday)}</div>`,
        `<div class="small sub">Daily limit ${M(s.daily)} · spent today ${M(s.today)}`,
        `</div>`,
        `</div>`,
        `</div>\n  <div class="row small" style="margin-top:8px">`,
        `<span class="sub">Left for this period</span>`,
        `<b class="num">${M(Math.max(0, s.remaining))}</b>`,
        `</div>`,
        `<div class="row small">`,
        `<span class="sub">Bills and EMIs still due</span>`,
        `<b class="num">${M(s.commit)}</b>`,
        `</div>`,
        `<div class="row small">`,
        `<span class="sub">Days left</span>`,
        `<b>`,
        `${s.p.left} of ${s.p.days}`,
        `</b>`,
        `</div>\n  <div class="tiny sub"`,
        ` style="margin-top:6px">A planning estimate, not your available bank balance.</div>`,
        `</div>`,
        `</div>`,
      ].join('');
    },
    kpi: () => {
      const hs2 = health();
      const liq = sum(S.accounts, a => acctBal(a.id)) + fdAll().val;
      const ef = S.goals.find(g => /emergency/i.test(g.name));
      const efT = ef ? ef.target : hs2.avgExp * 6;
      const efP = efT ? (liq / efT) * 100 : 0;
      const m = mfAll();
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>At a glance</span>`,
        `</div>`,
        `<div class="card tap" ${gp('goals')}>`,
        `<div class="flex small" style="justify-content:space-between">`,
        `<b>Emergency fund</b>`,
        `<span class="sub">`,
        `${MS(liq)} of ${MS(efT)}`,
        `</span>`,
        `</div>`,
        `<div style="margin:7px 0 3px">${bar(efP, efP >= 100 ? 'var(--pos)' : '#3A7BD5')}</div>`,
        `<div class="tiny sub">`,
        hs2.avgExp
          ? (liq / hs2.avgExp).toFixed(1) + ' months of expenses covered'
          : 'Add expenses to measure coverage',
        `</div>`,
        `</div>\n  <div class="g2">`,
        `<div class="stat tap" ${gp('inv')} style="cursor:pointer">`,
        `<div class="l">Investments</div>`,
        `<div class="v">${MS(h.length ? h[h.length - 1].inv : 0)}</div>`,
        `<div class="tiny ${m.gain >= 0 ? 'pos' : 'neg'}">MF ${PS(m.ret)} · XIRR ${P(m.xirr)}`,
        `</div>`,
        `</div>`,
        `<div class="stat" ${gp('health')} style="cursor:pointer">`,
        `<div class="l">Health score</div>`,
        `<div class="v `,
        hs2.score >= 70 ? 'pos' : hs2.score >= 50 ? 'warn' : 'neg',
        `">`,
        `${hs2.score}/100</div>`,
        `<div class="tiny sub">`,
        hs2.score >= 70 ? 'Good shape' : 'Room to improve',
        `</div>`,
        `</div>`,
        `</div>`,
        `</div>`,
      ].join('');
    },
    ive: () => {
      const c = agg();
      const n = IVE == 'all' ? c.keys.length : +IVE;
      const ks = c.keys.slice(-n);
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>Income vs expenses</span>`,
        `<a ${gp('an')}>Analytics</a>`,
        `</div>`,
        `<div class="card">`,
        seg(
          'ive',
          [
            ['6', '6M'],
            ['12', '12M'],
            ['24', '2Y'],
            ['all', 'All'],
          ],
          IVE
        ),
        cBars({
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
        }),
        `</div>`,
        `</div>`,
      ].join('');
    },
    savings: () => {
      const c = agg();
      const ks = c.keys.slice(-12);
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>Monthly savings · 12 months</span>`,
        `</div>`,
        `<div class="card">`,
        cLine({
          labels: ks.map(mlab),
          series: [
            {
              name: 'Saved',
              col: 'var(--pos)',
              vals: ks.map(k => Math.max(0, c.by[k].sav)),
              area: true,
            },
          ],
          h: 130,
          zero: true,
        }),
        `<div class="tiny sub">Average ${M(sum(ks, k => c.by[k].sav) / (ks.length || 1))} a month</div>`,
        `</div>`,
        `</div>`,
      ].join('');
    },
    cats: () => {
      const o = {};
      ptx
        .filter(t => t.type == 'expense')
        .forEach(t => {
          const mc = mainOfTx(t);
          o[mc] = (o[mc] || 0) + t.amt;
        });
      const it = Object.entries(o).sort((a, b) => b[1] - a[1]);
      const top = it.slice(0, 6).map(([k, v]) => ({ label: k, val: v, col: catIc(k)[1] }));
      const rest = sum(it.slice(6), x => x[1]);
      if (rest) top.push({ label: 'Other', val: rest, col: '#b9b9be' });
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>Where money went · ${esc(hl)}`,
        `</span>`,
        `</div>`,
        `<div class="card">`,
        top.length
          ? [
              `<div class="flex" style="gap:14px">`,
              cDonut({ items: top, size: 132, c1: MS(ps.exp), c2: 'spent' }),
              `<div class="grow small">`,
              top
                .map(i =>
                  [
                    `<div class="flex" style="justify-content:space-between;padding:2px 0;cursor:pointer" `,
                    i.label != 'Other' ? `data-act="catGo" data-c="${esc(i.label)}"` : '',
                    `>`,
                    `<span class="flex" style="gap:6px;overflow:hidden">`,
                    `<b style="width:9px;height:9px;border-radius:3px;background:${i.col};flex:none">`,
                    `</b>`,
                    `<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(i.label)}</span>`,
                    `</span>`,
                    `<span class="sub">`,
                    `${Math.round((i.val / ps.exp) * 100)}%</span>`,
                    `</div>`,
                  ].join('')
                )
                .join(''),
              `</div>`,
              `</div>`,
            ].join('')
          : empty('chart-pie', 'No expenses in this period'),
        `</div>`,
        `</div>`,
      ].join('');
    },
    alloc: () => {
      const cl = invClasses().filter(c => c.val > 0);
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>Investment allocation</span>`,
        `<a ${gp('inv')}>Portfolio</a>`,
        `</div>`,
        `<div class="card">`,
        cl.length
          ? stackBar(cl.map(c => ({ label: c.name, val: c.val, col: c.col })))
          : empty('chart-pie', 'No investments yet'),
        `</div>`,
        `</div>`,
      ].join('');
    },
    goals: () => {
      const G = S.goals.map(goalInfo);
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>Goals</span>`,
        `<a ${gp('goals')}>All goals</a>`,
        `</div>`,
        `<div class="card">`,
        G.length
          ? [
              `<div class="flex" style="justify-content:space-around;gap:8px;flex-wrap:wrap">`,
              G.slice(0, 4)
                .map(g =>
                  [
                    `<div style="text-align:center;cursor:pointer;width:88px" ${gp('goals')}>`,
                    ring(g.pct, 64, g.pct >= 100 ? 'var(--pos)' : 'var(--acc)', 7),
                    `<div class="tiny" style="margin-top:4px;font-weight:500">${esc(g.name)}</div>`,
                    `<div class="tiny sub">${g.est ? 'Est. ' + mlab(g.est) : '—'}</div>`,
                    `</div>`,
                  ].join('')
                )
                .join(''),
              `</div>`,
            ].join('')
          : empty('target', 'No goals yet'),
        `</div>`,
        `</div>`,
      ].join('');
    },
    recent: () =>
      [
        `<div>`,
        `<div class="sh">`,
        `<span>Recent transactions</span>`,
        `<a data-act="goTab" data-t="txns" data-s="txns" data-p="{}">View all</a>`,
        `</div>`,
        `<div class="list">`,
        S.txns
          .slice(0, 5)
          .map(t => txRow(t))
          .join('') || empty('list', 'No transactions yet'),
        `</div>`,
        `</div>`,
      ].join(''),
    upcoming: () => {
      const ev = upcoming(TD, addD(TD, 30))
        .filter(e => !e.paid && (e.amt > 0 || e.kind == 'Reminder'))
        .slice(0, 6);
      return [
        `<div>`,
        `<div class="sh">`,
        `<span>Upcoming</span>`,
        `<a ${gp('reminders')}>Reminders</a>`,
        `</div>`,
        `<div class="list">`,
        ev.length
          ? ev
              .map(e =>
                li({
                  icon: ibd(
                    e.ic,
                    e.inflow
                      ? 'var(--pos)'
                      : e.kind == 'EMI'
                        ? '#8C6A3B'
                        : e.kind == 'SIP'
                          ? '#635BFF'
                          : e.kind == 'Reminder'
                            ? '#D97706'
                            : '#5F6BD8'
                  ),
                  t1: esc(e.name),
                  t2: e.kind + ' · ' + relDay(e.d),
                  rt: e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${M(e.amt)}</span>` : '',
                  act: 'evt',
                  ds: `data-e="${esc(JSON.stringify(e))}"`,
                })
              )
              .join('')
          : empty('calendar-check', 'Nothing due in 30 days'),
        `</div>`,
        `</div>`,
      ].join('');
    },
    insights: () =>
      [
        `<div class="span">`,
        `<div class="sh">`,
        `<span>Finora AI insights</span>`,
        `<a ${gp('cfo')}>Ask Finora AI</a>`,
        `</div>`,
        `<div class="list">${insightList(5)}</div>`,
        `</div>`,
      ].join(''),
    health: () => {
      const hs = health();
      return [
        `<div class="card tap flex" style="gap:14px" ${gp('health')}>`,
        ring(
          hs.score,
          64,
          hs.score >= 70 ? 'var(--pos)' : hs.score >= 50 ? 'var(--warn)' : 'var(--neg)',
          7,
          hs.score
        ),
        `<div class="grow">`,
        `<div style="font-weight:600">Financial health score</div>`,
        `<div class="small sub">`,
        hs.score >= 70 ? 'Good shape' : 'Room to improve',
        ` · weakest area: `,
        hs.comp
          .slice()
          .sort((a, b) => a.s - b.s)[0]
          .k.toLowerCase(),
        `</div>`,
        `</div>`,
        ic('chevron-right', 'chev'),
        `</div>`,
      ].join('');
    },
  };
  const qa = [
    ['update', 'Update', 'circle-plus'],
    ['accounts', 'Accounts', 'landmark'],
    ['given', 'Family', 'hand-coins'],
  ];
  const hr = new Date().getHours();
  const fresh = !S.txns.length;
  return {
    title: 'Finora',
    wide: true,
    sub: `Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'} · ${TODAY.getDate()} ${MFULL[TODAY.getMonth()]} ${isDemo() ? `<span class="demo">${ic('flask-conical', '')}Demo data</span>` : ''}`,
    right: [
      `<button class="nbtn" ${gp('search')} aria-label="Search">`,
      ic('search'),
      `</button>`,
      `<button class="nbtn" data-act="customize" aria-label="Customize dashboard" style="margin-left:6px">${ic('sliders-horizontal')}</button>`,
    ].join(''),
    body: [
      `<div class="chips" style="margin-bottom:4px">`,
      qa
        .map(q =>
          [
            `<button class="chip" `,
            q[0] == 'scan' || q[0] == 'voice' ? `data-act="${q[0]}"` : gp(q[0]),
            `>`,
            `${ic(q[2])}${q[1]}`,
            q[3] ? ` <span class="pill r" style="padding:1px 6px">${q[3]}</span>` : '',
            `</button>`,
          ].join('')
        )
        .join(''),
      `</div>\n  `,
      fresh
        ? [
            `<div class="sh">Get started</div>`,
            `<div class="list">`,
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
            `</div>`,
          ].join('')
        : '',
      `\n  `,
      bkNeeded()
        ? [
            `<div class="card tap flex"`,
            ` style="gap:12px;border:1px solid color-mix(in srgb,var(--neg) 35%,transparent)"`,
            ` data-act="bkNow">`,
            `<span class="ib" style="background:#c8352c">${ic('database-backup')}</span>`,
            `<div class="grow">`,
            `<b>Back up your data</b>`,
            `<div class="small sub">`,
            bkDays() == null ? 'No backup yet' : 'Last backup ' + bkDays() + ' days ago',
            ` · removing the app deletes its data</div>`,
            `</div>`,
            ic('chevron-right', 'chev'),
            `</div>`,
          ].join('')
        : '',
      `\n  `,
      fresh ? '' : `<div class="dgrid">${order.map(k => (sec[k] ? sec[k]() : '')).join('')}</div>`,
      `<div class="tiny sub" style="text-align:center;margin-top:16px">All data stays on this device. <a class="lnk" ${gp('privacy')}>Privacy</a>`,
      `</div>`,
    ].join(''),
  };
};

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
    body: [
      note(
        'This is a planning estimate based on what Finora knows. It is not your available bank balance.',
        'info'
      ),
      `<div class="card">`,
      `<div class="row">`,
      `<span>Income this period</span>`,
      `<b class="num">${M(s.inc)}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>− Already spent</span>`,
      `<b class="num">${M(s.spent)}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>− Bills, EMIs and premiums still due</span>`,
      `<b class="num">${M(s.commit)}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>− SIPs still due</span>`,
      `<b class="num">${M(s.sips)}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>− Savings target (${S.set.saveRate}% of income, net of SIPs)</span>`,
      `<b class="num">`,
      `${M(Math.max(0, s.inc - s.spent - s.commit - s.sips - s.remaining))}`,
      `</b>`,
      `</div>`,
      `<div class="row">`,
      `<b>= Left for the period</b>`,
      `<b class="num">${M(s.remaining)}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>÷ ${s.p.left} days left (to ${dshort(s.p.e)})</span>`,
      `<b class="num">`,
      `${M(s.daily)}/day</b>`,
      `</div>`,
      `</div>\n  `,
      s.up.length
        ? [
            `<div class="sh">Still due this period</div>`,
            `<div class="list">`,
            s.up
              .map(e =>
                li({ icon: ibx(e.ic, '#8E8E93'), t1: esc(e.name), t2: relDay(e.d), rt: M(e.amt) })
              )
              .join(''),
            `</div>`,
          ].join('')
        : '',
      `<p class="hint">Change the savings target and the budget period start day in Settings.</p>`,
    ].join(''),
  });
};
