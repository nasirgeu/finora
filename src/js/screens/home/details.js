/**
 * Home detail sheets
 *
 * Tap Spent / Income / Saved to open a sheet that reconciles with the monthly aggregates.
 */

// Home details: tap Spent / Income / Saved to expand
const hmK = () => {
  const c = agg();
  return HMK && c.by[HMK] ? HMK : CURM;
};

const usualOf = c => {
  const past = c.keys.filter(x => x < CURM && c.by[x].exp > 0).slice(-12);
  return past.length ? Math.round(sum(past, x => c.by[x].exp) / past.length) : 0;
};

const catCol = n => (CATS[n] || [0, '#8E8E93'])[1];

const dayBars = (b, k, cur) => {
  const dm = dimk(k);
  const nd = cur ? TODAY.getDate() : dm;
  const vals = [...Array(dm)].map((_, i) => b.days[i + 1] || 0);
  const mx = Math.max(...vals, 1);
  return [
    `<div style="display:flex;align-items:flex-end;gap:2px;height:86px;margin:10px 0 4px">`,
    vals
      .map((v, i) =>
        [
          `<i style="flex:1;border-radius:2px 2px 0 0;min-height:2px;height:${Math.max(2, (v / mx) * 100)}%;background:`,
          i + 1 > nd ? 'var(--line)' : v ? 'var(--acc)' : 'var(--fill)',
          `;opacity:${i + 1 == nd && cur ? 1 : 0.85}" data-tip="${i + 1} ${esc(mlong(k).split(' ')[0])} · ${esc(M(v))}">`,
          `</i>`,
        ].join('')
      )
      .join(''),
    `</div>`,
    `<div class="flex tiny sub" style="justify-content:space-between">`,
    `<span>1</span>`,
    `<span>${Math.round(dm / 2)}</span>`,
    `<span>${dm}</span>`,
    `</div>`,
  ].join('');
};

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
    body: [
      `<div class="card" style="margin:0 0 12px">`,
      `<div class="tiny sub">Spent ${cur ? 'so far' : 'in the month'}`,
      `</div>`,
      `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${M(b.exp)}</div>\n <div class="small sub">`,
      usual
        ? (diff > 0
            ? '<b class="neg">' + M(diff) + ' above</b>'
            : '<b class="pos">' + M(-diff) + ' below</b>') +
          ' your usual month (' +
          M(usual) +
          ')'
        : 'No earlier months to compare with yet.',
      `</div>\n${dayBars(b, k, cur)}\n <div class="row small" style="margin-top:8px">`,
      `<span class="sub">Average per day</span>`,
      `<b class="num">${M(Math.round(b.exp / Math.max(1, nd)))}</b>`,
      `</div>`,
      `<div class="row small">`,
      `<span class="sub">Transactions</span>`,
      `<b>`,
      `${S.txns.filter(t => t.type == 'expense' && mkOf(t.date) == k).length}`,
      `</b>`,
      `</div>`,
      `</div>\n `,
      cats.length
        ? [
            `<div class="sh">By category</div>`,
            `<div class="card" style="margin:0 0 12px">`,
            cats
              .map(([n, v]) =>
                [
                  `<div style="padding:7px 0;cursor:pointer" data-act="catGo" data-c="${esc(n)}">`,
                  `<div class="flex" style="justify-content:space-between;font-size:14px">`,
                  `<span class="flex" style="gap:8px">`,
                  `<b style="width:9px;height:9px;border-radius:5px;background:${catCol(n)}">`,
                  `</b>`,
                  esc(n),
                  `</span>`,
                  `<span>`,
                  `<b class="num">${M(v)}</b> <span class="tiny sub">`,
                  `${Math.round((v / tot) * 100)}%</span>`,
                  `</span>`,
                  `</div>`,
                  `<div style="height:5px;border-radius:3px;background:var(--line);margin-top:5px;overflow:hidden">`,
                  `<i style="display:block;height:100%;width:${Math.round((v / cats[0][1]) * 100)}%;background:${catCol(n)}">`,
                  `</i>`,
                  `</div>`,
                  `</div>`,
                ].join('')
              )
              .join(''),
            `</div>`,
          ].join('')
        : '',
      `\n `,
      top.length
        ? `<div class="sh">Biggest expenses</div><div class="list">${top.map(t => txRow(t)).join('')}</div>`
        : '',
      `\n <button class="btn sec" style="margin-top:12px" data-act="goTab" data-t="txns" data-s="txns"`,
      ` data-p="{}">See all transactions</button>`,
      `<div style="height:6px">`,
      `</div>`,
    ].join(''),
  });
};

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
    body: [
      `<div class="card" style="margin:0 0 12px">`,
      `<div class="tiny sub">Received ${cur ? 'so far' : 'in the month'}`,
      `</div>`,
      `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${M(b.inc)}</div>\n `,
      pb && pb.inc
        ? [
            `<div class="small sub">`,
            b.inc >= pb.inc
              ? '<b class="pos">' + M(b.inc - pb.inc) + ' more</b>'
              : '<b class="neg">' + M(pb.inc - b.inc) + ' less</b>',
            ` than ${mlong(pk)} (${M(pb.inc)})</div>`,
          ].join('')
        : '',
      `\n `,
      b.inc
        ? [
            `<div class="row small" style="margin-top:8px">`,
            `<span class="sub">Spent from it</span>`,
            `<b class="num">`,
            `${M(b.exp)} · ${Math.round((b.exp / b.inc) * 100)}%</b>`,
            `</div>`,
            `<div class="row small">`,
            `<span class="sub">Saved</span>`,
            `<b class="num">`,
            `${M(b.sav)} · ${Math.round((b.sav / b.inc) * 100)}%</b>`,
            `</div>`,
          ].join('')
        : '',
      `</div>\n `,
      inc.length
        ? `<div class="sh">Money received</div><div class="list">${inc.map(t => txRow(t)).join('')}</div>`
        : empty('briefcase', 'No income recorded', 'Add your salary or other income from Update.'),
      `\n <button class="btn sec" style="margin-top:12px" data-act="addSal">`,
      `${ic('briefcase')} Add salary</button>`,
      `<div style="height:6px">`,
      `</div>`,
    ].join(''),
  });
};

A.savDet = () => {
  const c = agg();
  const k = hmK();
  const b = c.by[k];
  const sv = S.txns
    .filter(
      t =>
        t.type == 'transfer' &&
        mkOf(t.date) == k &&
        (() => {
          try {
            return isSaveTx(t);
          } catch (e) {
            return false;
          }
        })()
    )
    .sort((a, b) => b.amt - a.amt);
  const row = (col, t, sub, v) =>
    [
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
  sheet({
    title: 'Saved · ' + mlong(k),
    ok: 'Done',
    nocancel: true,
    full: true,
    body: [
      `<div class="card" style="margin:0 0 12px">`,
      `<div class="tiny sub">Saved</div>`,
      `<div class="num" style="font-size:32px;font-weight:700;margin:2px 0">${M(b.sav)}</div>\n <div class="row small" style="margin-top:6px">`,
      `<span class="sub">Income</span>`,
      `<b class="num">${M(b.inc)}</b>`,
      `</div>`,
      `<div class="row small">`,
      `<span class="sub">− Spending</span>`,
      `<b class="num">${M(b.exp)}</b>`,
      `</div>`,
      `<div class="row small">`,
      `<b>= Saved</b>`,
      `<b class="num">${M(b.sav)}</b>`,
      `</div>\n `,
      b.exp > b.inc
        ? '<div class="tiny sub" style="margin-top:6px">Spending was higher than income, so nothing counts as saved this month.</div>'
        : '',
      `</div>\n <div class="sh">Where it went</div>`,
      `<div class="list">`,
      `${row('#635BFF', 'Put aside', 'SIPs, gold, FDs and other investments', b.inv)}`,
      `${row('#0FA3B1', 'Debt repaid', 'Loan principal paid (interest is a cost, not saving)', b.debt)}`,
      `${row('#9AA3B2', 'Kept in the bank', 'Everything else you did not spend', b.kept)}`,
      `</div>\n `,
      sv.length
        ? `<div class="sh">Money put aside</div><div class="list">${sv.map(t => txRow(t)).join('')}</div>`
        : '',
      `\n <p class="hint"`,
      ` style="margin-top:10px">Saved = income − spending. Moving older savings between your own accounts or into a deposit is not new saving.</p>`,
    ].join(''),
  });
};

A.evt = d => {
  const e = JSON.parse(d.e);
  evtSheet(e);
};

function evtSheet(e) {
  sheet({
    title: e.kind,
    body: [
      `<div class="card" style="text-align:center">`,
      `<span class="ib" style="--c:var(--acc);margin:0 auto 8px;width:52px;height:52px;border-radius:14px">${ic(e.ic)}</span>`,
      `<div style="font-weight:600;font-size:17px">${esc(e.name)}</div>`,
      `<div class="big num" style="margin:6px 0">${e.amt ? M(e.amt) : '—'}</div>`,
      `<div class="sub">`,
      `${dlab(e.d)} · `,
      e.paid ? 'Paid' : ddiff(TD, e.d) >= 0 ? 'Due in ' + ddiff(TD, e.d) + ' days' : 'Overdue',
      `</div>`,
      `</div>\n \n `,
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
      `\n `,
    ].join(''),
  });
}

/* reminders are in-app only: nothing to schedule */
A.hmk = d => {
  const c = agg();
  const k = addM(HMK && c.by[HMK] ? HMK : CURM, +d.d);
  if (k > CURM || k < S.start) return;
  HMK = k == CURM ? null : k;
  rr();
};
