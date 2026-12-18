/**
 * Loans
 *
 * Outstanding balance comes only from recorded EMI and prepayment transactions.
 */

function loanPays(l, at) {
    return appState.txns
        .filter((transaction) => transaction.loan == l.id && (!at || transaction.date <= at))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

/** Replays the recorded EMI and prepayment transactions: balance, interest and principal paid, and history rows. */
function loanHistory(l, at, r) {
    let b = l.P;
    let intPaid = 0;
    let prinPaid = 0;
    let emis = 0;
    let pre = 0;
    const hist = [];
    for (const t of loanPays(l, at)) {
        if (t.cat === 'Loan principal') {
            const p = Math.min(b, t.amt);
            const ii = t.int || 0;
            b -= p;
            intPaid += ii;
            prinPaid += p;
            emis++;
            hist.push({ i: emis, date: t.date, emi: p + ii, int: ii, prin: p, bal: b, past: 1 });
            continue;
        }
        if (t.cat === 'Loan prepayment') {
            const p = Math.min(b, t.amt);
            b -= p;
            prinPaid += p;
            pre += p;
            hist.push({
                i: 'P',
                date: t.date,
                emi: t.amt,
                int: 0,
                prin: p,
                bal: b,
                past: 1,
                pre: 1,
            });
            continue;
        }
        const it = b * r;
        const ip = Math.min(it, t.amt);
        const p = Math.min(b, Math.max(0, t.amt - it));
        b -= p;
        intPaid += ip;
        prinPaid += p;
        emis++;
        hist.push({ i: emis, date: t.date, emi: t.amt, int: ip, prin: p, bal: b, past: 1 });
    }
    return { b, intPaid, prinPaid, emis, pre, hist };
}

/** The EMIs still to pay from balance `b`, one row per month on the loan's EMI day. */
function loanProjection(l, b, emis, r, e) {
    const fm = monthKeyOf(l.first);
    const dd = +l.first.slice(8);
    const proj = [];
    let bb = b;
    let k = emis;
    while (bb > 0.5 && proj.length < 600) {
        const it = bb * r;
        const p = Math.min(bb, e - it);
        if (p <= 0) break;
        bb -= p;
        proj.push({
            i: k + 1,
            date: dateInMonth(addMonths(fm, k), dd),
            emi: Math.round(p + it),
            int: it,
            prin: p,
            bal: Math.max(0, bb),
        });
        k++;
    }
    return proj;
}

function loanInfo(l, at = TODAY_KEY) {
    const r = l.rate / 1200;
    const e = l.emi || computeEmi(l.P, l.rate, l.n);
    const { b, intPaid, prinPaid, emis, pre, hist } = loanHistory(l, at, r);
    const proj = loanProjection(l, b, emis, r, e);
    const out = Math.max(0, b);
    const sc = [...hist, ...proj];
    const nxt = proj[0];
    return {
        sc,
        hist,
        proj,
        paid: emis,
        pre,
        out,
        next: nxt,
        overdue: !!(nxt && nxt.date < TODAY_KEY && !at),
        intPaid,
        prinPaid,
        totInt: intPaid + sumBy(proj, (x) => x.int),
        left: proj.length,
        pct: l.P ? (prinPaid / l.P) * 100 : 0,
        end: proj.length
            ? proj[proj.length - 1].date
            : hist.length
              ? hist[hist.length - 1].date
              : l.first,
    };
}
