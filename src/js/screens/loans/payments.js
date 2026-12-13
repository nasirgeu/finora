/**
 * Loan payments
 *
 * Record EMIs, charges and prepayments as transactions.
 */

A.loanCharge = d => {
  const l = byId(S.loans, d.id);
  if (!l) return;
  sheet({
    title: 'Loan charge',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Charge</span>`,
      `<select id="lcn">`,
      [
        'Processing fee (with GST)',
        'Stamp duty',
        'GST on interest',
        'Interest for the initial period',
        'Other loan charge',
      ]
        .map(x => `<option>${x}</option>`)
        .join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Amount ₹</span>`,
      `<input id="lca" type="number" inputmode="decimal">`,
      `</label>`,
      `<label>`,
      `<span>Date</span>`,
      `<input id="lcd" type="date" value="${TD}">`,
      `</label>`,
      `<label>`,
      `<span>Paid from</span>`,
      `<select id="lcc">`,
      S.accounts
        .map(
          a => `<option value="${a.id}" ${a.id == l.acct ? 'selected' : ''}>${esc(a.name)}</option>`
        )
        .join(''),
      `</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
      `<p`,
      ` class="hint">Loan fees, GST and interest leave your bank but are not counted as spending or as saving. The EMI itself is recorded separately.</p>`,
    ].join(''),
    onOk(sb) {
      const amt = Math.round(+fv(sb, '#lca'));
      const date = fv(sb, '#lcd');
      if (!(amt > 0)) return ferr(sb, 'Enter the amount.');
      if (!validDate(date)) return ferr(sb, 'Enter a valid date.');
      const what = fv(sb, '#lcn');
      const t = {
        id: uid('t'),
        type: 'transfer',
        amt,
        mer: l.name + ' · ' + what,
        cat: 'Loan charges',
        sub: '',
        acct: fv(sb, '#lcc'),
        to: 'loanfee',
        method: 'Bank transfer',
        date,
        time: '12:00',
        tags: [],
        note: '',
        ref: '',
        src: 'manual',
      };
      t.fp = fpOf(t);
      S.txns.push(t);
      S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      audit('Added loan charge', l.name + ' ' + what + ' ' + amt);
      save();
      rr();
      toast('Loan charge saved');
    },
  });
};

A.payEmi = async d => {
  const l = byId(S.loans, d.id);
  const li2 = loanInfo(l);
  if (!li2.next) {
    toast('This loan is closed');
    return;
  }
  const date = li2.next.date > TD ? TD : li2.next.date;
  if (
    !(await ask(
      'Record EMI?',
      `${M(li2.next.emi, { show: true })} for ${esc(l.name)} on ${dlab(date)} from ${esc(acctName(l.acct))}. Interest ${M(li2.next.int, { show: true })}, principal ${M(li2.next.prin, { show: true })}.`,
      'Record'
    ))
  )
    return;
  const t = {
    id: uid('t'),
    type: 'transfer',
    amt: li2.next.emi,
    mer: l.name + ' EMI · ' + l.lender,
    cat: 'EMI',
    sub: '',
    acct: l.acct || defAcct(),
    to: 'loan:' + l.id,
    method: 'Bank transfer',
    date,
    time: '07:30',
    tags: [],
    note: '',
    ref: '',
    src: 'manual',
    loan: l.id,
  };
  t.fp = fpOf(t) + '#' + l.id + li2.paid;
  S.txns.unshift(t);
  sortTx(S);
  audit('Recorded EMI', l.name + ' ' + t.amt);
  save();
  rr();
  toast('EMI paid · outstanding now ' + MS(loanInfo(l).out, { show: true }), () => {
    S.txns = S.txns.filter(x => x != t);
    save();
    rr();
  });
};

A.prepayRec = d => {
  const l = byId(S.loans, d.id);
  const li2 = loanInfo(l);
  sheet({
    title: 'Record prepayment',
    ok: 'Record',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div style="text-align:center">`,
      `<input class="amtin" id="ppa" type="number" inputmode="numeric" placeholder="₹0" autofocus`,
      ` aria-label="Amount">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Date</span>`,
      `<input id="ppd" type="date" value="${TD}" max="${TD}">`,
      `</label>`,
      `<label>`,
      `<span>From</span>`,
      `<select id="ppf">`,
      S.accounts
        .map(
          a => `<option value="${a.id}" ${a.id == l.acct ? 'selected' : ''}>${esc(a.name)}</option>`
        )
        .join(''),
      `</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
      `<p class="hint">Goes straight to principal (${M(li2.out, { show: true })} outstanding). It’s a transfer, so it doesn’t count as spending, and your net worth doesn’t change.</p>`,
    ].join(''),
    onOk(sb) {
      const a = Math.round(+fv(sb, '#ppa'));
      if (!(a > 0)) return ferr(sb, 'Enter an amount.');
      if (a > li2.out)
        return ferr(sb, 'That’s more than the outstanding ' + M(li2.out, { show: true }) + '.');
      const t = {
        id: uid('t'),
        type: 'transfer',
        amt: a,
        mer: l.name + ' prepayment · ' + l.lender,
        cat: 'Loan prepayment',
        sub: '',
        acct: fv(sb, '#ppf'),
        to: 'loan:' + l.id,
        method: 'Bank transfer',
        date: fv(sb, '#ppd') || TD,
        time: '12:00',
        tags: [],
        note: '',
        ref: '',
        src: 'manual',
        loan: l.id,
      };
      t.fp = fpOf(t);
      S.txns.unshift(t);
      S.txns.sort((x, y) => (y.date + y.time).localeCompare(x.date + x.time));
      audit('Loan prepayment', l.name + ' ' + a);
      save();
      rr();
      const n = loanInfo(l);
      toast(`Prepayment recorded · ${n.left} EMIs left`);
    },
  });
};
