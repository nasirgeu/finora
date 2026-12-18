/**
 * Monthly aggregates
 *
 * Cached per-month income/expense totals, net-worth history, period filters.
 */

// Aggregates (cached)
function monthlyAggregates() {
    if (aggregatesCache) return aggregatesCache;
    const by = {};
    const keys = [];
    for (let k = appState.start; k <= CURRENT_MONTH_KEY; k = addMonths(k, 1)) {
        keys.push(k);
        by[k] = { k, inc: 0, exp: 0, cats: {}, meth: {}, n: 0, max: null, days: {} };
    }
    for (const transaction of appState.txns) {
        const k = monthKeyOf(transaction.date);
        const b = by[k];
        if (!b) continue;
        b.n++;
        if (transaction.type === 'income') b.inc += transaction.amt;
        else if (transaction.type === 'expense') {
            b.exp += transaction.amt;
            {
                const mc = mainCategoryOfTx(transaction);
                b.cats[mc] = (b.cats[mc] || 0) + transaction.amt;
            }
            b.meth[transaction.method] = (b.meth[transaction.method] || 0) + transaction.amt;
            const dd = +transaction.date.slice(8);
            b.days[dd] = (b.days[dd] || 0) + transaction.amt;
            if (!b.max || transaction.amt > b.max.amt) b.max = transaction;
        }
    }
    keys.forEach((k) => {
        const b = by[k];
        const cs = capSavings(
            investedSavingsIn(k + '-01', k + '-31'),
            debtRepaidSavingsIn(k + '-01', k + '-31'),
            b.inc,
            b.exp,
        );
        b.inv = cs.inv;
        b.debt = cs.debt;
        b.sav = cs.sav;
        b.kept = cs.kept;
        b.rate = b.inc ? (b.sav / b.inc) * 100 : 0;
    });
    aggregatesCache = { by, keys };
    return aggregatesCache;
}

function netWorthHistory() {
    const c = monthlyAggregates();
    if (c.nwh) return c.nwh;
    c.nwh = c.keys.map((k) => {
        const n = k == CURRENT_MONTH_KEY ? netWorth() : netWorth(dateInMonth(k, 31));
        return {
            k,
            v: n.net,
            A: n.A,
            L: n.L,
            inv: sumBy(
                n.parts.filter(
                    (p) =>
                        p.grp === 'Investments' ||
                        p.grp === 'Retirement' ||
                        (p.k === 'oa' && p.inv),
                ),
                (p) => p.val,
            ),
        };
    });
    return c.nwh;
}

function transactionsBetween(from, to, f) {
    return appState.txns.filter(
        (transaction) =>
            transaction.date >= from && transaction.date <= to && (!f || f(transaction)),
    );
}

function summariseTransactions(tx) {
    const inc = sumBy(
        tx.filter((t) => t.type === 'income'),
        (t) => t.amt,
    );
    const exp = sumBy(
        tx.filter((t) => t.type === 'expense'),
        (t) => t.amt,
    );
    const ds = tx.map((t) => t.date).sort();
    const cs = capSavings(
        ds.length ? investedSavingsIn(ds[0], ds[ds.length - 1]) : 0,
        ds.length ? debtRepaidSavingsIn(ds[0], ds[ds.length - 1]) : 0,
        inc,
        exp,
    );
    return {
        inc,
        exp,
        inv: cs.inv,
        debt: cs.debt,
        kept: cs.kept,
        sav: cs.sav,
        rate: inc ? (cs.sav / inc) * 100 : 0,
    };
}
