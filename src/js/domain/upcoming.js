/**
 * Upcoming events
 *
 * Bills, SIPs, EMIs, card dues, insurance, FD maturity, salary and custom reminders
 * between two dates.
 */

function upcoming(from, to) {
    const ev = [];
    const within = (d) => d >= from && d <= to;
    for (let k = monthKeyOf(from); k <= monthKeyOf(to); k = addMonths(k, 1)) {
        ev.push(
            ...upcomingRecurringEvents(k, within),
            ...upcomingReminderEvents(k, within),
            ...upcomingSipEvents(k, within),
            ...upcomingCardEvents(k, within),
            ...upcomingInsuranceEvents(k, within),
            ...upcomingFdEvents(k, within),
            ...upcomingSalaryEvents(k, within),
            ...upcomingPpfEvents(k, within),
        );
    }
    ev.push(...upcomingLoanEvents(from, within));
    return ev.sort((a, b) => a.d.localeCompare(b.d));
}

/** Bills and recurring income due in month k, honouring each item's start month and frequency. */
function upcomingRecurringEvents(k, within) {
    const ev = [];
    appState.recurring.forEach((recurringItem) => {
        const sm = recurringItem.startM || appState.start;
        const md = monthsBetween(sm, k);
        const ok =
            md >= 0 &&
            (recurringItem.freq === 'Quarterly'
                ? md % 3 === 0
                : recurringItem.freq === 'Yearly'
                  ? md % 12 === 0
                  : true);
        const d = dateInMonth(k, recurringItem.day);
        if (ok && within(d))
            ev.push({
                d,
                kind: recurringItem.type === 'income' ? 'Income' : 'Bill',
                name: recurringItem.name,
                amt: recurringItem.amt,
                ic: (CATS[recurringItem.cat] || ['repeat'])[0],
                cat: recurringItem.cat,
                paid: isRecPaid(recurringItem, k),
                inflow: recurringItem.type === 'income',
                ref: recurringItem.id,
            });
    });
    return ev;
}

/** The owner's own reminders that fall in month k (once, monthly or yearly). */
function upcomingReminderEvents(k, within) {
    const ev = [];
    (appState.reminders || [])
        .filter((reminder) => reminder.on !== false)
        .forEach((reminder) => {
            let d = reminder.date;
            if (reminder.repeat === 'Monthly') d = dateInMonth(k, +reminder.date.slice(8));
            else if (reminder.repeat === 'Yearly') d = k.slice(0, 4) + reminder.date.slice(4);
            if (
                monthKeyOf(d) == k &&
                within(d) &&
                d >= reminder.date.slice(0, reminder.repeat === 'Once' ? 10 : 0)
            )
                ev.push({
                    d,
                    kind: 'Reminder',
                    name: reminder.name,
                    amt: reminder.amt || 0,
                    ic: 'bell',
                    ref: reminder.id,
                });
        });
    return ev;
}

/** SIP instalments due in month k for every active SIP, marked paid when a transfer exists. */
function upcomingSipEvents(k, within) {
    const ev = [];
    appState.sips
        .filter((sip) => sip.on)
        .forEach((s) => {
            const d = dateInMonth(k, s.day);
            if (within(d) && d >= s.start)
                ev.push({
                    d,
                    kind: 'SIP',
                    name: 'SIP · ' + findById(FUND_DEFINITIONS, s.fund).name,
                    amt: s.amt,
                    ic: 'chart-line',
                    paid: appState.txns.some(
                        (transaction) => transaction.to == 'mf:' + s.fund && transaction.date == d,
                    ),
                    ref: s.id,
                });
        });
    return ev;
}

/** Credit card bills due in month k that are still to come and have a statement amount. */
function upcomingCardEvents(k, within) {
    const ev = [];
    appState.cards.forEach((card) => {
        const d = dateInMonth(k, card.due);
        if (within(d)) {
            const ci = cardInfo(card);
            const amt = d == ci.due ? ci.stm : 0;
            if (d >= TODAY_KEY && amt > 0)
                ev.push({
                    d,
                    kind: 'Card bill',
                    name: card.name + ' bill',
                    amt,
                    ic: 'credit-card',
                    paid: false,
                    ref: card.id,
                });
        }
    });
    return ev;
}

/** Insurance premiums whose renewal month is k. */
function upcomingInsuranceEvents(k, within) {
    const ev = [];
    appState.insurance.forEach((policy) => {
        if (+k.slice(5) == policy.month) {
            const d = dateInMonth(k, policy.day);
            if (within(d))
                ev.push({
                    d,
                    kind: 'Insurance',
                    name: policy.provider + ' renewal',
                    amt: policy.premium,
                    ic: 'shield',
                    paid: d <= TODAY_KEY,
                    ref: policy.id,
                });
        }
    });
    return ev;
}

/** FD maturities in month k, plus the optional "matures in 7 days" reminder. */
function upcomingFdEvents(k, within) {
    const ev = [];
    appState.fds.forEach((fixedDeposit) => {
        const d = fdMaturity(fixedDeposit);
        if (monthKeyOf(d) == k && within(d))
            ev.push({
                d,
                kind: 'FD maturity',
                name: fixedDeposit.bank + ' FD matures',
                amt: Math.round(fdValue(fixedDeposit, d)),
                ic: 'piggy-bank',
                inflow: true,
                ref: fixedDeposit.id,
            });
        const rd = addDays(d, -7);
        if (fixedDeposit.remind && monthKeyOf(rd) == k && within(rd))
            ev.push({
                d: rd,
                kind: 'Reminder',
                name: fixedDeposit.bank + ' FD matures in 7 days — renew or withdraw?',
                amt: 0,
                ic: 'piggy-bank',
                ref: fixedDeposit.id,
            });
    });
    return ev;
}

/** The salary credit expected on the 1st of month k, paid when a payslip or salary entry exists. */
function upcomingSalaryEvents(k, within) {
    const ev = [];
    const d = dateInMonth(k, 1);
    if (within(d))
        ev.push({
            d,
            kind: 'Salary',
            name: 'Salary credit',
            amt: lastSalaryNet(),
            ic: 'briefcase',
            inflow: true,
            paid:
                appState.sal.some((payslip) => payslip.m == k) ||
                appState.txns.some(
                    (transaction) =>
                        isSalaryTransaction(transaction) && monthKeyOf(transaction.date) == k,
                ),
        });
    return ev;
}

/** The PPF deposit deadline, on 31 March. */
function upcomingPpfEvents(k, within) {
    const ev = [];
    if (+k.slice(5) === 3) {
        const d = dateInMonth(k, 31);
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
function upcomingLoanEvents(from, within) {
    const ev = [];
    appState.loans.forEach((loan) => {
        const li = loanInfo(loan);
        li.hist
            .filter((x) => within(x.date) && !x.pre)
            .forEach((x) =>
                ev.push({
                    d: x.date,
                    kind: 'EMI',
                    name: loan.name + ' EMI',
                    amt: x.emi,
                    ic: 'landmark',
                    paid: true,
                    ref: loan.id,
                }),
            );
        li.proj
            .filter(
                (x) =>
                    within(x.date) ||
                    (x == li.proj[0] && x.date < from && x.date < TODAY_KEY && within(TODAY_KEY)),
            )
            .forEach((x) =>
                ev.push({
                    d: x.date < TODAY_KEY ? TODAY_KEY : x.date,
                    kind: 'EMI',
                    name: loan.name + ' EMI' + (x.date < TODAY_KEY ? ' (overdue)' : ''),
                    amt: x.emi,
                    ic: 'landmark',
                    paid: false,
                    ref: loan.id,
                }),
            );
    });
    return ev;
}

function isRecPaid(r, k) {
    const k2 = r.freq === 'Quarterly' || r.freq === 'Yearly' ? k : k;
    return appState.txns.some(
        (transaction) =>
            monthKeyOf(transaction.date) == k2 &&
            ((r.key && transaction.rec == r.key) ||
                transaction.recId == r.id ||
                normaliseMerchant(transaction.mer).startsWith(
                    normaliseMerchant(r.name).slice(0, 6),
                )),
    );
}
