/**
 * Loan maths
 *
 * EMI formula and amortisation schedule.
 */

const computeEmi = (P, rate, n) => {
    const r = rate / 1200;
    return r ? Math.round((P * r * (1 + r) ** n) / ((1 + r) ** n - 1)) : Math.round(P / n);
};

function amortisationSchedule(l) {
    const r = l.rate / 1200;
    const e = l.emi || computeEmi(l.P, l.rate, l.n);
    let b = l.P;
    const out = [];
    const fm = monthKeyOf(l.first);
    const dd = +l.first.slice(8);
    for (let i = 0; i < l.n && b > 0.5; i++) {
        const it = b * r;
        let pr = Math.min(b, e - it);
        b -= pr;
        out.push({
            i: i + 1,
            date: dateInMonth(addMonths(fm, i), dd),
            emi: Math.round(pr + it),
            int: it,
            prin: pr,
            bal: Math.max(0, b),
        });
    }
    return out;
}
