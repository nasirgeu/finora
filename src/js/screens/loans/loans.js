/**
 * Loans
 *
 * Loan list, loan detail with schedule and prepayment simulator.
 */

SC.loans = () => {
  const L = S.loans.map(l => ({ ...l, ...loanInfo(l) }));
  return {
    title: 'Loans',
    right: `<button class="nbtn" data-act="addLoan" aria-label="Add loan">${ic('plus')}</button>`,
    body: [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Total outstanding</div>`,
      `<div class="v ${sum(L, l => l.out) > 0 ? 'neg' : ''}">`,
      `${M(sum(L, l => l.out))}`,
      `</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Monthly EMIs</div>`,
      `<div class="v">`,
      `${M(
        sum(
          L.filter(l => l.out > 0),
          l => l.emi
        )
      )}`,
      `</div>`,
      `</div>`,
      `</div>`,
      `<div style="height:12px">`,
      `</div>\n `,
      L.length ? '' : empty('landmark', 'No loans', 'Add a loan to track EMIs and interest.'),
      L.map(l =>
        [
          `<div class="card tap" ${gp('loan', { id: l.id })}>`,
          `<div class="flex">`,
          `<span class="ib" style="--c:var(--acc)">`,
          ic(
            l.type.startsWith('Car')
              ? 'car'
              : l.type.startsWith('Home')
                ? 'house'
                : l.type.startsWith('Bike')
                  ? 'bike'
                  : 'landmark'
          ),
          `</span>`,
          `<div class="grow">`,
          `<b>${esc(l.name)}</b>`,
          `<div class="small sub">`,
          `${esc(l.lender)} · ${l.rate}% · EMI ${M(l.emi)}`,
          `</div>`,
          `</div>`,
          ic('chevron-right', 'chev'),
          `</div>`,
          `<div class="flex small" style="justify-content:space-between;margin:12px 0 5px">`,
          `<span>`,
          `${MS(l.out)} left</span>`,
          `<span class="sub">`,
          `${l.paid}/${l.sc.length} EMIs paid</span>`,
          `</div>`,
          bar(l.pct, '#8C6A3B'),
          `<div class="tiny sub" style="margin-top:5px">`,
          l.next
            ? l.overdue
              ? '<span class="neg">EMI overdue since ' + dlab(l.next.date) + '</span>'
              : 'Next EMI ' + dlab(l.next.date)
            : 'Closed',
          ` · ${l.left} months to go · ends ${mlab(mkOf(l.end))}`,
          `</div>`,
          `</div>`,
        ].join('')
      ).join(''),
    ].join(''),
  };
};

SC.loan = p => {
  if (!byId(S.loans, p.id))
    return { title: 'Loan', body: empty('landmark', 'This loan no longer exists') };
  const l = byId(S.loans, p.id);
  const li2 = loanInfo(l);
  const yrs = {};
  li2.sc.forEach(s => {
    const y = s.date.slice(0, 4);
    yrs[y] = yrs[y] || { y, prin: 0, int: 0, bal: 0, n: 0, past: s.date <= TD };
    yrs[y].prin += s.prin;
    yrs[y].int += s.int;
    yrs[y].bal = s.bal;
    yrs[y].n++;
  });
  return {
    title: l.name,
    right: [
      `<button class="lnk" style="font-size:17px;padding:8px" data-act="editLoan" data-id="${l.id}">Edit</button>`,
    ].join(''),
    sub: esc(l.lender) + ' · ' + l.type,
    body: [
      `<div class="card flex" style="gap:14px">`,
      ring(li2.pct, 84, '#8C6A3B', 9),
      `<div class="grow">`,
      `<div class="tiny sub">Outstanding principal</div>`,
      `<div class="mid2 num neg">${M(li2.out)}</div>`,
      `<div class="small sub">of ${M(l.P)} · ${li2.left} EMIs left</div>`,
      `</div>`,
      `</div>\n `,
      li2.overdue
        ? note(
            'EMI of ' +
              M(l.emi, { show: true }) +
              ' due on ' +
              dlab(li2.next.date) +
              ' isn’t recorded yet. Record it once it’s paid so the balance stays right.',
            'triangle-alert'
          )
        : '',
      `\n <div class="g2">`,
      `<div class="stat">`,
      `<div class="l">EMI · on the ${+l.first.slice(8)}${th(+l.first.slice(8))}`,
      `</div>`,
      `<div class="v">${M(l.emi)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Interest rate</div>`,
      `<div class="v">`,
      `${l.rate}%</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Next EMI</div>`,
      `<div class="v">${li2.next ? dshort(li2.next.date) : '—'}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Tenure</div>`,
      `<div class="v">`,
      `${l.n} months · ${li2.left} left</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Started</div>`,
      `<div class="v">${dlab(l.disb || l.first)}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Ends</div>`,
      `<div class="v">${mlab(mkOf(li2.end))}</div>`,
      `</div>`,
      `</div>\n <div class="g2" style="margin-top:12px">`,
      `<button class="btn" data-act="payEmi" data-id="${l.id}" `,
      li2.out <= 0 ? 'disabled style="opacity:.4"' : '',
      `>`,
      `${ic('check')}Record EMI</button>`,
      `<button class="btn sec" data-act="prepayRec" data-id="${l.id}" `,
      li2.out <= 0 ? 'disabled style="opacity:.4"' : '',
      `>`,
      `${ic('hand-coins')}Prepayment</button>`,
      `</div>\n <button class="btn sec" style="margin-top:8px" data-act="loanCharge" data-id="${l.id}">`,
      `${ic('receipt')}Fees, stamp duty or GST</button>\n <p class="hint" style="margin-top:8px">The outstanding balance comes from the EMIs and prepayments you record — each one reduces it, splitting interest and principal.</p>\n <div class="sh">Principal vs interest paid</div>`,
      `<div class="card">`,
      stackBar([
        { label: 'Principal paid', val: li2.prinPaid, col: '#635BFF' },
        { label: 'Interest paid', val: li2.intPaid, col: '#E0673A' },
        { label: 'Principal left', val: li2.out, col: 'var(--fill)' },
      ]),
      `<div class="row small" style="margin-top:8px">`,
      `<span>Total interest over the loan</span>`,
      `<b class="num">${M(li2.totInt)}</b>`,
      `</div>`,
      `<div class="row small">`,
      `<span>Interest paid so far</span>`,
      `<b class="num">${M(li2.intPaid)}</b>`,
      `</div>`,
      `</div>\n <div class="sh">Outstanding balance</div>`,
      `<div class="card">`,
      cLine({
        labels: li2.sc.map(s => mlab(mkOf(s.date))),
        series: [{ name: 'Balance', col: '#8C6A3B', vals: li2.sc.map(s => s.bal), area: true }],
        h: 120,
      }),
      `</div>\n <div class="sh">Early repayment calculator</div>`,
      `<div class="card">`,
      `<div class="flex">`,
      `<input class="inp box grow" id="pre" type="number" inputmode="numeric" value="50000"`,
      ` data-in="prepay" aria-label="Prepayment amount">`,
      `<select class="inp box" id="prm" data-ch="prepay" style="width:140px;text-align:left">`,
      `<option value="t">Reduce tenure</option>`,
      `<option value="e">Reduce EMI</option>`,
      `</select>`,
      `</div>`,
      `<div id="preo" style="margin-top:10px">`,
      `</div>`,
      `</div>\n <div class="sh">Amortization schedule · paid and projected</div>`,
      `<div class="card" style="padding:8px 12px">`,
      `<table class="tb">`,
      `<thead>`,
      `<tr>`,
      `<th>Year</th>`,
      `<th>EMIs</th>`,
      `<th>Principal</th>`,
      `<th>Interest</th>`,
      `<th>Balance</th>`,
      `</tr>`,
      `</thead>`,
      `<tbody>`,
      Object.values(yrs)
        .map(y =>
          [
            `<tr style="${y.past ? '' : 'color:var(--sub)'}">`,
            `<td>${y.y}</td>`,
            `<td>${y.n}</td>`,
            `<td>${MS(y.prin)}</td>`,
            `<td>${MS(y.int)}</td>`,
            `<td>${MS(y.bal)}</td>`,
            `</tr>`,
          ].join('')
        )
        .join(''),
      `</tbody>`,
      `</table>`,
      `</div>\n <button class="btn plain" data-act="loanMonths" data-id="${l.id}">Show every EMI</button>`,
    ].join(''),
    mount() {
      I.prepay();
    },
  };
};

I.prepay = () => {
  const p = topOf().p;
  const l = byId(S.loans, p.id);
  const li2 = loanInfo(l);
  const x = +document.getElementById('pre').value || 0;
  const mode = document.getElementById('prm').value;
  const o = document.getElementById('preo');
  if (x <= 0 || x >= li2.out) {
    o.innerHTML = `<div class="err">Enter an amount between ₹1 and ${M(li2.out, { show: true })}.</div>`;
    return;
  }
  const r = l.rate / 1200;
  const B = li2.out - x;
  const remInt = sum(li2.proj, s => s.int);
  if (mode == 't') {
    let n = 0;
    let b = B;
    let it = 0;
    while (b > 0.5 && n < 600) {
      const i = b * r;
      it += i;
      b -= Math.min(b, l.emi - i);
      n++;
    }
    o.innerHTML = [
      `<div class="row">`,
      `<span>New tenure</span>`,
      `<b>`,
      `${n} months (${li2.left - n} fewer)</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>Interest saved</span>`,
      `<b class="pos num">${M(remInt - it, { show: true })}</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>Loan closes</span>`,
      `<b>${mlong(addM(CURM, n))}</b>`,
      `</div>`,
    ].join('');
  } else {
    const e = (B * r * (1 + r) ** li2.left) / ((1 + r) ** li2.left - 1);
    const it = e * li2.left - B;
    o.innerHTML = [
      `<div class="row">`,
      `<span>New EMI</span>`,
      `<b class="num">`,
      `${M(e, { show: true })} (−${M(l.emi - e, { show: true })})</b>`,
      `</div>`,
      `<div class="row">`,
      `<span>Interest saved</span>`,
      `<b class="pos num">${M(remInt - it, { show: true })}</b>`,
      `</div>`,
    ].join('');
  }
  o.innerHTML += [
    `<p class="tiny sub"`,
    ` style="margin:6px 0 0">Check your lender’s prepayment charges. Floating-rate loans to individuals usually have none.</p>`,
  ].join('');
};

A.loanMonths = d => {
  const l = byId(S.loans, d.id);
  const sc = loanInfo(l).sc;
  sheet({
    title: 'EMI schedule',
    body: [
      `<table class="tb">`,
      `<thead>`,
      `<tr>`,
      `<th>#</th>`,
      `<th>Date</th>`,
      `<th>Principal</th>`,
      `<th>Interest</th>`,
      `<th>Balance</th>`,
      `</tr>`,
      `</thead>`,
      `<tbody>`,
      sc
        .map(s =>
          [
            `<tr style="${s.date <= TD ? '' : 'color:var(--sub)'}">`,
            `<td>${s.i}</td>`,
            `<td>`,
            `${dshort(s.date)} ${s.date.slice(2, 4)}`,
            `</td>`,
            `<td>${fmtN(s.prin)}</td>`,
            `<td>${fmtN(s.int)}</td>`,
            `<td>${fmtN(s.bal)}</td>`,
            `</tr>`,
          ].join('')
        )
        .join(''),
      `</tbody>`,
      `</table>`,
    ].join(''),
  });
};

function loanForm(x) {
  const isNew = !x;
  x = x || {
    name: '',
    lender: '',
    type: 'Personal loan',
    P: '',
    rate: 10.5,
    n: 36,
    first: nextDate(5),
  };
  sheet({
    title: isNew ? 'Add loan' : 'Edit loan',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Type</span>`,
      `<select id="lt">`,
      ['Personal loan', 'Car loan', 'Bike loan', 'Home loan', 'Credit card EMI']
        .map(t => `<option ${t == x.type ? 'selected' : ''}>${t}</option>`)
        .join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Name</span>`,
      `<input id="ln" value="${esc(x.name)}" placeholder="Bike loan">`,
      `</label>`,
      `<label>`,
      `<span>Lender</span>`,
      `<input id="ll" value="${esc(x.lender)}">`,
      `</label>`,
      `<label>`,
      `<span>Loan amount ₹</span>`,
      `<input id="lp" type="number" value="${x.P}">`,
      `</label>`,
      `<label>`,
      `<span>Rate % p.a.</span>`,
      `<input id="lr" type="number" step="0.05" value="${x.rate}">`,
      `</label>`,
      `<label>`,
      `<span>Tenure (months)</span>`,
      `<input id="lnn" type="number" value="${x.n}">`,
      `</label>`,
      `<label>`,
      `<span>Loan start</span>`,
      `<input id="ld" type="date" value="`,
      `${x.disb || addM(mkOf(x.first), -1) + x.first.slice(7)}`,
      `">`,
      `</label>`,
      `<label>`,
      `<span>First EMI</span>`,
      `<input id="lf" type="date" value="${x.first}">`,
      `</label>`,
      isNew
        ? '<label><span>Record past EMIs</span><span class="grow"></span><span class="tg"><input type="checkbox" id="lbk" checked><i></i></span></label>'
        : '',
      `</div>`,
      `</div>`,
      `<div class="card" id="lemi">`,
      `</div>`,
      isNew
        ? note(
            'If the first EMI is in the past, “Record past EMIs” adds them as paid expenses from your main bank account so the outstanding balance is right. Turn it off if you’ll import them from statements.',
            'info'
          )
        : `<button class="btn danger" data-act="delLoan" data-id="${x.id}">Delete loan</button>`,
    ].join(''),
    mount(sb) {
      const u = () => {
        const P = +fv(sb, '#lp');
        const r = +fv(sb, '#lr');
        const n = +fv(sb, '#lnn');
        sb.querySelector('#lemi').innerHTML =
          P > 0 && n > 0
            ? [
                `<div class="row">`,
                `<span>EMI</span>`,
                `<b class="num">${M(emiOf(P, r, n), { show: true })}</b>`,
                `</div>`,
                `<div class="row">`,
                `<span>Total interest</span>`,
                `<b class="num">${M(emiOf(P, r, n) * n - P, { show: true })}</b>`,
                `</div>`,
              ].join('')
            : '<span class="sub small">Enter amount and tenure to see the EMI.</span>';
      };
      sb.addEventListener('input', u);
      u();
    },
    onOk(sb) {
      const o = {
        type: fv(sb, '#lt'),
        name: fv(sb, '#ln') || fv(sb, '#lt'),
        lender: fv(sb, '#ll'),
        P: +fv(sb, '#lp'),
        rate: +fv(sb, '#lr'),
        n: +fv(sb, '#lnn'),
        first: fv(sb, '#lf'),
        acct: defAcct(),
      };
      if (!o.lender) return ferr(sb, 'Enter the lender.');
      if (!(o.P > 0)) return ferr(sb, 'Enter the loan amount.');
      if (!(o.n > 0 && o.n <= 360)) return ferr(sb, 'Tenure must be 1–360 months.');
      if (!(o.rate >= 0 && o.rate < 40)) return ferr(sb, 'Enter a valid interest rate.');
      o.disb = fv(sb, '#ld') || o.first;
      o.emi = emiOf(o.P, o.rate, o.n);
      if (isNew) {
        const nl = { id: uid('l'), ...o };
        S.loans.push(nl);
        if (sb.querySelector('#lbk') && sb.querySelector('#lbk').checked) {
          let k = 0;
          sched(nl)
            .filter(x => x.date <= TD)
            .forEach(x => {
              const t = {
                id: uid('t'),
                type: 'expense',
                amt: x.emi,
                mer: nl.name + ' EMI · ' + nl.lender,
                cat: 'EMI',
                sub: '',
                acct: nl.acct,
                to: '',
                method: 'Bank transfer',
                date: x.date,
                time: '07:30',
                tags: [],
                note: 'Backfilled when the loan was added',
                ref: '',
                src: 'manual',
                loan: nl.id,
              };
              t.fp = fpOf(t) + '#' + nl.id + k++;
              S.txns.push(t);
            });
          S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
        }
      }
      if (!isNew) Object.assign(byId(S.loans, x.id), o);
      audit(isNew ? 'Added loan' : 'Edited loan', o.name);
      save();
      rr();
      toast('Loan saved · EMI ' + M(o.emi, { show: true }));
    },
  });
}

A.addLoan = () => {
  if (SHEETS.length) closeSheet();
  loanForm();
};

A.editLoan = d => loanForm(byId(S.loans, d.id));

A.delLoan = async d => {
  if (!(await ask('Delete loan?', 'Its EMI transactions stay in your history.', 'Delete', true)))
    return;
  S.loans = S.loans.filter(l => l.id != d.id);
  save();
  closeSheet();
  back();
  toast('Loan deleted');
};
