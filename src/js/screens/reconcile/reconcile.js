/**
 * Reconciliation
 *
 * Match statement rows to existing transactions (demo only).
 */

let RC = {};

/** True when a statement row and a saved entry are the same: same fingerprint, or same amount, date and merchant. */
function reconcileSame(s, t) {
  return t.fp == s.fp || (t.amt == s.amt && t.date == s.date && normMer(t.mer) == normMer(s.mer));
}

/**
 * Builds the sample statement for a month (the app's own entries with one left out and one
 * extra charge added) and compares it with the app: matched rows, rows missing on either
 * side, duplicates, and both closing balances.
 */
function reconcileCompare(acct, k) {
  const app = S.txns.filter(t => (t.acct == acct || t.to == acct) && mkOf(t.date) == k);
  const eff = t => (t.to == acct ? t.amt : t.type == 'income' ? t.amt : -t.amt);
  const sorted = app.slice().sort((a, b) => a.amt - b.amt);
  const drop = sorted[Math.floor(sorted.length / 2)];
  const extra = { date: dayK(k, 25), mer: 'SMS alert charges', amt: 18, eff: -18 };
  const stmt = app
    .filter(t => t != drop)
    .map(t => ({ date: t.date, mer: t.mer, amt: t.amt, eff: eff(t), ref: t.ref, fp: t.fp }));
  if (!S.txns.some(t => t.acct == acct && t.mer == 'SMS alert charges' && mkOf(t.date) == k))
    stmt.push(extra);
  const fpC = {};
  app.forEach(t => (fpC[t.fp] = (fpC[t.fp] || 0) + 1));
  const dups = app.filter(t => fpC[t.fp] > 1);
  const matched = stmt.filter(s => app.some(t => reconcileSame(s, t)));
  const missApp = stmt.filter(s => !matched.includes(s));
  const missStmt = app.filter(t => !stmt.some(s => reconcileSame(s, t)));
  const appClose = acctBal(acct, dayK(k, 31));
  const stClose = appClose - sum(missStmt, eff) + sum(missApp, s => s.eff);
  return { matched, missApp, missStmt, dups, appClose, stClose };
}

/** Account and month pickers. */
function reconcilePickers(acct, k) {
  const accounts = S.accounts
    .filter(a => a.kind == 'Bank')
    .map(a => `<option value="${a.id}" ${a.id == acct ? 'selected' : ''}>${esc(a.name)}</option>`)
    .join('');
  const months = agg()
    .keys.slice(-12, -1)
    .reverse()
    .map(x => `<option value="${x}" ${x == k ? 'selected' : ''}>${mlong(x)}</option>`)
    .join('');
  return [
    [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Account</span>`,
      `<select data-ch="rcA">${accounts}</select>`,
      `</label>`,
    ].join(''),
    `<label><span>Month</span><select data-ch="rcK">${months}</select></label></div></div>`,
  ].join('');
}

/** Four stat tiles: matched, unmatched and both closing balances. */
function reconcileStats(c) {
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Matched</div>`,
      `<div class="v pos">${c.matched.length}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Unmatched</div>`,
      `<div class="v warn">${c.missApp.length + c.missStmt.length}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Statement closing</div>`,
      `<div class="v">${M(c.stClose)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Finora closing</div>`,
      `<div class="v">${M(c.appClose)}</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Note saying whether the two closing balances agree. */
function reconcileBalanceNote(c) {
  if (Math.round(c.stClose - c.appClose))
    return note(
      `Balance difference of ${M(c.stClose - c.appClose, { show: true })} — explained by the unmatched items below.`,
      'scale'
    );
  return note('Balances match.', 'circle-check');
}

/** A statement row that is missing in Finora, with an Add button (or "Added"). */
function reconcileMissingInApp(s, k, rv) {
  const add = rv[k + s.mer]
    ? '<span class="pill g">Added</span>'
    : [
        `<button class="btn sm sec" data-act="rcAdd" data-m="${esc(s.mer)}" data-a="${s.amt}" data-d="${s.date}" data-t="${s.eff < 0 ? 'expense' : 'income'}">Add</button>`,
      ].join('');
  return li({
    icon: ibx('file-plus', '#a46400'),
    t1: esc(s.mer),
    t2: dshort(s.date) + ' · ' + (s.eff < 0 ? '−' : '+') + M(s.amt, { show: true }),
    rt: add,
  });
}

/** An entry in Finora that is not on the statement, with a Keep button (or "Reviewed"). */
function reconcileMissingOnStatement(t, rv) {
  return li({
    icon: ib(t.cat),
    t1: esc(t.mer),
    t2:
      dshort(t.date) +
      ' · ' +
      M(t.amt, { show: true }) +
      ' · check the date or whether it went through',
    rt: rv[t.id]
      ? '<span class="pill">Reviewed</span>'
      : `<button class="btn sm plain" data-act="rcOk" data-id="${t.id}">Keep</button>`,
    go: 'txn',
    p: { id: t.id },
  });
}

/** The three lists: on the statement only, in Finora only, and possible duplicates. */
function reconcileLists(c, k, rv) {
  const onStatement = c.missApp.length
    ? c.missApp.map(s => reconcileMissingInApp(s, k, rv)).join('')
    : empty('check', 'None');
  const inFinora = c.missStmt.length
    ? c.missStmt.map(t => reconcileMissingOnStatement(t, rv)).join('')
    : empty('check', 'None');
  const dups = c.dups.length
    ? c.dups.map(t => txRow(t)).join('')
    : empty('copy-check', 'No duplicates found');
  return [
    `<div class="sh">On statement, missing in Finora</div><div class="list">${onStatement}</div>`,
    `<div class="sh">In Finora, not on statement</div><div class="list">${inFinora}</div>`,
    `<div class="sh">Possible duplicates in Finora</div><div class="list">${dups}</div>`,
  ];
}

SC.reconcile = p => {
  const acct = RC.acct || p.acct || defAcct();
  const k = RC.k || addM(CURM, -1);
  RC.acct = acct;
  RC.k = k;
  const c = reconcileCompare(acct, k);
  const rv = S.recon || {};
  return {
    title: 'Reconcile',
    sub: '<span class="demo">Sample bank statement</span> Finora never changes records without your tap.',
    // The parts are joined with a newline and a space, exactly as the old single template did.
    body: [
      reconcilePickers(acct, k),
      reconcileStats(c),
      reconcileBalanceNote(c),
      ...reconcileLists(c, k, rv),
      `<button class="btn sec" data-act="rcReport">${ic('file-text')} Reconciliation report</button>`,
    ].join('\n '),
  };
};

I.rcA = el => {
  RC.acct = el.value;
  rr();
};

I.rcK = el => {
  RC.k = el.value;
  rr();
};

A.rcOk = (d, el, e) => {
  e.stopPropagation();
  S.recon = S.recon || {};
  S.recon[d.id] = 1;
  save();
  rr();
  toast('Marked as reviewed');
};

A.rcAdd = async (d, el, e) => {
  e.stopPropagation();
  if (
    !(await ask(
      'Add to Finora?',
      `${esc(d.m)} · ${M(+d.a, { show: true })} on ${dlab(d.d)}`,
      'Add'
    ))
  )
    return;
  const t = {
    id: uid('t'),
    type: d.t,
    amt: +d.a,
    mer: d.m,
    cat: d.t == 'income' ? 'Other income' : 'Miscellaneous',
    acct: RC.acct,
    to: '',
    method: 'Bank transfer',
    date: d.d,
    time: '12:00',
    tags: [],
    note: 'Added during reconciliation',
    ref: '',
    src: 'import',
  };
  t.fp = fpOf(t);
  S.txns.push(t);
  S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  S.recon = S.recon || {};
  S.recon[RC.k + d.m] = 1;
  audit('Reconciliation: added', d.m);
  save();
  rr();
  toast('Added');
};

A.rcReport = () => {
  const b = STAGE.querySelector('.body');
  const rows = [
    ['Finora reconciliation report'],
    ['Account', acctName(RC.acct)],
    ['Month', mlong(RC.k)],
    ...[...b.querySelectorAll('.stat')].map(s => [
      s.querySelector('.l').textContent,
      s.querySelector('.v').textContent,
    ]),
  ];
  saveFile('finora-reconciliation-' + RC.k + '.csv', toCSV(rows), 'text/csv');
};
