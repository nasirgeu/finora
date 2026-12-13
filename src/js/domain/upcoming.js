/**
 * Upcoming events
 *
 * Bills, SIPs, EMIs, card dues, insurance, FD maturity, salary and custom reminders
 * between two dates.
 *
 * upcoming() walks the months in the range and asks every collector below for that month's
 * events, then adds the loan EMIs and sorts by date. To add a new kind of event, write one
 * collector `(month, range) => event[]` and list it in MONTHLY_COLLECTORS.
 *
 * Event: { d: 'YYYY-MM-DD', kind, name, amt, ic, paid?, inflow?, cat?, ref? }
 * range: { from, to, within(date) }
 */

const PPF_DEADLINE_MONTH = 3;
const PPF_DEADLINE_DAY = 31;
const FD_REMINDER_DAYS_BEFORE = 7;

function upcoming(from, to) {
  const range = { from, to, within: d => d >= from && d <= to };
  const events = [];
  for (let month = mkOf(from); month <= mkOf(to); month = addM(month, 1)) {
    for (const collect of MONTHLY_COLLECTORS) events.push(...collect(month, range));
  }
  events.push(...loanEvents(range));
  return events.sort((a, b) => a.d.localeCompare(b.d));
}

// ---- Collectors: one per kind of event, each returns the events falling in `month` ----

function recurringEvents(month, range) {
  const events = [];
  S.recurring.forEach(r => {
    const d = dayK(month, r.day);
    if (!recurringFallsIn(r, month) || !range.within(d)) return;
    events.push({
      d,
      kind: r.type == 'income' ? 'Income' : 'Bill',
      name: r.name,
      amt: r.amt,
      ic: (CATS[r.cat] || ['repeat'])[0],
      cat: r.cat,
      paid: isRecPaid(r, month),
      inflow: r.type == 'income',
      ref: r.id,
    });
  });
  return events;
}

function reminderEvents(month, range) {
  const events = [];
  (S.reminders || [])
    .filter(x => x.on !== false)
    .forEach(x => {
      const d = reminderDateIn(x, month);
      if (mkOf(d) == month && range.within(d) && d >= reminderNotBefore(x))
        events.push({ d, kind: 'Reminder', name: x.name, amt: x.amt || 0, ic: 'bell', ref: x.id });
    });
  return events;
}

function sipEvents(month, range) {
  const events = [];
  S.sips
    .filter(s => s.on)
    .forEach(s => {
      const d = dayK(month, s.day);
      if (!range.within(d) || d < s.start) return;
      events.push({
        d,
        kind: 'SIP',
        name: 'SIP · ' + byId(FUNDDEF, s.fund).name,
        amt: s.amt,
        ic: 'chart-line',
        paid: S.txns.some(t => t.to == 'mf:' + s.fund && t.date == d),
        ref: s.id,
      });
    });
  return events;
}

function cardBillEvents(month, range) {
  const events = [];
  S.cards.forEach(c => {
    const d = dayK(month, c.due);
    if (!range.within(d)) return;
    const info = cardInfo(c);
    const amt = d == info.due ? info.stm : 0;
    if (d >= TD && amt > 0) {
      events.push({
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
  return events;
}

function insuranceEvents(month, range) {
  const events = [];
  S.insurance.forEach(p => {
    if (+month.slice(5) != p.month) return;
    const d = dayK(month, p.day);
    if (!range.within(d)) return;
    events.push({
      d,
      kind: 'Insurance',
      name: p.provider + ' renewal',
      amt: p.premium,
      ic: 'shield',
      paid: d <= TD,
      ref: p.id,
    });
  });
  return events;
}

function fdEvents(month, range) {
  const events = [];
  S.fds.forEach(f => {
    const maturity = fdMat(f);
    if (mkOf(maturity) == month && range.within(maturity)) {
      events.push({
        d: maturity,
        kind: 'FD maturity',
        name: f.bank + ' FD matures',
        amt: Math.round(fdVal(f, maturity)),
        ic: 'piggy-bank',
        inflow: true,
        ref: f.id,
      });
    }
    const remindOn = addD(maturity, -FD_REMINDER_DAYS_BEFORE);
    if (f.remind && mkOf(remindOn) == month && range.within(remindOn)) {
      events.push({
        d: remindOn,
        kind: 'Reminder',
        name: f.bank + ' FD matures in 7 days — renew or withdraw?',
        amt: 0,
        ic: 'piggy-bank',
        ref: f.id,
      });
    }
  });
  return events;
}

function salaryEvents(month, range) {
  const d = dayK(month, 1);
  if (!range.within(d)) return [];
  return [
    {
      d,
      kind: 'Salary',
      name: 'Salary credit',
      amt: lastSal(),
      ic: 'briefcase',
      inflow: true,
      paid: S.sal.some(s => s.m == month) || S.txns.some(t => isSalTx(t) && mkOf(t.date) == month),
    },
  ];
}

function ppfDeadlineEvents(month, range) {
  if (+month.slice(5) != PPF_DEADLINE_MONTH) return [];
  const d = dayK(month, PPF_DEADLINE_DAY);
  if (!range.within(d)) return [];
  return [
    { d, kind: 'PPF', name: 'PPF deposit deadline for the year', amt: 0, ic: 'shield-check' },
  ];
}

// The order here is the order events are added for each month (ties on a date keep it).
const MONTHLY_COLLECTORS = [
  recurringEvents,
  reminderEvents,
  sipEvents,
  cardBillEvents,
  insuranceEvents,
  fdEvents,
  salaryEvents,
  ppfDeadlineEvents,
];

// Loan EMIs are not tied to a month loop: past ones come from recorded payments, the next one
// from the projected schedule (an overdue instalment is shown on today's date).
function loanEvents(range) {
  const events = [];
  S.loans.forEach(l => {
    const info = loanInfo(l);
    info.hist
      .filter(x => range.within(x.date) && !x.pre)
      .forEach(x =>
        events.push({
          d: x.date,
          kind: 'EMI',
          name: l.name + ' EMI',
          amt: x.emi,
          ic: 'landmark',
          paid: true,
          ref: l.id,
        })
      );
    info.proj
      .filter(x => range.within(x.date) || isOverdueFirstProjection(x, info, range))
      .forEach(x =>
        events.push({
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
  return events;
}

// ---- Small rules, named so the collectors read as a list of conditions ----

function recurringFallsIn(r, month) {
  const monthsSinceStart = mdiff(r.startM || S.start, month);
  if (monthsSinceStart < 0) return false;
  if (r.freq == 'Quarterly') return monthsSinceStart % 3 == 0;
  if (r.freq == 'Yearly') return monthsSinceStart % 12 == 0;
  return true;
}

// The date a reminder falls on in `month`, given how often it repeats.
function reminderDateIn(reminder, month) {
  if (reminder.repeat == 'Monthly') return dayK(month, +reminder.date.slice(8));
  if (reminder.repeat == 'Yearly') return month.slice(0, 4) + reminder.date.slice(4);
  return reminder.date;
}

// A one-off reminder never shows before its own date; repeating ones have no lower bound.
function reminderNotBefore(reminder) {
  return reminder.repeat == 'Once' ? reminder.date.slice(0, 10) : '';
}

function isOverdueFirstProjection(x, info, range) {
  return x == info.proj[0] && x.date < range.from && x.date < TD && range.within(TD);
}

function isRecPaid(r, month) {
  return S.txns.some(
    t =>
      mkOf(t.date) == month &&
      ((r.key && t.rec == r.key) ||
        t.recId == r.id ||
        normMer(t.mer).startsWith(normMer(r.name).slice(0, 6)))
  );
}
