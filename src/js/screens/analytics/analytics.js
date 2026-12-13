/**
 * Analytics
 *
 * Month, year, lifetime and custom-range analytics.
 */

SC.an = p => {
  if (p && p.mode && !p.used) {
    AN.mode = p.mode;
    if (p.k) AN.k = p.k;
    p.used = 1;
  }
  const c = agg();
  let body = '';
  if (AN.mode == 'month') {
    const k = AN.k;
    const tx = S.txns.filter(t => mkOf(t.date) == k);
    const s = anSummary(tx);
    const nd = k == CURM ? TODAY.getDate() : dimk(k);
    const mx = tx.filter(t => t.type == 'expense' && catFilt(t)).sort((a, b) => b.amt - a.amt)[0];
    const cum = (kk, n) => {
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
    };
    const pk = addM(k, -1);
    const cur = cum(k, nd);
    const prev = cum(pk, dimk(pk));
    const L = Math.max(cur.length, prev.length);
    body = [
      `<div class="card flex" style="justify-content:space-between;padding:8px 10px">`,
      `<button class="nbtn" data-act="anK" data-d="-1" aria-label="Previous month">${ic('chevron-left')}</button>`,
      `<b style="font-size:16px">${mlong(k)}</b>`,
      `<button class="nbtn" data-act="anK" data-d="1" aria-label="Next month" ${k >= CURM ? 'disabled style="opacity:.3"' : ''}>`,
      ic('chevron-right'),
      `</button>`,
      `</div>`,
      `${catChips()}\n  <div class="g2">`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="income">`,
      `<div class="l">Income</div>`,
      `<div class="v pos">${M(s.inc)}</div>`,
      `</div>`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="expense">`,
      `<div class="l">Spending</div>`,
      `<div class="v">${M(s.exp)}</div>`,
      `</div>`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="all">`,
      `<div class="l">Savings</div>`,
      `<div class="v">${M(s.sav)}</div>`,
      `<div class="tiny sub">Put aside ${M(s.sinv)} · Debt ${M(s.sdebt)} · In bank ${M(s.skept)}`,
      `</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Savings rate</div>`,
      `<div class="v">${s.inc ? P(s.rate, 0) : '—'}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Avg daily spending</div>`,
      `<div class="v">${M(s.exp / nd)}</div>`,
      `</div>`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="all">`,
      `<div class="l">Transactions</div>`,
      `<div class="v">${s.n}</div>`,
      `</div>`,
      (() => {
        const p = anSummary(S.txns.filter(t => mkOf(t.date) == pk));
        const pp = k == CURM ? anSummary(periodTx(pk + '-01', dayK(pk, nd))) : p;
        return (
          (pp.exp
            ? [
                `<div class="stat">`,
                `<div class="l">Expense growth vs ${MN[+pk.slice(5) - 1]}${k == CURM ? ' (same days)' : ''}`,
                `</div>`,
                `<div class="v ${s.exp > pp.exp ? 'neg' : 'pos'}">`,
                PS(((s.exp - pp.exp) / pp.exp) * 100),
                `</div>`,
                `</div>`,
              ].join('')
            : '') +
          (p.inc
            ? [
                `<div class="stat">`,
                `<div class="l">Income growth</div>`,
                `<div class="v">${PS(((s.inc - p.inc) / p.inc) * 100)}</div>`,
                `</div>`,
              ].join('')
            : '')
        );
      })(),
      `</div>\n  `,
      mx ? `<div class="sh">Highest expense</div><div class="list">${txRow(mx)}</div>` : '',
      `\n  <div class="sh">Spending trend · cumulative</div>`,
      `<div class="card">`,
      cLine({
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
      }),
      `</div>\n  <div class="sh">By category</div>`,
      donutBlock(s.cats, s.exp),
      `<div class="sh">By payment method</div>`,
      methBlock(s.meth),
    ].join('');
  } else if (AN.mode == 'year') {
    const y = AN.y;
    const ks = c.keys.filter(k => +k.slice(0, 4) == y);
    const tx = S.txns.filter(t => +t.date.slice(0, 4) == y);
    const s = anSummary(tx);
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
    const ptx = S.txns.filter(t => +t.date.slice(0, 4) == py);
    const ps = anSummary(ptx);
    const years = [...new Set(c.keys.map(k => +k.slice(0, 4)))];
    const allC = [...new Set([...Object.keys(s.cats), ...Object.keys(ps.cats)])]
      .sort((a, b) => (s.cats[b] || 0) - (s.cats[a] || 0))
      .slice(0, 8);
    body = [
      `<div class="chips">`,
      years
        .map(
          x =>
            `<button class="chip ${x == y ? 'on' : ''}" data-act="anY" data-v="${x}">${x}</button>`
        )
        .join(''),
      `</div>`,
      `${catChips()}\n  <div class="g2">`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="income">`,
      `<div class="l">Income</div>`,
      `<div class="v pos">${MS(s.inc)}</div>`,
      `</div>`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="expense">`,
      `<div class="l">Expenses</div>`,
      `<div class="v">${MS(s.exp)}</div>`,
      `</div>`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="all">`,
      `<div class="l">Savings</div>`,
      `<div class="v">${MS(s.sav)}</div>`,
      `<div class="tiny sub">Put aside ${MS(s.sinv)} · Debt ${MS(s.sdebt)} · In bank ${MS(s.skept)}`,
      `</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Avg monthly spending</div>`,
      `<div class="v">${M(s.exp / (ks.length || 1))}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Highest · ${hi ? MN[+hi.k.slice(5) - 1] : ''}`,
      `</div>`,
      `<div class="v">${hi ? M(hi.exp) : '—'}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Lowest · ${lo ? MN[+lo.k.slice(5) - 1] : ''}`,
      `</div>`,
      `<div class="v">${lo ? M(lo.exp) : '—'}</div>`,
      `</div>`,
      (() => {
        const hi2 = mon.slice().sort((a, b) => b.inc - a.inc)[0];
        const pk2 = ks.map(k => +k.slice(0, 4) - 1 + k.slice(4));
        const pi = sum(pk2, k => (c.by[k] ? c.by[k].inc : 0));
        const pe = sum(pk2, k => (c.by[k] ? c.by[k].exp : 0));
        return [
          `<div class="stat">`,
          `<div class="l">Highest income · ${hi2 ? MN[+hi2.k.slice(5) - 1] : ''}`,
          `</div>`,
          `<div class="v pos">${hi2 ? M(hi2.inc) : '—'}</div>`,
          `</div>`,
          `<div class="stat">`,
          `<div class="l">Avg monthly savings</div>`,
          `<div class="v">${M(s.sav / (ks.length || 1))}</div>`,
          `</div>`,
          `<div class="stat">`,
          `<div class="l">Income growth vs ${py}`,
          `</div>`,
          `<div class="v">${pi ? PS(((s.inc - pi) / pi) * 100) : '—'}</div>`,
          `</div>`,
          `<div class="stat">`,
          `<div class="l">Expense growth vs ${py}`,
          `</div>`,
          `<div class="v ${s.exp > pe ? 'neg' : 'pos'}">`,
          pe ? PS(((s.exp - pe) / pe) * 100) : '—',
          `</div>`,
          `</div>`,
        ].join('');
      })(),
      `</div>\n  `,
      ks.length < 12
        ? [
            `<p class="hint" style="margin-top:8px">`,
            y == +CURM.slice(0, 4)
              ? 'Year to date — ' + ks.length + ' months.'
              : 'Tracking started in ' + mlong(ks[0]) + '.',
            `</p>`,
          ].join('')
        : '',
      `\n  <div class="sh">Income vs expenses</div>`,
      `<div class="card">`,
      cBars({
        labels: ks.map(k => MN[+k.slice(5) - 1].slice(0, 3)),
        series: [
          { name: 'Income', col: 'var(--pos)', vals: mon.map(m => m.inc) },
          { name: 'Expenses', col: 'var(--acc)', vals: mon.map(m => m.exp) },
        ],
        h: 150,
        maxLabels: 12,
      }),
      `</div>\n  <div class="sh">Monthly savings</div>`,
      `<div class="card">`,
      cLine({
        labels: ks.map(k => MN[+k.slice(5) - 1]),
        series: [
          { name: 'Savings', col: 'var(--pos)', vals: ks.map(k => c.by[k].sav), area: true },
        ],
        h: 130,
        zero: true,
        maxLabels: 12,
      }),
      `</div>\n  <div class="sh">`,
      `<span>Year on year · ${py} vs ${y}`,
      `</span>`,
      `<span class="${s.exp > ps.exp ? 'neg' : 'pos'}">`,
      ps.exp ? PS(((s.exp - ps.exp) / ps.exp) * 100) : '',
      `</span>`,
      `</div>`,
      `<div class="card">`,
      ps.exp
        ? cBars({
            labels: allC.map(x => (x.length > 8 ? x.slice(0, 7) + '…' : x)),
            series: [
              { name: String(py), col: 'var(--sub)', vals: allC.map(x => ps.cats[x] || 0) },
              { name: String(y), col: 'var(--acc)', vals: allC.map(x => s.cats[x] || 0) },
            ],
            h: 150,
            maxLabels: 8,
          })
        : '<div class="sub small">No data for ' + py + '.</div>',
      `</div>\n  <div class="sh">By category</div>`,
      donutBlock(s.cats, s.exp),
      `<div class="sh">By payment method</div>`,
      methBlock(s.meth),
    ].join('');
  } else if (AN.mode == 'life') {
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
    body = [
      catChips(),
      `<div class="card">`,
      `<div class="tiny sub">Since ${mlong(S.start)} · ${ks.length} months</div>`,
      `<div class="g2" style="margin-top:8px">`,
      `<div>`,
      `<div class="tiny sub">Lifetime income</div>`,
      `<div class="mid2 num pos">${MS(inc)}</div>`,
      `</div>`,
      `<div>`,
      `<div class="tiny sub">Lifetime expenses</div>`,
      `<div class="mid2 num">${MS(AN.cats.length ? s.exp : exp)}</div>`,
      `</div>`,
      `<div>`,
      `<div class="tiny sub">Lifetime savings</div>`,
      `<div class="mid2 num">${MS(sum(B, b => b.sav))}</div>`,
      `</div>`,
      `<div>`,
      `<div class="tiny sub">Savings rate</div>`,
      `<div class="mid2">${inc ? P(((inc - exp) / inc) * 100) : '—'}</div>`,
      `</div>`,
      `</div>`,
      `<div class="tiny sub"`,
      ` style="margin-top:8px">Savings rate = (income − expenses) ÷ income. This is cash saved, not net worth — net worth also includes market gains, EPF and loans.</div>`,
      `</div>\n  <div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Avg monthly income</div>`,
      `<div class="v">${M(inc / ks.length)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Avg monthly expenses</div>`,
      `<div class="v">${M(exp / ks.length)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Highest · ${hi ? mlab(hi.k) : ''}`,
      `</div>`,
      `<div class="v">${hi ? M(hi.exp) : ''}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Lowest · ${lo ? mlab(lo.k) : ''}`,
      `</div>`,
      `<div class="v">${lo ? M(lo.exp) : ''}</div>`,
      `</div>`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="all">`,
      `<div class="l">Transactions</div>`,
      `<div class="v">${S.txns.length.toLocaleString('en-IN')}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Net worth now</div>`,
      `<div class="v">${MS(nw().net)}</div>`,
      `</div>`,
      (() => {
        const hi2 = full.slice().sort((a, b) => b.inc - a.inc)[0];
        const fy = yr.filter(x => x.n == 12);
        const g = (a, b, n) => (a && n > 0 ? ((b / a) ** (1 / n) - 1) * 100 : 0);
        return [
          `<div class="stat">`,
          `<div class="l">Highest income · ${hi2 ? mlab(hi2.k) : ''}`,
          `</div>`,
          `<div class="v pos">${hi2 ? M(hi2.inc) : ''}</div>`,
          `</div>`,
          `<div class="stat">`,
          `<div class="l">Avg monthly savings</div>`,
          `<div class="v">${M((inc - exp) / ks.length)}</div>`,
          `</div>`,
          `<div class="stat">`,
          `<div class="l">Income growth / yr</div>`,
          `<div class="v">`,
          fy.length > 1 ? PS(g(fy[0].inc, fy[fy.length - 1].inc, fy.length - 1)) : '—',
          `</div>`,
          `</div>`,
          `<div class="stat">`,
          `<div class="l">Expense growth / yr</div>`,
          `<div class="v">`,
          fy.length > 1 ? PS(g(fy[0].exp, fy[fy.length - 1].exp, fy.length - 1)) : '—',
          `</div>`,
          `</div>`,
        ].join('');
      })(),
      `</div>\n  <div class="sh">Yearly comparison</div>`,
      `<div class="card">`,
      cBars({
        labels: yr.map(x => String(x.y)),
        series: [
          { name: 'Income', col: 'var(--pos)', vals: yr.map(x => x.inc) },
          { name: 'Expenses', col: 'var(--acc)', vals: yr.map(x => x.exp) },
        ],
        h: 150,
      }),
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
      `<tbody>`,
      yr
        .map(x =>
          [
            `<tr>`,
            `<td>`,
            `${x.y}${x.n < 12 ? '*' : ''}`,
            `</td>`,
            `<td>${MS(x.inc)}</td>`,
            `<td>${MS(x.exp)}</td>`,
            `<td>${MS(x.exp / x.n)}</td>`,
            `<td>${P(((x.inc - x.exp) / x.inc) * 100, 0)}</td>`,
            `</tr>`,
          ].join('')
        )
        .join(''),
      `</tbody>`,
      `</table>`,
      `<div class="tiny sub">* partial year</div>`,
      `</div>\n  <div class="sh">Net worth growth</div>`,
      `<div class="card">`,
      cLine({
        labels: h.map(x => mlab(x.k)),
        series: [{ name: 'Net worth', col: 'var(--acc)', vals: h.map(x => x.v), area: true }],
        h: 150,
      }),
      `</div>\n  <div class="sh">Investment growth</div>`,
      `<div class="card">`,
      cLine({
        labels: h.map(x => mlab(x.k)),
        series: [
          { name: 'Investments', col: '#5F6BD8', vals: h.map(x => x.inv), area: true },
          {
            name: 'Money put in',
            col: 'var(--sub)',
            dash: true,
            w: 1.5,
            vals: (() => {
              let a = 0;
              const base = S.ppf.bal0 + S.epf.bal0;
              return h.map(x => {
                a =
                  base +
                  sum(
                    S.txns.filter(t => t.cat == 'Investment' && mkOf(t.date) <= x.k),
                    t => t.amt
                  ) +
                  sum(
                    S.sal.filter(s => s.m <= x.k),
                    s => s.pf + Math.round(s.basic * 0.0367)
                  );
                return a;
              });
            })(),
          },
        ],
        h: 150,
      }),
      `<div`,
      ` class="tiny sub">Mutual funds, gold, FDs, PPF, EPF, stocks and NPS at month end. NAVs and gold history are simulated.</div>`,
      `</div>\n  <div class="sh">Monthly spending trend</div>`,
      `<div class="card">`,
      cLine({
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
      }),
      `</div>\n  <div class="sh">By category · lifetime</div>`,
      donutBlock(s.cats, s.exp),
      `<div class="sh">By payment method</div>`,
      methBlock(s.meth),
    ].join('');
  } else {
    const tx = periodTx(AN.from, AN.to);
    const s = anSummary(tx, 0, false);
    const days = ddiff(AN.from, AN.to) + 1;
    const byD = {};
    tx.filter(t => t.type == 'expense' && catFilt(t)).forEach(t => {
      const k = days > 62 ? mkOf(t.date) : t.date;
      byD[k] = (byD[k] || 0) + t.amt;
    });
    const keys = Object.keys(byD).sort();
    body = [
      `<div class="card">`,
      `<div class="g2">`,
      `<label class="small sub">From<input type="date" class="inp box" style="text-align:left" value="${AN.from}" data-ch="anFrom" max="${TD}">`,
      `</label>`,
      `<label class="small sub">To<input type="date" class="inp box" style="text-align:left" value="${AN.to}" data-ch="anTo" max="${TD}">`,
      `</label>`,
      `</div>`,
      `<div class="chips" style="margin-top:8px;margin-bottom:-6px">`,
      [
        ['30 days', 30],
        ['90 days', 90],
        ['6 months', 182],
        ['1 year', 365],
      ]
        .map(([l, n]) => `<button class="chip" data-act="anRng" data-n="${n}">${l}</button>`)
        .join(''),
      `</div>`,
      `</div>`,
      `${catChips()}\n  <div class="g2">`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="income">`,
      `<div class="l">Income</div>`,
      `<div class="v pos">${M(s.inc)}</div>`,
      `</div>`,
      `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen"`,
      ` data-t="expense">`,
      `<div class="l">Spending</div>`,
      `<div class="v">${M(s.exp)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Avg per day</div>`,
      `<div class="v">${M(s.exp / days)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Savings rate</div>`,
      `<div class="v">${P(s.rate, 0)}</div>`,
      `</div>`,
      `</div>\n  <div class="sh">Spending over time</div>`,
      `<div class="card">`,
      keys.length
        ? cBars({
            labels: keys.map(k => (k.length == 7 ? mlab(k) : dshort(k))),
            series: [{ name: 'Spent', col: 'var(--acc)', vals: keys.map(k => byD[k]) }],
            h: 140,
            maxLabels: 6,
          })
        : '<div class="sub small">No spending in this range.</div>',
      `</div>\n  <div class="sh">By category</div>`,
      donutBlock(s.cats, s.exp),
      `<div class="sh">By payment method</div>`,
      methBlock(s.meth),
    ].join('');
  }
  return {
    title: 'Analytics',
    right: `<button class="nbtn" ${gp('reports')} aria-label="Reports">${ic('file-chart-column')}</button>`,
    body:
      seg(
        'anMode',
        [
          ['month', 'Month'],
          ['year', 'Year'],
          ['life', 'Lifetime'],
          ['range', 'Custom'],
        ],
        AN.mode
      ) + body,
  };
};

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
    body: [
      `<div class="chips" style="flex-wrap:wrap;margin:0">`,
      EXPCATS.map(c =>
        [
          `<button class="chip ${AN.cats.includes(c) ? 'on' : ''}" data-pc="${c}">`,
          `${ic(catIc(c)[0])}${c}`,
          `</button>`,
        ].join('')
      ).join(''),
      `</div>`,
    ].join(''),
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
