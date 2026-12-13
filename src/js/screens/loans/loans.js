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
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [loanTotals(L), loanListRows(L)].join('\n '),
  };
};

/** Total outstanding and monthly EMIs across all loans, followed by a spacer. */
function loanTotals(L) {
  const monthly = sum(
    L.filter(l => l.out > 0),
    l => l.emi
  );
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Total outstanding</div>`,
      `<div class="v ${sum(L, l => l.out) > 0 ? 'neg' : ''}">`,
      `${M(sum(L, l => l.out))}`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Monthly EMIs</div>`,
      `<div class="v">${M(monthly)}</div>`,
      `</div>`,
      `</div>`,
      `<div style="height:12px">`,
      `</div>`,
    ].join(''),
  ].join('');
}

function loanListRows(L) {
  const emptyState = L.length
    ? ''
    : empty('landmark', 'No loans', 'Add a loan to track EMIs and interest.');
  return emptyState + L.map(loanCard).join('');
}

function loanIcon(l) {
  if (l.type.startsWith('Car')) return 'car';
  if (l.type.startsWith('Home')) return 'house';
  if (l.type.startsWith('Bike')) return 'bike';
  return 'landmark';
}

/** One loan in the list: name, lender and rate, balance left, EMIs paid and the next EMI date. */
function loanCard(l) {
  const nextEmi = l.next
    ? l.overdue
      ? '<span class="neg">EMI overdue since ' + dlab(l.next.date) + '</span>'
      : 'Next EMI ' + dlab(l.next.date)
    : 'Closed';
  return [
    [
      `<div class="card tap" ${gp('loan', { id: l.id })}>`,
      `<div class="flex">`,
      `<span class="ib" style="--c:var(--acc)">${ic(loanIcon(l))}</span>`,
    ].join(''),
    [
      `<div class="grow">`,
      `<b>${esc(l.name)}</b>`,
      `<div class="small sub">`,
      `${esc(l.lender)} · ${l.rate}% · EMI ${M(l.emi)}`,
      `</div>`,
      `</div>`,
      ic('chevron-right', 'chev'),
      `</div>`,
    ].join(''),
    [
      `<div class="flex small" style="justify-content:space-between;margin:12px 0 5px">`,
      `<span>`,
      `${MS(l.out)} left</span>`,
      `<span class="sub">`,
      `${l.paid}/${l.sc.length} EMIs paid</span>`,
      `</div>`,
      bar(l.pct, '#8C6A3B'),
    ].join(''),
    [
      `<div class="tiny sub" style="margin-top:5px">`,
      `${nextEmi} · ${l.left} months to go · ends ${mlab(mkOf(l.end))}`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

SC.loan = p => {
  if (!byId(S.loans, p.id))
    return { title: 'Loan', body: empty('landmark', 'This loan no longer exists') };
  const l = byId(S.loans, p.id);
  const li2 = loanInfo(l);
  return {
    title: l.name,
    right: [
      `<button class="lnk" style="font-size:17px;padding:8px" data-act="editLoan" data-id="${l.id}">Edit</button>`,
    ].join(''),
    sub: esc(l.lender) + ' · ' + l.type,
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [
      loanSummaryCard(l, li2),
      loanOverdueNote(l, li2),
      loanStats(l, li2),
      loanActionButtons(l, li2),
      [
        `<button class="btn sec" style="margin-top:8px" data-act="loanCharge" data-id="${l.id}">`,
        `${ic('receipt')}Fees, stamp duty or GST</button>`,
      ].join(''),
      '<p class="hint" style="margin-top:8px">The outstanding balance comes from the EMIs and prepayments you record — each one reduces it, splitting interest and principal.</p>',
      loanInterestSplit(li2),
      loanBalanceChart(li2),
      loanPrepayCalculator(),
      loanYearlySchedule(li2),
      `<button class="btn plain" data-act="loanMonths" data-id="${l.id}">Show every EMI</button>`,
    ].join('\n '),
    mount() {
      I.prepay();
    },
  };
};

/** Progress ring with the outstanding principal and EMIs left. */
function loanSummaryCard(l, li2) {
  return [
    [
      `<div class="card flex" style="gap:14px">`,
      ring(li2.pct, 84, '#8C6A3B', 9),
      `<div class="grow">`,
      `<div class="tiny sub">Outstanding principal</div>`,
    ].join(''),
    [
      `<div class="mid2 num neg">${M(li2.out)}</div>`,
      `<div class="small sub">of ${M(l.P)} · ${li2.left} EMIs left</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

function loanOverdueNote(l, li2) {
  if (!li2.overdue) return '';
  return note(
    'EMI of ' +
      M(l.emi, { show: true }) +
      ' due on ' +
      dlab(li2.next.date) +
      ' isn’t recorded yet. Record it once it’s paid so the balance stays right.',
    'triangle-alert'
  );
}

/** Six small stat tiles: EMI, rate, next EMI, tenure, start and end. */
function loanStats(l, li2) {
  const day = +l.first.slice(8);
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">EMI · on the ${day}${th(day)}`,
      `</div>`,
      `<div class="v">${M(l.emi)}</div>`,
      `</div>`,
    ].join(''),
    `<div class="stat"><div class="l">Interest rate</div><div class="v">${l.rate}%</div></div>`,
    [
      `<div class="stat">`,
      `<div class="l">Next EMI</div>`,
      `<div class="v">${li2.next ? dshort(li2.next.date) : '—'}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Tenure</div>`,
      `<div class="v">`,
      `${l.n} months · ${li2.left} left</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Started</div>`,
      `<div class="v">${dlab(l.disb || l.first)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Ends</div>`,
      `<div class="v">${mlab(mkOf(li2.end))}</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Record EMI and Prepayment buttons, disabled once the loan is closed. */
function loanActionButtons(l, li2) {
  const off = li2.out <= 0 ? 'disabled style="opacity:.4"' : '';
  return [
    [
      `<div class="g2" style="margin-top:12px">`,
      `<button class="btn" data-act="payEmi" data-id="${l.id}" ${off}>`,
      `${ic('check')}Record EMI</button>`,
    ].join(''),
    [
      `<button class="btn sec" data-act="prepayRec" data-id="${l.id}" ${off}>`,
      `${ic('hand-coins')}Prepayment</button>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Stacked bar of principal paid, interest paid and principal left, with the interest totals. */
function loanInterestSplit(li2) {
  const bars = stackBar([
    { label: 'Principal paid', val: li2.prinPaid, col: '#635BFF' },
    { label: 'Interest paid', val: li2.intPaid, col: '#E0673A' },
    { label: 'Principal left', val: li2.out, col: 'var(--fill)' },
  ]);
  return [
    `<div class="sh">Principal vs interest paid</div><div class="card">${bars}`,
    [
      `<div class="row small" style="margin-top:8px">`,
      `<span>Total interest over the loan</span>`,
      `<b class="num">${M(li2.totInt)}</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row small">`,
      `<span>Interest paid so far</span>`,
      `<b class="num">${M(li2.intPaid)}</b>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

function loanBalanceChart(li2) {
  const chart = cLine({
    labels: li2.sc.map(s => mlab(mkOf(s.date))),
    series: [{ name: 'Balance', col: '#8C6A3B', vals: li2.sc.map(s => s.bal), area: true }],
    h: 120,
  });
  return `<div class="sh">Outstanding balance</div><div class="card">${chart}</div>`;
}

/** Amount box and mode picker; the result is filled in by I.prepay. */
function loanPrepayCalculator() {
  return [
    [
      `<div class="sh">Early repayment calculator</div>`,
      `<div class="card">`,
      `<div class="flex">`,
      `<input class="inp box grow" id="pre" type="number" inputmode="numeric" value="50000"`,
      ` data-in="prepay" aria-label="Prepayment amount">`,
    ].join(''),
    [
      `<select class="inp box" id="prm" data-ch="prepay" style="width:140px;text-align:left">`,
      `<option value="t">Reduce tenure</option>`,
      `<option value="e">Reduce EMI</option>`,
      `</select>`,
      `</div>`,
    ].join(''),
    `<div id="preo" style="margin-top:10px"></div></div>`,
  ].join('');
}

/** Principal, interest and balance for each year of the loan; future years are greyed. */
function loanYearlySchedule(li2) {
  const rows = Object.values(loanYearTotals(li2))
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
    .join('');
  return [
    [
      `<div class="sh">Amortization schedule · paid and projected</div>`,
      `<div class="card" style="padding:8px 12px">`,
      `<table class="tb">`,
    ].join(''),
    [
      `<thead>`,
      `<tr>`,
      `<th>Year</th>`,
      `<th>EMIs</th>`,
      `<th>Principal</th>`,
      `<th>Interest</th>`,
      `<th>Balance</th>`,
      `</tr>`,
      `</thead>`,
      `<tbody>${rows}</tbody>`,
      `</table>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Groups the EMI schedule by calendar year. */
function loanYearTotals(li2) {
  const yrs = {};
  li2.sc.forEach(s => {
    const y = s.date.slice(0, 4);
    yrs[y] = yrs[y] || { y, prin: 0, int: 0, bal: 0, n: 0, past: s.date <= TD };
    yrs[y].prin += s.prin;
    yrs[y].int += s.int;
    yrs[y].bal = s.bal;
    yrs[y].n++;
  });
  return yrs;
}

/** Result rows when a prepayment shortens the tenure: months left, interest saved, closing month. */
function prepayTenureResult(months, monthsLeft, interestSaved) {
  return [
    [
      `<div class="row">`,
      `<span>New tenure</span>`,
      `<b>`,
      `${months} months (${monthsLeft - months} fewer)</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row">`,
      `<span>Interest saved</span>`,
      `<b class="pos num">${M(interestSaved, { show: true })}</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><span>Loan closes</span><b>${mlong(addM(CURM, months))}</b></div>`,
  ].join('');
}

/** Result rows when a prepayment lowers the EMI: new EMI and interest saved. */
function prepayEmiResult(newEmi, oldEmi, interestSaved) {
  return [
    [
      `<div class="row">`,
      `<span>New EMI</span>`,
      `<b class="num">`,
      `${M(newEmi, { show: true })} (−${M(oldEmi - newEmi, { show: true })})</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row">`,
      `<span>Interest saved</span>`,
      `<b class="pos num">${M(interestSaved, { show: true })}</b>`,
      `</div>`,
    ].join(''),
  ].join('');
}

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
    o.innerHTML = prepayTenureResult(n, li2.left, remInt - it);
  } else {
    const e = (B * r * (1 + r) ** li2.left) / ((1 + r) ** li2.left - 1);
    const it = e * li2.left - B;
    o.innerHTML = prepayEmiResult(e, l.emi, remInt - it);
  }
  o.innerHTML += [
    `<p class="tiny sub"`,
    ` style="margin:6px 0 0">Check your lender’s prepayment charges. Floating-rate loans to individuals usually have none.</p>`,
  ].join('');
};

/** Table of every EMI: number, date, principal, interest and balance; future EMIs are greyed. */
function loanMonthsBody(sc) {
  const rows = sc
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
    .join('');
  return [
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
    `<tbody>${rows}</tbody>`,
    `</table>`,
  ].join('');
}

A.loanMonths = d => {
  const l = byId(S.loans, d.id);
  const sc = loanInfo(l).sc;
  sheet({
    title: 'EMI schedule',
    body: loanMonthsBody(sc),
  });
};

const LOAN_TYPES = ['Personal loan', 'Car loan', 'Bike loan', 'Home loan', 'Credit card EMI'];

/** Sheet body for adding or editing a loan: the fields, the live EMI card and a note or delete button. */
function loanFormBody(x, isNew) {
  const types = LOAN_TYPES.map(t => `<option ${t == x.type ? 'selected' : ''}>${t}</option>`).join(
    ''
  );
  const backfill = isNew
    ? '<label><span>Record past EMIs</span><span class="grow"></span><span class="tg"><input type="checkbox" id="lbk" checked><i></i></span></label>'
    : '';
  const footer = isNew
    ? note(
        'If the first EMI is in the past, “Record past EMIs” adds them as paid expenses from your main bank account so the outstanding balance is right. Turn it off if you’ll import them from statements.',
        'info'
      )
    : `<button class="btn danger" data-act="delLoan" data-id="${x.id}">Delete loan</button>`;
  return [
    `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
    `<label><span>Type</span><select id="lt">${types}</select></label>`,
    `<label><span>Name</span><input id="ln" value="${esc(x.name)}" placeholder="Bike loan"></label>`,
    `<label><span>Lender</span><input id="ll" value="${esc(x.lender)}"></label>`,
    `<label><span>Loan amount ₹</span><input id="lp" type="number" value="${x.P}"></label>`,
    [
      `<label>`,
      `<span>Rate % p.a.</span>`,
      `<input id="lr" type="number" step="0.05" value="${x.rate}">`,
      `</label>`,
    ].join(''),
    `<label><span>Tenure (months)</span><input id="lnn" type="number" value="${x.n}"></label>`,
    [
      `<label>`,
      `<span>Loan start</span>`,
      `<input id="ld" type="date" value="`,
      `${x.disb || addM(mkOf(x.first), -1) + x.first.slice(7)}`,
      `">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>First EMI</span>`,
      `<input id="lf" type="date" value="${x.first}">`,
      `</label>`,
      `${backfill}`,
      `</div>`,
      `</div>`,
    ].join(''),
    `<div class="card" id="lemi"></div>${footer}`,
  ].join('');
}

/** Keeps the EMI and total-interest card in step with the amount, rate and tenure fields. */
function loanFormMount(sb) {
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
}

/** Records every EMI already due for a new loan as a paid expense, so the balance starts right. */
function backfillPastEmis(nl) {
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
    body: loanFormBody(x, isNew),
    mount: loanFormMount,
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
        if (sb.querySelector('#lbk') && sb.querySelector('#lbk').checked) backfillPastEmis(nl);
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
