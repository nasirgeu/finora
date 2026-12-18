/**
 * Net worth
 *
 * Assets minus liabilities, now or at any past date.
 */

function netWorth(at) {
    const d = at || TODAY_KEY;
    const parts = [
        ...netWorthAccountParts(at),
        netWorthFundsPart(at),
        netWorthGoldPart(at, d),
        netWorthFdPart(d),
        ...netWorthRetirementParts(at),
        ...netWorthStockParts(d),
        ...netWorthOtherAssetParts(d),
    ];
    const lp = [
        ...netWorthCardParts(at),
        ...netWorthLoanParts(d),
        ...netWorthOtherLiabilityParts(),
    ];
    const assets = sumBy(parts, (p) => p.val);
    const liabilities = sumBy(lp, (p) => p.val);
    return { parts, lp, A: assets, L: liabilities, net: assets - liabilities };
}

/** One asset line per bank account or cash wallet, at its balance on the date (or now). */
function netWorthAccountParts(at) {
    return appState.accounts.map((account) => ({
        k: 'acct',
        id: account.id,
        name: account.name,
        grp: account.kind === 'Cash' ? 'Cash' : 'Bank accounts',
        val: accountBalance(account.id, at),
        ic: account.kind === 'Cash' ? 'wallet' : 'landmark',
    }));
}

/** The single "Mutual funds" asset line: every fund's holding value added up. */
function netWorthFundsPart(at) {
    let mf = 0;
    FUND_DEFINITIONS.forEach((f) => (mf += fundHoldings(f.id, at).val));
    return { k: 'mf', name: 'Mutual funds', grp: 'Investments', val: mf, ic: 'chart-line' };
}

/** Gold bought on or before the date. Past dates use an estimated rate that eases toward today's. */
function netWorthGoldPart(at, d) {
    const rate = at
        ? appState.goldRate.k24 *
          (0.5 + 0.5 * clamp(1 - monthsBetween(monthKeyOf(at), CURRENT_MONTH_KEY) / 70, 0, 1))
        : appState.goldRate.k24;
    return {
        k: 'gold',
        name: 'Gold',
        grp: 'Investments',
        val: sumBy(
            appState.gold.filter((goldHolding) => goldHolding.date <= d),
            (goldHolding) => (goldHolding.g * rate * goldHolding.karat) / 24,
        ),
        ic: 'gem',
    };
}

/** Fixed deposits that had started and not yet matured on the date, at their value then. */
function netWorthFdPart(d) {
    return {
        k: 'fd',
        name: 'Fixed deposits',
        grp: 'Investments',
        val: sumBy(appState.fds, (f) => (f.start <= d && fdMaturity(f) >= d ? fdValue(f, d) : 0)),
        ic: 'piggy-bank',
    };
}

/** PPF and EPF lines: today's balances, or the financial-year history interpolated to a past date. */
function netWorthRetirementParts(at) {
    if (!at) {
        return [
            { k: 'ppf', name: 'PPF', grp: 'Retirement', val: ppfBalance(), ic: 'shield-check' },
            { k: 'epf', name: 'EPF', grp: 'Retirement', val: epfBalance(), ic: 'building-2' },
        ];
    }
    const ph = calculatePpf().hist;
    const eh = calculateEpf().hist;
    const fy = financialYearOf(monthKeyOf(at));
    const p = ph.find((h) => h.fy == fy);
    const e = eh.find((h) => h.fy == fy);
    const fr = (monthsBetween(fy + '-04', monthKeyOf(at)) + 1) / 12;
    return [
        {
            k: 'ppf',
            name: 'PPF',
            grp: 'Retirement',
            val: p ? p.open + (p.close - p.open) * fr : 0,
            ic: 'shield-check',
        },
        {
            k: 'epf',
            name: 'EPF',
            grp: 'Retirement',
            val: e ? e.open + (e.close - e.open) * fr : 0,
            ic: 'building-2',
        },
    ];
}

/** One asset line per stock or ETF held on the date, at the last price the owner entered. */
function netWorthStockParts(d) {
    return appState.stocks
        .filter((holding) => !holding.date || holding.date <= d)
        .map((s) => ({
            k: 'stock',
            id: s.id,
            name: s.name,
            grp: 'Investments',
            val: s.qty * s.price,
            ic: 'trending-up',
        }));
}

/** One asset line per manual item (NPS, property ...) that existed on the date. */
function netWorthOtherAssetParts(d) {
    return appState.otherAssets
        .filter((otherAsset) => !otherAsset.date || otherAsset.date <= d)
        .map((o) => ({
            k: 'oa',
            id: o.id,
            name: o.name,
            grp: 'Other assets',
            val: o.val,
            ic: 'box',
            inv: !!o.inv,
        }));
}

/** One liability line per credit card: what is owed on it (never below zero). */
function netWorthCardParts(at) {
    return appState.cards.map((card) => ({
        k: 'card',
        id: card.id,
        name: card.name,
        grp: 'Credit cards',
        val: Math.max(0, cardOutstanding(card.id, at)),
        ic: 'credit-card',
    }));
}

/** One liability line per loan that had been disbursed by the date, at its outstanding balance. */
function netWorthLoanParts(d) {
    const parts = [];
    appState.loans.forEach((loan) => {
        const begun = loan.disb || addMonths(monthKeyOf(loan.first), -1) + loan.first.slice(7);
        if (d >= begun)
            parts.push({
                k: 'loan',
                id: loan.id,
                name: loan.name,
                grp: 'Loans',
                val: loanInfo(loan, d).out,
                ic: 'landmark',
            });
    });
    return parts;
}

/** One liability line per manual debt the owner entered. */
function netWorthOtherLiabilityParts() {
    return appState.otherLiabs.map((otherLiability) => ({
        k: 'ol',
        id: otherLiability.id,
        name: otherLiability.name,
        grp: 'Other debts',
        val: otherLiability.val,
        ic: 'file-minus',
    }));
}
