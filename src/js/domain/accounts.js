/**
 * Account and card balances
 *
 * Bank balance = opening balance + transactions. Card dues and statements from the billing
 * day.
 */

function givenList() {
    return Array.isArray(appState.given) ? appState.given : [];
}

function accountBalance(id, upto) {
    const account = findById(appState.accounts, id);
    if (!account) return 0;
    let b = account.open || 0;
    for (const g of givenList()) {
        if (g.kind !== 'expense' && g.acct == id && (!upto || g.date <= upto)) b -= g.amt;
    }
    for (const transaction of appState.txns) {
        if (upto && transaction.date > upto) continue;
        if (transaction.acct == id)
            b += transaction.type === 'income' ? transaction.amt : -transaction.amt;
        if (transaction.to == id) b += transaction.amt;
    }
    return b;
}

function cardOutstanding(id, upto) {
    const card = findById(appState.cards, id);
    if (!card) return 0;
    let b = card.open || 0;
    for (const transaction of appState.txns) {
        if (upto && transaction.date > upto) continue;
        if (transaction.acct == id)
            b += transaction.type === 'income' ? -transaction.amt : transaction.amt;
        if (transaction.to == id) b -= transaction.amt;
    }
    return b;
}

function cardInfo(c) {
    const bill = c.bill || 1;
    let se = addDays(dateInMonth(CURRENT_MONTH_KEY, bill), -1);
    if (se >= TODAY_KEY) se = addDays(dateInMonth(addMonths(CURRENT_MONTH_KEY, -1), bill), -1);
    const stmBal = Math.max(0, cardOutstanding(c.id, se));
    const paidSince = sumBy(
        appState.txns.filter((transaction) => transaction.to == c.id && transaction.date > se),
        (t) => t.amt,
    );
    const stm = Math.max(0, stmBal - paidSince);
    const nm = monthKeyOf(addDays(se, 1));
    let due = dateInMonth(nm, c.due);
    if (due <= se) due = dateInMonth(addMonths(nm, 1), c.due);
    const paid = stm <= 0;
    if (paid) {
        const se2 = addDays(dateInMonth(addMonths(nm, 1), bill), -1);
        due = dateInMonth(monthKeyOf(addDays(se2, 1)), c.due);
        if (due <= se2) due = dateInMonth(addMonths(monthKeyOf(addDays(se2, 1)), 1), c.due);
    }
    const out = cardOutstanding(c.id);
    const yr = sumBy(
        appState.txns.filter(
            (transaction) =>
                transaction.acct == c.id &&
                transaction.type === 'expense' &&
                daysBetween(transaction.date, TODAY_KEY) <= 365,
        ),
        (t) => t.amt,
    );
    return {
        out,
        stm,
        stmBal,
        unb: Math.max(0, out - stm),
        due,
        paid,
        se,
        util: c.limit ? Math.max(0, (out / c.limit) * 100) : 0,
        avail: c.limit - out,
        min: stm > 0 ? Math.min(Math.round(stm), Math.max(200, Math.round(stm * 0.05))) : 0,
        rewards: Math.round(yr * c.rate),
        yr,
    };
}
