/**
 * Mutual funds
 *
 * Fund list, fund detail, manual NAV update and CAS import (demo only).
 */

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
    body: [
      `<div class="card">`,
      `<div class="flex" style="justify-content:space-between">`,
      `<div>`,
      `<div class="tiny sub">Current value</div>`,
      `<div class="big num">${M(m.val)}</div>`,
      `</div>`,
      ring(clamp(m.ret, 0, 100), 58, 'var(--pos)', 6, PS(m.ret, 0)),
      `</div>\n <div class="g3" style="margin-top:10px">`,
      `<div>`,
      `<div class="tiny sub">Invested</div>`,
      `<div class="num" style="font-weight:600">${MS(m.inv)}</div>`,
      `</div>`,
      `<div>`,
      `<div class="tiny sub">Gain</div>`,
      `<div class="num pos" style="font-weight:600">${MS(m.gain, { plus: true })}</div>`,
      `</div>`,
      `<div>`,
      `<div class="tiny sub">XIRR</div>`,
      `<div class="num pos" style="font-weight:600">${P(m.xirr)}</div>`,
      `</div>`,
      `</div>\n <div class="tiny sub" style="margin-top:10px">`,
      `${ic('clock', '')} `,
      isDemo()
        ? 'Valuation refreshed ' + esc(S.mf.navAt) + ' · daily refresh simulated, not live'
        : S.mf.navDate
          ? 'NAVs as of ' + dlab(S.mf.navDate) + ' · entered by you'
          : 'NAVs not updated yet · tap the pencil to enter today’s NAVs',
      `</div>`,
      `</div>\n `,
      items.length
        ? [
            `<div class="card">`,
            `<div class="small" style="font-weight:600;margin-bottom:8px">Allocation by fund type</div>`,
            stackBar(items),
            `</div>`,
          ].join('')
        : '',
      `\n <div class="sh">Your funds</div>`,
      `<div class="list">`,
      m.fs
        .map(f =>
          li({
            icon: ibd('chart-line', f.col),
            t1: esc(f.name),
            t2: f.cat + ' · ' + f.units.toFixed(3) + ' units',
            rt: `<span class="num">${MS(f.val)}</span>`,
            rt2: `<span class="${f.gain >= 0 ? 'pos' : 'neg'}">${PS(f.ret)}</span>`,
            go: 'fund',
            p: { id: f.id },
          })
        )
        .join(''),
      `</div>\n <div class="list">`,
      li({
        icon: ibx('plus'),
        t1: 'Add your own fund',
        t2: 'Enter units, amount invested and today’s NAV from Groww',
        act: 'addFund',
        chev: 1,
      }),
      `</div>\n <div class="sh">`,
      `<span>SIPs</span>`,
      `<a data-act="addSip">Add SIP</a>`,
      `</div>`,
      `<div class="list">`,
      S.sips
        .map(s => {
          const f = byId(FUNDDEF, s.fund);
          return li({
            icon: ibx('calendar-clock', s.on ? '#635BFF' : '#8E8E93'),
            t1: esc(f.name),
            t2:
              s.freq +
              ' on ' +
              s.day +
              th(s.day) +
              ' · next ' +
              (s.on ? relDay(nextDate(s.day)) : 'paused'),
            rt: M(s.amt),
            act: 'editSip',
            ds: `data-id="${s.id}"`,
            chev: 1,
          });
        })
        .join(''),
      `</div>\n <div class="list" ${isDemo() ? '' : 'style="display:none"'}>`,
      li({
        icon: ibx('file-up', '#0FA3B1'),
        t1: 'Import CAS or Groww statement',
        t2:
          S.mf.lastCas && S.mf.lastCas != '—'
            ? 'Last import ' + dlab(S.mf.lastCas) + ' · units since then are estimates'
            : 'Not imported yet',
        act: 'casImport',
        chev: 1,
      }),
      `</div>\n `,
      note(
        isDemo()
          ? 'Groww has no public API for your holdings. The iPhone app reads units from the CAMS/KFintech CAS PDF you request, and fetches daily NAVs from AMFI. Here NAVs are simulated.'
          : 'Groww has no public API for your holdings, and Finora never fetches prices, so nothing leaves your phone. Enter your units and today’s NAV from Groww, and update the NAVs whenever you want fresh values.',
        'info'
      ),
    ].join(''),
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
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      fs
        .map(f =>
          [
            `<label>`,
            `<span>${esc(f.name)}</span>`,
            `<input data-nv="${f.id}" type="number" step="0.0001" inputmode="decimal" value="${S.mf.nav[f.id] || ''}">`,
            `</label>`,
          ].join('')
        )
        .join(''),
      `<label>`,
      `<span>NAV as of</span>`,
      `<input id="nvd" type="date" value="${TD}" max="${TD}">`,
      `</label>`,
      `</div>`,
      `</div>`,
      `<p`,
      ` class="hint">Enter each fund’s latest NAV from Groww. Finora uses exactly what you enter and never fetches prices.</p>`,
    ].join(''),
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

A.casImport = () => {
  sheet({
    title: 'Import CAS',
    body: [
      `<div class="drop" data-act="casRun">`,
      ic('file-text'),
      `<div style="font-weight:600;color:var(--ink);margin-top:6px">CAS_${CURM.replace('-', '')}_CAMS.pdf</div>`,
      `<div class="small">Sample statement · password-protected</div>`,
      `</div>`,
      `<p class="hint"`,
      ` style="margin-top:12px">Request a CAS from CAMS or MF Central; you set its password. Finora matches each fund by name, replaces estimated SIP units with exact units and adds any lump sums or redemptions it finds.</p>`,
      `<button class="btn" data-act="casRun">`,
      `${ic('file-up')} Import sample CAS</button>`,
    ].join(''),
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
  const ks = agg().keys.filter(k => k >= mkOf(f.lots[0]?.date || CURM));
  const valS = ks.map(k => {
    const h = fundHold(p.id, k == CURM ? undefined : dayK(k, 28));
    return Math.round(h.val);
  });
  const invS = ks.map(k =>
    sum(
      f.lots.filter(l => mkOf(l.date) <= k),
      l => l.amt
    )
  );
  return {
    title: f.name,
    large: false,
    body: [
      `<div style="padding:6px 2px 12px">`,
      `<div style="font-weight:700;font-size:20px;letter-spacing:-.01em">${esc(f.name)}</div>`,
      `<div class="sub small">`,
      `${esc(f.amc)} · ${f.plan} · ${f.cat}`,
      `</div>`,
      `</div>\n <div class="card">`,
      `<div class="tiny sub">Current value</div>`,
      `<div class="big num">${M(f.val)}</div>`,
      `<div class="small ${f.gain >= 0 ? 'pos' : 'neg'}">`,
      `${MS(f.gain, { plus: true })} (${PS(f.ret)}) · XIRR ${P(f.xirr)}`,
      `</div>`,
      `<div style="margin-top:10px">`,
      cLine({
        labels: ks.map(mlab),
        series: [
          { name: 'Value', col: f.col, vals: valS, area: true },
          { name: 'Invested', col: 'var(--sub)', vals: invS, dash: true, w: 1.5 },
        ],
        h: 140,
      }),
      `</div>`,
      `</div>\n <div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Units</div>`,
      `<div class="v">${f.units.toFixed(3)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Invested</div>`,
      `<div class="v">${M(f.inv)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Average NAV</div>`,
      `<div class="v">₹${f.avg.toFixed(2)}`,
      `</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Current NAV</div>`,
      `<div class="v">₹${f.nav.toFixed(2)}`,
      `</div>`,
      `</div>`,
      `</div>\n `,
      f.custom
        ? [
            `<div class="list">`,
            li({
              icon: ibx('pencil'),
              t1: 'Edit fund or update NAV',
              t2: 'NAV is entered by hand',
              act: 'editFund',
              ds: `data-id="${f.id}"`,
              chev: 1,
            }),
            `</div>`,
          ].join('')
        : '',
      `\n `,
      sip
        ? [
            `<div class="sh">SIP</div>`,
            `<div class="list">`,
            li({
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
            }),
            `</div>`,
          ].join('')
        : '',
      `\n <div class="sh">`,
      `<span>Purchases</span>`,
      `<span>${f.lots.length}</span>`,
      `</div>`,
      `<div class="card" style="padding:8px 12px">`,
      `<table class="tb">`,
      `<thead>`,
      `<tr>`,
      `<th>Date</th>`,
      `<th>Amount</th>`,
      `<th>NAV</th>`,
      `<th>Units</th>`,
      `</tr>`,
      `</thead>`,
      `<tbody>`,
      f.lots
        .slice()
        .reverse()
        .slice(0, 24)
        .map(l =>
          [
            `<tr>`,
            `<td>`,
            `${dshort(l.date)} ${l.date.slice(2, 4)}`,
            `</td>`,
            `<td>${M(l.amt)}</td>`,
            `<td>${l.nav.toFixed(2)}</td>`,
            `<td>${l.units.toFixed(3)}</td>`,
            `</tr>`,
          ].join('')
        )
        .join(''),
      `</tbody>`,
      `</table>`,
      f.lots.length > 24
        ? `<div class="tiny sub" style="padding:6px 0">Showing latest 24 of ${f.lots.length}</div>`
        : '',
      `</div>`,
    ].join(''),
  };
};
