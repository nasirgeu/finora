/**
 * Upcoming events
 *
 * Bills, SIPs, EMIs, card dues, insurance, FD maturity, salary and custom reminders
 * between two dates.
 */

function upcoming(from, to) {
  const ev = [];
  const within = d => d >= from && d <= to;
  for (let k = mkOf(from); k <= mkOf(to); k = addM(k, 1)) {
    ev.push(
      ...upRecurringEvents(k, within),
      ...upReminderEvents(k, within),
      ...upSipEvents(k, within),
      ...upCardEvents(k, within),
      ...upInsuranceEvents(k, within),
      ...upFdEvents(k, within),
      ...upSalaryEvents(k, within),
      ...upPpfEvents(k, within)
    );
  }
  ev.push(...upLoanEvents(from, within));
  return ev.sort((a, b) => a.d.localeCompare(b.d));
}

/** Bills and recurring income due in month k, honouring each item's start month and frequency. */
function upRecurringEvents(k, within) {
  const ev = [];
  S.recurring.forEach(r => {
    const sm = r.startM || S.start;
    const md = mdiff(sm, k);
    const ok =
      md >= 0 && (r.freq == 'Quarterly' ? md % 3 == 0 : r.freq == 'Yearly' ? md % 12 == 0 : true);
    const d = dayK(k, r.day);
    if (ok && within(d))
      ev.push({
        d,
        kind: r.type == 'income' ? 'Income' : 'Bill',
        name: r.name,
        amt: r.amt,
        ic: (CATS[r.cat] || ['repeat'])[0],
        cat: r.cat,
        paid: isRecPaid(r, k),
        inflow: r.type == 'income',
        ref: r.id,
      });
  });
  return ev;
}

/** The owner's own reminders that fall in month k (once, monthly or yearly). */
function upReminderEvents(k, within) {
  const ev = [];
  (S.reminders || [])
    .filter(x => x.on !== false)
    .forEach(x => {
      let d = x.date;
      if (x.repeat == 'Monthly') d = dayK(k, +x.date.slice(8));
      else if (x.repeat == 'Yearly') d = k.slice(0, 4) + x.date.slice(4);
      if (mkOf(d) == k && within(d) && d >= x.date.slice(0, x.repeat == 'Once' ? 10 : 0))
        ev.push({ d, kind: 'Reminder', name: x.name, amt: x.amt || 0, ic: 'bell', ref: x.id });
    });
  return ev;
}

/** SIP instalments due in month k for every active SIP, marked paid when a transfer exists. */
function upSipEvents(k, within) {
  const ev = [];
  S.sips
    .filter(s => s.on)
    .forEach(s => {
      const d = dayK(k, s.day);
      if (within(d) && d >= s.start)
        ev.push({
          d,
          kind: 'SIP',
          name: 'SIP · ' + byId(FUNDDEF, s.fund).name,
          amt: s.amt,
          ic: 'chart-line',
          paid: S.txns.some(t => t.to == 'mf:' + s.fund && t.date == d),
          ref: s.id,
        });
    });
  return ev;
}

/** Credit card bills due in month k that are still to come and have a statement amount. */
function upCardEvents(k, within) {
  const ev = [];
  S.cards.forEach(c => {
    const d = dayK(k, c.due);
    if (within(d)) {
      const ci = cardInfo(c);
      const amt = d == ci.due ? ci.stm : 0;
      if (d >= TD && amt > 0)
        ev.push({
          d,
          kind: 'Card bill',
          name: c.name + ' bill',
          amt,
          ic: 'credit-card',
          paid: false,
          ref: c.id,
        });
    }
  });
  return ev;
}

/** Insurance premiums whose renewal month is k. */
function upInsuranceEvents(k, within) {
  const ev = [];
  S.insurance.forEach(p => {
    if (+k.slice(5) == p.month) {
      const d = dayK(k, p.day);
      if (within(d))
        ev.push({
          d,
          kind: 'Insurance',
          name: p.provider + ' renewal',
          amt: p.premium,
          ic: 'shield',
          paid: d <= TD,
          ref: p.id,
        });
    }
  });
  return ev;
}

/** FD maturities in month k, plus the optional "matures in 7 days" reminder. */
function upFdEvents(k, within) {
  const ev = [];
  S.fds.forEach(f => {
    const d = fdMat(f);
    if (mkOf(d) == k && within(d))
      ev.push({
        d,
        kind: 'FD maturity',
        name: f.bank + ' FD matures',
        amt: Math.round(fdVal(f, d)),
        ic: 'piggy-bank',
        inflow: true,
        ref: f.id,
      });
    const rd = addD(d, -7);
    if (f.remind && mkOf(rd) == k && within(rd))
      ev.push({
        d: rd,
        kind: 'Reminder',
        name: f.bank + ' FD matures in 7 days — renew or withdraw?',
        amt: 0,
        ic: 'piggy-bank',
        ref: f.id,
      });
  });
  return ev;
}

/** The salary credit expected on the 1st of month k, paid when a payslip or salary entry exists. */
function upSalaryEvents(k, within) {
  const ev = [];
  const d = dayK(k, 1);
  if (within(d))
    ev.push({
      d,
      kind: 'Salary',
      name: 'Salary credit',
      amt: lastSal(),
      ic: 'briefcase',
      inflow: true,
      paid: S.sal.some(s => s.m == k) || S.txns.some(t => isSalTx(t) && mkOf(t.date) == k),
    });
  return ev;
}

/** The PPF deposit deadline, on 31 March. */
function upPpfEvents(k, within) {
  const ev = [];
  if (+k.slice(5) == 3) {
    const d = dayK(k, 31);
    if (within(d))
      ev.push({
        d,
        kind: 'PPF',
        name: 'PPF deposit deadline for the year',
        amt: 0,
        ic: 'shield-check',
      });
  }
  return ev;
}

/** EMIs already paid in the range, and projected EMIs (an overdue one is shown on today). */
function upLoanEvents(from, within) {
  const ev = [];
  S.loans.forEach(l => {
    const li = loanInfo(l);
    li.hist
      .filter(x => within(x.date) && !x.pre)
      .forEach(x =>
        ev.push({
          d: x.date,
          kind: 'EMI',
          name: l.name + ' EMI',
          amt: x.emi,
          ic: 'landmark',
          paid: true,
          ref: l.id,
        })
      );
    li.proj
      .filter(
        x => within(x.date) || (x == li.proj[0] && x.date < from && x.date < TD && within(TD))
      )
      .forEach(x =>
        ev.push({
          d: x.date < TD ? TD : x.date,
          kind: 'EMI',
          name: l.name + ' EMI' + (x.date < TD ? ' (overdue)' : ''),
          amt: x.emi,
          ic: 'landmark',
          paid: false,
          ref: l.id,
        })
      );
  });
  return ev;
}

function isRecPaid(r, k) {
  const k2 = r.freq == 'Quarterly' || r.freq == 'Yearly' ? k : k;
  return S.txns.some(
    t =>
      mkOf(t.date) == k2 &&
      ((r.key && t.rec == r.key) ||
        t.recId == r.id ||
        normMer(t.mer).startsWith(normMer(r.name).slice(0, 6)))
  );
}
