/**
 * Mutual funds
 *
 * Fund list, fund detail, manual NAV update and CAS import (demo only).
 */

/** Top of the value card: current value and the return ring. */
function mfValueHead(m) {
  return [
    [
      `<div class="card">`,
      `<div class="flex" style="justify-content:space-between">`,
      `<div>`,
      `<div class="tiny sub">Current value</div>`,
      `<div class="big num">${M(m.val)}</div>`,
      `</div>`,
    ].join(''),
    `${ring(clamp(m.ret, 0, 100), 58, 'var(--pos)', 6, PS(m.ret, 0))}</div>`,
  ].join('');
}

/** Three figures under the value: invested, gain and XIRR. */
function mfValueStats(m) {
  return [
    [
      `<div class="g3" style="margin-top:10px">`,
      `<div>`,
      `<div class="tiny sub">Invested</div>`,
      `<div class="num" style="font-weight:600">${MS(m.inv)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div>`,
      `<div class="tiny sub">Gain</div>`,
      `<div class="num pos" style="font-weight:600">${MS(m.gain, { plus: true })}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div>`,
      `<div class="tiny sub">XIRR</div>`,
      `<div class="num pos" style="font-weight:600">${P(m.xirr)}</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Says when the NAVs were last updated, or that they have not been entered yet. */
function mfNavStatus() {
  if (isDemo())
    return 'Valuation refreshed ' + esc(S.mf.navAt) + ' · daily refresh simulated, not live';
  if (S.mf.navDate) return 'NAVs as of ' + dlab(S.mf.navDate) + ' · entered by you';
  return 'NAVs not updated yet · tap the pencil to enter today’s NAVs';
}

/** Bottom of the value card: the NAV status line. Closes the card. */
function mfValueFoot() {
  return `<div class="tiny sub" style="margin-top:10px">${ic('clock', '')} ${mfNavStatus()}</div></div>`;
}

/** The value card: value and ring, invested / gain / XIRR, NAV status. */
function mfValueCard(m) {
  return [mfValueHead(m), mfValueStats(m), mfValueFoot()].join('\n ');
}

/** Stacked bar of the holdings by fund type (nothing when there are no funds). */
function mfAllocationCard(items) {
  if (!items.length) return '';
  return [
    `<div class="card">`,
    `<div class="small" style="font-weight:600;margin-bottom:8px">Allocation by fund type</div>`,
    stackBar(items),
    `</div>`,
  ].join('');
}

/** One fund row: name, type and units, value and return. */
function mfFundRow(f) {
  return li({
    icon: ibd('chart-line', f.col),
    t1: esc(f.name),
    t2: f.cat + ' · ' + f.units.toFixed(3) + ' units',
    rt: `<span class="num">${MS(f.val)}</span>`,
    rt2: `<span class="${f.gain >= 0 ? 'pos' : 'neg'}">${PS(f.ret)}</span>`,
    go: 'fund',
    p: { id: f.id },
  });
}

/** The "Your funds" heading and list. */
function mfFundsList(m) {
  return `<div class="sh">Your funds</div><div class="list">${m.fs.map(mfFundRow).join('')}</div>`;
}

/** The row that opens the form for adding a fund by hand. */
function mfAddFundRow() {
  const row = li({
    icon: ibx('plus'),
    t1: 'Add your own fund',
    t2: 'Enter units, amount invested and today’s NAV from Groww',
    act: 'addFund',
    chev: 1,
  });
  return `<div class="list">${row}</div>`;
}

/** One SIP row: fund, schedule and amount; paused SIPs are greyed out. */
function mfSipRow(s) {
  const f = byId(FUNDDEF, s.fund);
  const next = s.on ? relDay(nextDate(s.day)) : 'paused';
  return li({
    icon: ibx('calendar-clock', s.on ? '#635BFF' : '#8E8E93'),
    t1: esc(f.name),
    t2: s.freq + ' on ' + s.day + th(s.day) + ' · next ' + next,
    rt: M(s.amt),
    act: 'editSip',
    ds: `data-id="${s.id}"`,
    chev: 1,
  });
}

/** The "SIPs" heading with its Add link, and the list of SIPs. */
function mfSipsList() {
  const head = `<div class="sh"><span>SIPs</span><a data-act="addSip">Add SIP</a></div>`;
  return `${head}<div class="list">${S.sips.map(mfSipRow).join('')}</div>`;
}

/** The CAS import row (hidden outside demo mode). */
function mfCasRow() {
  const last =
    S.mf.lastCas && S.mf.lastCas != '—'
      ? 'Last import ' + dlab(S.mf.lastCas) + ' · units since then are estimates'
      : 'Not imported yet';
  const row = li({
    icon: ibx('file-up', '#0FA3B1'),
    t1: 'Import CAS or Groww statement',
    t2: last,
    act: 'casImport',
    chev: 1,
  });
  return `<div class="list" ${isDemo() ? '' : 'style="display:none"'}>${row}</div>`;
}

/** Note explaining where holdings and NAVs come from. */
function mfSourceNote() {
  return note(
    isDemo()
      ? 'Groww has no public API for your holdings. The iPhone app reads units from the CAMS/KFintech CAS PDF you request, and fetches daily NAVs from AMFI. Here NAVs are simulated.'
      : 'Groww has no public API for your holdings, and Finora never fetches prices, so nothing leaves your phone. Enter your units and today’s NAV from Groww, and update the NAVs whenever you want fresh values.',
    'info'
  );
}

SC.mf = () => {
  const m = mfAll();
  const items = m.fs.map(f => ({ label: f.cat, val: f.val, col: f.col }));
  return {
    title: 'Mutual funds',
    sub: isDemo()
      ? 'Your funds · <span class="demo">NAV entered by you</span>'
      : 'Your funds · NAV entered by you',
    right: [
      `<button class="nbtn" data-act="${isDemo() ? 'navRefresh' : 'navUpdate'}" aria-label="Update NAVs">`,
      ic(isDemo() ? 'refresh-cw' : 'pencil'),
      `</button>`,
    ].join(''),
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [
      mfValueCard(m),
      mfAllocationCard(items),
      mfFundsList(m),
      mfAddFundRow(),
      mfSipsList(),
      mfCasRow(),
      mfSourceNote(),
    ].join('\n '),
  };
};

const th = n =>
  n % 10 == 1 && n != 11
    ? 'st'
    : n % 10 == 2 && n != 12
      ? 'nd'
      : n % 10 == 3 && n != 13
        ? 'rd'
        : 'th';

A.navRefresh = () => {
  const before = mfAll().val;
  const R = Math.random;
  FUNDDEF.filter(f => !f.custom).forEach(f => {
    S.mf.nav[f.id] = +(S.mf.nav[f.id] * (1 + (R() + R() + R() - 1.5) * 0.012)).toFixed(4);
  });
  const d = new Date();
  S.mf.navAt = relDay(TD) + ', ' + d.getHours() + ':' + pad(d.getMinutes());
  save();
  rr();
  const ch = mfAll().val - before;
  toast(
    `NAVs refreshed (simulated) · ${ch >= 0 ? '+' : '−'}₹${fmtN(Math.abs(ch))} today`,
    null,
    'refresh-cw'
  );
};

/** Sheet body for entering NAVs: one number field per fund and the "as of" date. */
function navUpdateBody(fs) {
  const fields = fs
    .map(f =>
      [
        `<label>`,
        `<span>${esc(f.name)}</span>`,
        `<input data-nv="${f.id}" type="number" step="0.0001" inputmode="decimal" value="${S.mf.nav[f.id] || ''}">`,
        `</label>`,
      ].join('')
    )
    .join('');
  return [
    `<div class="err" style="display:none"></div><div class="form"><div class="fl">${fields}`,
    [
      `<label>`,
      `<span>NAV as of</span>`,
      `<input id="nvd" type="date" value="${TD}" max="${TD}">`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<p`,
      ` class="hint">Enter each fund’s latest NAV from Groww. Finora uses exactly what you enter and never fetches prices.</p>`,
    ].join(''),
  ].join('');
}

A.navUpdate = () => {
  const fs = fundsVis().filter(
    f => fundHold(f.id).units > 0 || (S.sips || []).some(s => s.fund == f.id)
  );
  if (!fs.length) {
    toast('Add a fund first');
    return;
  }
  sheet({
    title: 'Update NAVs',
    ok: 'Save',
    body: navUpdateBody(fs),
    onOk(sb) {
      const ins = [...sb.querySelectorAll('[data-nv]')];
      if (ins.some(i => i.value !== '' && !(+i.value > 0)))
        return ferr(sb, 'A NAV must be a number above 0.');
      const before = mfAll().val;
      ins.forEach(i => {
        if (i.value !== '') S.mf.nav[i.dataset.nv] = +(+i.value).toFixed(4);
      });
      S.mf.navDate = fv(sb, '#nvd') || TD;
      S.mf.navAt = dlab(S.mf.navDate);
      audit('Updated NAVs', fs.length + ' funds');
      save();
      rr();
      const ch = mfAll().val - before;
      toast('NAVs saved · value ' + (ch >= 0 ? '+' : '−') + '₹' + fmtN(Math.abs(ch)));
    },
  });
};

/** Sheet body for the (demo-only) CAS import: the sample file and what the import does. */
function casImportBody() {
  return [
    [
      `<div class="drop" data-act="casRun">`,
      ic('file-text'),
      `<div style="font-weight:600;color:var(--ink);margin-top:6px">CAS_${CURM.replace('-', '')}_CAMS.pdf</div>`,
    ].join(''),
    `<div class="small">Sample statement · password-protected</div></div>`,
    [
      `<p class="hint"`,
      ` style="margin-top:12px">Request a CAS from CAMS or MF Central; you set its password. Finora matches each fund by name, replaces estimated SIP units with exact units and adds any lump sums or redemptions it finds.</p>`,
    ].join(''),
    `<button class="btn" data-act="casRun">${ic('file-up')} Import sample CAS</button>`,
  ].join('');
}

A.casImport = () => {
  sheet({
    title: 'Import CAS',
    body: casImportBody(),
  });
};

A.casRun = () => {
  const done = S.mf.lastCas == TD;
  closeSheet();
  if (done) {
    ask(
      'Already imported',
      'This CAS (same file fingerprint) was imported today. Nothing new to add.',
      'OK',
      false,
      ''
    );
    return;
  }
  S.mf.lastCas = TD;
  audit('Imported CAS', '3 funds matched; units reconciled');
  save();
  rr();
  toast('CAS imported · 3 funds matched · units now exact', null, 'file-check');
};

/** Fund name and the AMC / plan / category line at the top of the fund page. */
function fundTitleBlock(f) {
  return [
    [
      `<div style="padding:6px 2px 12px">`,
      `<div style="font-weight:700;font-size:20px;letter-spacing:-.01em">${esc(f.name)}</div>`,
    ].join(''),
    `<div class="sub small">${esc(f.amc)} · ${f.plan} · ${f.cat}</div></div>`,
  ].join('');
}

/** Line chart of the fund's value against the amount invested, month by month. */
function fundValueChart(f, id) {
  const ks = agg().keys.filter(k => k >= mkOf(f.lots[0]?.date || CURM));
  const valS = ks.map(k => {
    const h = fundHold(id, k == CURM ? undefined : dayK(k, 28));
    return Math.round(h.val);
  });
  const invS = ks.map(k =>
    sum(
      f.lots.filter(l => mkOf(l.date) <= k),
      l => l.amt
    )
  );
  return cLine({
    labels: ks.map(mlab),
    series: [
      { name: 'Value', col: f.col, vals: valS, area: true },
      { name: 'Invested', col: 'var(--sub)', vals: invS, dash: true, w: 1.5 },
    ],
    h: 140,
  });
}

/** Card with the fund's value, gain, XIRR and the chart. */
function fundValueCard(f, id) {
  return [
    `<div class="card"><div class="tiny sub">Current value</div><div class="big num">${M(f.val)}</div>`,
    [
      `<div class="small ${f.gain >= 0 ? 'pos' : 'neg'}">`,
      `${MS(f.gain, { plus: true })} (${PS(f.ret)}) · XIRR ${P(f.xirr)}`,
      `</div>`,
    ].join(''),
    `<div style="margin-top:10px">${fundValueChart(f, id)}</div></div>`,
  ].join('');
}

/** Four stat tiles: units, invested, average NAV and current NAV. */
function fundStatTiles(f) {
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Units</div>`,
      `<div class="v">${f.units.toFixed(3)}</div>`,
      `</div>`,
    ].join(''),
    `<div class="stat"><div class="l">Invested</div><div class="v">${M(f.inv)}</div></div>`,
    `<div class="stat"><div class="l">Average NAV</div><div class="v">₹${f.avg.toFixed(2)}</div></div>`,
    [
      `<div class="stat">`,
      `<div class="l">Current NAV</div>`,
      `<div class="v">₹${f.nav.toFixed(2)}`,
      `</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** "Edit fund or update NAV" row, shown for funds the owner added by hand. */
function fundEditRow(f) {
  if (!f.custom) return '';
  const row = li({
    icon: ibx('pencil'),
    t1: 'Edit fund or update NAV',
    t2: 'NAV is entered by hand',
    act: 'editFund',
    ds: `data-id="${f.id}"`,
    chev: 1,
  });
  return `<div class="list">${row}</div>`;
}

/** The fund's SIP (amount, date, next debit, account), if it has one. */
function fundSipBlock(sip) {
  if (!sip) return '';
  const row = li({
    icon: ibx('calendar-clock'),
    t1: M(sip.amt) + ' ' + sip.freq.toLowerCase(),
    t2:
      'On the ' +
      sip.day +
      th(sip.day) +
      ' · next ' +
      dlab(nextDate(sip.day)) +
      ' · from ' +
      acctName(sip.acct),
    act: 'editSip',
    ds: `data-id="${sip.id}"`,
    chev: 1,
  });
  return `<div class="sh">SIP</div><div class="list">${row}</div>`;
}

/** One purchase row of the table: date, amount, NAV and units. */
function fundLotRow(l) {
  return [
    `<tr>`,
    `<td>`,
    `${dshort(l.date)} ${l.date.slice(2, 4)}`,
    `</td>`,
    `<td>${M(l.amt)}</td>`,
    `<td>${l.nav.toFixed(2)}</td>`,
    `<td>${l.units.toFixed(3)}</td>`,
    `</tr>`,
  ].join('');
}

/** The "Purchases" table: the latest 24 purchases, newest first. */
function fundPurchasesCard(f) {
  const rows = f.lots.slice().reverse().slice(0, 24).map(fundLotRow).join('');
  const more =
    f.lots.length > 24
      ? `<div class="tiny sub" style="padding:6px 0">Showing latest 24 of ${f.lots.length}</div>`
      : '';
  return [
    [
      `<div class="sh">`,
      `<span>Purchases</span>`,
      `<span>${f.lots.length}</span>`,
      `</div>`,
      `<div class="card" style="padding:8px 12px">`,
    ].join(''),
    `<table class="tb"><thead><tr><th>Date</th><th>Amount</th><th>NAV</th><th>Units</th></tr></thead>`,
    `<tbody>${rows}</tbody></table>${more}</div>`,
  ].join('');
}

SC.fund = p => {
  const f = { ...byId(FUNDDEF, p.id), ...fundHold(p.id) };
  if (!f.lots.length)
    return {
      title: f.name,
      body: empty(
        'chart-line',
        'No units held',
        'Add a SIP or record a purchase to start tracking this fund.'
      ),
    };
  const sip = S.sips.find(s => s.fund == p.id);
  return {
    title: f.name,
    large: false,
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [
      fundTitleBlock(f),
      fundValueCard(f, p.id),
      fundStatTiles(f),
      fundEditRow(f),
      fundSipBlock(sip),
      fundPurchasesCard(f),
    ].join('\n '),
  };
};
