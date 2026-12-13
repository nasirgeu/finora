/**
 * Fixed deposits
 *
 * FD list, calculator and the form that records money leaving the bank.
 */

SC.fd = () => {
  const f = fdAll();
  const banks = {};
  f.h.forEach(x => (banks[x.bank] = (banks[x.bank] || 0) + x.val));
  return {
    title: 'Fixed deposits',
    right: `<button class="nbtn" data-act="addFd" aria-label="Add FD">${ic('plus')}</button>`,
    body: [
      f.h.length
        ? [
            `<div class="card">`,
            `<div class="g2">`,
            `<div>`,
            `<div class="tiny sub">Current value</div>`,
            `<div class="big num">${M(f.val)}</div>`,
            `</div>`,
            `<div style="text-align:right">`,
            `<div class="tiny sub">Principal</div>`,
            `<div class="mid2 num">${M(f.inv)}</div>`,
            `<div class="small pos">`,
            `${MS(f.val - f.inv, { plus: true })} interest so far</div>`,
            `</div>`,
            `</div>`,
            `<div style="margin-top:12px">`,
            stackBar(
              Object.entries(banks).map(([b, v], i) => ({ label: b, val: v, col: PAL[i + 2] }))
            ),
            `</div>`,
            `</div>\n <div class="sh">Maturity calendar</div>`,
            `<div class="list">`,
            f.h
              .slice()
              .sort((a, b) => a.mat.localeCompare(b.mat))
              .map(x =>
                li({
                  icon: ibx('piggy-bank', '#3E9B5B'),
                  t1:
                    esc(x.bank) +
                    ' · ' +
                    x.rate +
                    '% · ' +
                    (x.months / 12).toFixed(1).replace('.0', '') +
                    ' yrs',
                  t2:
                    (x.left >= 0
                      ? 'Matures ' + dlab(x.mat) + ' · in ' + x.left + ' days'
                      : 'Matured ' + dlab(x.mat)) +
                    ' · ' +
                    x.type +
                    (x.remind ? ' · reminder on' : ''),
                  rt: `<span class="num">${M(x.val)}</span>`,
                  rt2: '→ ' + M(x.matAmt),
                  act: 'editFd',
                  ds: `data-id="${x.id}"`,
                })
              )
              .join(''),
            `</div>`,
          ].join('')
        : empty(
            'piggy-bank',
            'No fixed deposits yet',
            'Add an FD to track its maturity date and value.'
          ) + `<button class="btn" data-act="addFd">${ic('plus')} Add a fixed deposit</button>`,
      `\n <div class="sh">Interest calculator</div>`,
      `<div class="card">`,
      `<div class="g3">`,
      `<input class="inp box" id="cp" type="number" value="100000" aria-label="Principal"`,
      ` data-in="fdc">`,
      `<input class="inp box" id="cr" type="number" step="0.05" value="7.1" aria-label="Rate %"`,
      ` data-in="fdc">`,
      `<input class="inp box" id="cm" type="number" value="36" aria-label="Months" data-in="fdc">`,
      `</div>`,
      `<div class="tiny sub" style="display:flex;justify-content:space-around;margin-top:4px">`,
      `<span>Principal ₹</span>`,
      `<span>Rate %</span>`,
      `<span>Months</span>`,
      `</div>`,
      `<div id="fdout" style="margin-top:10px">`,
      `</div>`,
      `</div>\n <p`,
      ` class="hint">Values use quarterly compounding (cumulative FDs). Interest is taxable at your slab rate; banks deduct TDS above the threshold.</p>`,
    ].join(''),
    mount(el) {
      I.fdc();
    },
  };
};

I.fdc = () => {
  const p = +document.getElementById('cp').value;
  const r = +document.getElementById('cr').value;
  const m = +document.getElementById('cm').value;
  const o = document.getElementById('fdout');
  if (!(p > 0 && r > 0 && m > 0)) {
    o.innerHTML = '<div class="err">Enter principal, rate and months.</div>';
    return;
  }
  const mat = p * (1 + r / 400) ** ((4 * m) / 12);
  o.innerHTML = [
    `<div class="row">`,
    `<span>Maturity amount</span>`,
    `<b class="num">${M(mat, { show: true })}</b>`,
    `</div>`,
    `<div class="row">`,
    `<span>Interest earned</span>`,
    `<b class="num pos">${M(mat - p, { show: true })}</b>`,
    `</div>`,
    `<div class="row">`,
    `<span>Effective annual yield</span>`,
    `<b>${P(((1 + r / 400) ** 4 - 1) * 100, 2)}</b>`,
    `</div>`,
  ].join('');
};

function fdForm(x) {
  const isNew = !x;
  x = x || {
    bank: '',
    P: '',
    rate: 7,
    start: TD,
    months: 12,
    comp: 4,
    type: 'Cumulative',
    acct: defAcct(),
  };
  sheet({
    title: isNew ? 'Add fixed deposit' : 'Edit fixed deposit',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Bank</span>`,
      `<input id="fb" value="${esc(x.bank)}" placeholder="SBI">`,
      `</label>`,
      `<label>`,
      `<span>Principal ₹</span>`,
      `<input id="fp" type="number" value="${x.P}">`,
      `</label>`,
      `<label>`,
      `<span>Rate % p.a.</span>`,
      `<input id="fr" type="number" step="0.05" value="${x.rate}">`,
      `</label>`,
      `<label>`,
      `<span>Start date</span>`,
      `<input id="fs" type="date" value="${x.start}">`,
      `</label>`,
      `<label>`,
      `<span>Tenure (months)</span>`,
      `<input id="fmo" type="number" value="${x.months}">`,
      `</label>`,
      `<label>`,
      `<span>Opened from</span>`,
      `<select id="fac">`,
      S.accounts
        .map(
          a => `<option value="${a.id}" ${a.id == x.acct ? 'selected' : ''}>${esc(a.name)}</option>`
        )
        .join(''),
      `</select>`,
      `</label>`,
      isNew
        ? [
            `<label>`,
            `<span>Record the money leaving this account</span>`,
            `<span class="grow">`,
            `</span>`,
            `<span class="tg">`,
            `<input type="checkbox" id="fdbk" checked>`,
            `<i>`,
            `</i>`,
            `</span>`,
            `</label>`,
          ].join('')
        : '',
      `<label>`,
      `<span>Renewal reminder</span>`,
      `<span class="grow">`,
      `</span>`,
      `<span class="tg">`,
      `<input type="checkbox" id="frm" ${x.remind !== false ? 'checked' : ''}>`,
      `<i>`,
      `</i>`,
      `</span>`,
      `</label>`,
      `<label>`,
      `<span>Interest type</span>`,
      `<select id="fty">`,
      ['Cumulative', 'Quarterly payout', 'Monthly payout']
        .map(t => `<option ${t == x.type ? 'selected' : ''}>${t}</option>`)
        .join(''),
      `</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
      isNew
        ? ''
        : `<button class="btn danger" data-act="delFd" data-id="${x.id}">Delete deposit</button>`,
    ].join(''),
    onOk(sb) {
      const o = {
        bank: fv(sb, '#fb'),
        P: +fv(sb, '#fp'),
        rate: +fv(sb, '#fr'),
        start: fv(sb, '#fs'),
        months: +fv(sb, '#fmo'),
        type: fv(sb, '#fty'),
        comp: 4,
        acct: fv(sb, '#fac') || defAcct(),
        remind: sb.querySelector('#frm').checked,
      };
      if (!o.bank) return ferr(sb, 'Enter the bank name.');
      if (!(o.P > 0)) return ferr(sb, 'Enter the principal.');
      if (!(o.rate > 0 && o.rate < 20)) return ferr(sb, 'Enter a rate between 0 and 20%.');
      if (!(o.months > 0)) return ferr(sb, 'Enter the tenure in months.');
      if (isNew) {
        const nf = { id: uid('f'), ...o };
        S.fds.push(nf);
        const bk = sb.querySelector('#fdbk');
        if (bk && bk.checked && byId(S.accounts, o.acct)) {
          const t = {
            id: uid('t'),
            type: 'transfer',
            amt: Math.round(o.P),
            mer: o.bank + ' fixed deposit',
            cat: 'Investment',
            sub: '',
            acct: o.acct,
            to: 'fd:' + nf.id,
            method: 'Bank transfer',
            date: o.start,
            time: '09:00',
            tags: [],
            note: '',
            ref: '',
            src: 'manual',
          };
          t.fp = fpOf(t);
          S.txns.push(t);
          S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
        }
      } else Object.assign(byId(S.fds, x.id), o);
      audit(isNew ? 'Added FD' : 'Edited FD', o.bank + ' ' + o.P);
      save();
      rr();
      toast('Deposit saved · matures ' + dlab(fdMat(o)));
    },
  });
}

A.addFd = () => {
  if (SHEETS.length) closeSheet();
  fdForm();
};

A.editFd = d => fdForm(byId(S.fds, d.id));

A.delFd = async d => {
  if (!(await ask('Delete deposit?', 'It will be removed from your net worth.', 'Delete', true)))
    return;
  S.fds = S.fds.filter(f => f.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Deposit deleted');
};
