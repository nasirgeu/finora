/**
 * Fixed deposits
 *
 * FD value on any date, maturity and totals.
 */

function fdValue(fixedDeposit, date = TODAY_KEY) {
    if (date < fixedDeposit.start) return 0;
    const end = fdMaturity(fixedDeposit);
    const days = Math.min(
        daysBetween(fixedDeposit.start, date),
        daysBetween(fixedDeposit.start, end),
    );
    return (
        fixedDeposit.P *
        (1 + fixedDeposit.rate / 100 / fixedDeposit.comp) ** ((fixedDeposit.comp * days) / 365)
    );
}

function fdMaturity(f) {
    return addMonths(monthKeyOf(f.start), f.months) + f.start.slice(7);
}

function fdSummary() {
    const h = appState.fds.map((fixedDeposit) => ({
        ...fixedDeposit,
        val: fdValue(fixedDeposit),
        mat: fdMaturity(fixedDeposit),
        matAmt: fdValue(fixedDeposit, fdMaturity(fixedDeposit)),
        left: daysBetween(TODAY_KEY, fdMaturity(fixedDeposit)),
    }));
    return { h, inv: sumBy(h, (x) => x.P), val: sumBy(h, (x) => x.val) };
}
