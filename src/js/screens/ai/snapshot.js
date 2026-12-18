/**
 * AI snapshot
 *
 * The facts about the owner’s money that Finora AI answers from.
 */

function snapshot() {
    const c = monthlyAggregates();
    const ks = c.keys.slice(-24);
    const N = netWorth();
    const top = (o) =>
        Object.entries(o)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([k, v]) => k + ' ' + Math.round(v));
    return {
        today: TODAY_KEY,
        currency: 'INR',
        months: ks.map((k) => ({
            m: k,
            income: c.by[k].inc,
            expenses: c.by[k].exp,
            top: top(c.by[k].cats),
        })),
        lifetime: {
            since: appState.start,
            income: sumBy(c.keys, (k) => c.by[k].inc),
            expenses: sumBy(c.keys, (k) => c.by[k].exp),
        },
        netWorth: {
            net: Math.round(N.net),
            assets: N.parts.map((p) => p.name + ' ' + Math.round(p.val)),
            liabilities: N.lp.map((p) => p.name + ' ' + Math.round(p.val)),
        },
        accounts: appState.accounts.map(
            (account) => account.name + ' ' + Math.round(accountBalance(account.id)),
        ),
        loans: appState.loans.map((loan) => {
            const i = loanInfo(loan);
            return (
                loan.name +
                ' outstanding ' +
                Math.round(i.out) +
                ' EMI ' +
                loan.emi +
                ' rate ' +
                loan.rate +
                '% months left ' +
                i.left
            );
        }),
        sips: appState.sips.map(
            (sip) =>
                findById(FUND_DEFINITIONS, sip.fund).name + ' ' + sip.amt + ' on day ' + sip.day,
        ),
        goals: appState.goals.map((goal) => {
            const x = goalInfo(goal);
            return (
                goal.name +
                ' target ' +
                goal.target +
                ' by ' +
                goal.date +
                ' current ' +
                Math.round(x.cur) +
                ' need/month ' +
                Math.round(x.need)
            );
        }),
        subscriptions: Object.entries(
            appState.txns
                .filter(
                    (transaction) =>
                        transaction.cat === 'Subscriptions' &&
                        daysBetween(transaction.date, TODAY_KEY) <= 365,
                )
                .reduce((o, t) => ((o[t.mer] = (o[t.mer] || 0) + t.amt), o), {}),
        ).map(([k, v]) => k + ' ' + v + '/yr'),
        budgets: appState.budgets.map((budget) => {
            const i = budgetInfo(budget);
            return budget.cat + ' limit ' + i.lim + ' spent ' + i.spent;
        }),
        safeToSpend: Math.round(safeToSpend().safeToday),
        healthScore: healthReport().score,
        note: 'All data is demo data. Mutual fund NAVs and gold rate are simulated.',
    };
}

function amtIn(q) {
    const m = q.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(lakh|lac|l\b|k|thousand|cr|crore)?/i);
    if (!m) return 0;
    let v = +m[1];
    const u = (m[2] || '').toLowerCase();
    if (/^l/.test(u)) v *= 1e5;
    else if (/^k|thou/.test(u)) v *= 1e3;
    else if (/^cr/.test(u)) v *= 1e7;
    return v;
}
