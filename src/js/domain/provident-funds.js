/**
 * PPF and EPF
 *
 * Balances grown at the entered rate, with an optional manual override.
 */

function calculatePpf() {
    const p = appState.ppf;
    const fy0 = financialYearOf(monthKeyOf(p.asOf));
    const fyN = financialYearOf(CURRENT_MONTH_KEY);
    let bal = p.bal0;
    const hist = [];
    const contribIn = (fy) =>
        sumBy(
            appState.txns.filter(
                (transaction) =>
                    transaction.to === 'ppf' && financialYearOf(monthKeyOf(transaction.date)) == fy,
            ),
            (t) => t.amt,
        );
    for (let fy = fy0; fy <= fyN; fy++) {
        const c = contribIn(fy);
        const it = (bal * p.rate) / 100;
        if (fy < fyN) {
            hist.push({ fy, open: bal, contrib: c, int: it, close: bal + c + it });
            bal += c + it;
        } else {
            const mo = monthsBetween(fy + '-04', CURRENT_MONTH_KEY) + 1;
            hist.push({
                fy,
                open: bal,
                contrib: c,
                int: (it * mo) / 12,
                close: bal + c,
                accr: true,
            });
            bal += c;
            return { bal, accr: (it * mo) / 12, hist, fyc: c };
        }
    }
    return { bal, accr: 0, hist, fyc: 0 };
}

function ppfBalance() {
    const p = appState.ppf;
    if (p.manual)
        return (
            p.manual.bal +
            sumBy(
                appState.txns.filter(
                    (transaction) => transaction.to === 'ppf' && transaction.date > p.manual.d,
                ),
                (t) => t.amt,
            )
        );
    return calculatePpf().bal;
}

function calculateEpf() {
    const e = appState.epf;
    let bal = e.bal0;
    const hist = [];
    const fy0 = financialYearOf(monthKeyOf(e.asOf));
    const fyN = financialYearOf(CURRENT_MONTH_KEY);
    for (let fy = fy0; fy <= fyN; fy++) {
        const recs = appState.sal.filter((payslip) => financialYearOf(payslip.m) == fy);
        let emp = 0;
        let er = 0;
        let w = 0;
        recs.forEach((payslip) => {
            const a = payslip.pf;
            const b = Math.round(payslip.basic * 0.0367);
            emp += a;
            er += b;
            w += ((a + b) * (monthsBetween(payslip.m, fy + 1 + '-03') + 0)) / 12;
        });
        const it = ((bal * 1 + w) * e.rate) / 100;
        if (fy < fyN) {
            hist.push({ fy, open: bal, emp, er, int: it, close: bal + emp + er + it });
            bal += emp + er + it;
        } else {
            hist.push({ fy, open: bal, emp, er, int: 0, close: bal + emp + er, accr: true });
            bal += emp + er;
        }
    }
    const last = appState.sal[appState.sal.length - 1] || { pf: 0, basic: 0 };
    return {
        bal,
        hist,
        monthly: {
            emp: last.pf,
            er: Math.round(last.basic * 0.0367),
            eps: Math.min(1250, Math.round(last.basic * 0.0833)),
        },
    };
}

function epfBalance() {
    const e = appState.epf;
    if (e.manual) {
        const after = appState.sal.filter((payslip) => payslip.m > monthKeyOf(e.manual.d));
        return (
            e.manual.bal +
            sumBy(after, (payslip) => payslip.pf + Math.round(payslip.basic * 0.0367))
        );
    }
    return calculateEpf().bal;
}
