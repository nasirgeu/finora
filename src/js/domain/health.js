/**
 * Financial health score
 *
 * Seven weighted, explained components.
 */

function healthReport(atK) {
    const c = monthlyAggregates();
    const k = atK || CURRENT_MONTH_KEY;
    const L = healthPastMonths(c, k);
    const inc = sumBy(L, (b) => b.inc);
    const exp = sumBy(L, (b) => b.exp);
    const sr = inc ? ((inc - exp) / inc) * 100 : 0;
    const avgExp = exp / (L.length || 1);
    const liquid = healthLiquid(atK, k);
    const ef = avgExp ? liquid / avgExp : 0;
    const emi = healthMonthlyEmi(atK, k);
    const netInc = inc / (L.length || 1);
    const dti = netInc ? (emi / netInc) * 100 : 0;
    const comp = healthComponents({
        sr,
        ef,
        dti,
        budgets: appState.budgets.map((budget) => budgetInfo(budget)),
        cv: healthSavingsSwing(L),
        spread: healthSpread(),
        goalShare: healthGoalShare(),
    });
    const score = Math.round(sumBy(comp, (x) => x.s * x.w) / 100);
    return { score, comp, sr, ef, dti, avgExp };
}

/** The monthly aggregates of the (up to) 12 full months before month k. */
function healthPastMonths(c, k) {
    return c.keys
        .filter((x) => x < k)
        .slice(-12)
        .map((x) => c.by[x]);
}

/** Bank balances (plus FDs when looking at today) that could cover expenses. */
function healthLiquid(atK, k) {
    return (
        sumBy(appState.accounts, (a) =>
            accountBalance(a.id, atK ? dateInMonth(k, 31) : undefined),
        ) + (atK ? 0 : fdSummary().val)
    );
}

/** The EMIs of every loan that still has a balance (at the end of month k when looking back). */
function healthMonthlyEmi(atK, k) {
    return sumBy(appState.loans, (l) => {
        const li = loanInfo(l, atK ? dateInMonth(k, 28) : TODAY_KEY);
        return li.out > 0 ? l.emi : 0;
    });
}

/** How much monthly savings swing around their median, as a fraction of it (2 when there is no median). */
function healthSavingsSwing(L) {
    const savs = L.map((b) => b.sav).sort((a, b) => a - b);
    const med = savs[Math.floor(savs.length / 2)] || 0;
    const mad =
        [...savs.map((s) => Math.abs(s - med))].sort((a, b) => a - b)[
            Math.floor(savs.length / 2)
        ] || 0;
    return med > 0 ? mad / med : 2;
}

/** The investment asset classes held today and the share of the largest one. */
function healthSpread() {
    const N = netWorth();
    const inv = N.parts.filter((p) => p.grp !== 'Bank accounts' && p.grp !== 'Cash' && p.val > 0);
    const tot = sumBy(inv, (p) => p.val) || 1;
    const mx = inv.length ? Math.max(...inv.map((p) => p.val)) / tot : 1;
    return { count: inv.length, mx };
}

/** Average of every goal's on-track ratio, each capped at 1 (0 when there are no goals). */
function healthGoalShare() {
    const gl = appState.goals.map(goalInfo);
    return gl.length ? sumBy(gl, (g) => Math.min(1, g.onTrack)) / gl.length : 0;
}

/** The seven scored components (weights add up to 100), each with its value text and explanation. */
function healthComponents(m) {
    return [
        healthSavingsRateComp(m.sr),
        healthEmergencyComp(m.ef),
        healthDebtComp(m.dti),
        healthBudgetComp(m.budgets),
        healthStabilityComp(m.cv),
        healthDiversificationComp(m.spread),
        healthGoalComp(m.goalShare),
    ];
}

function healthSavingsRateComp(sr) {
    return {
        k: 'Savings rate',
        w: 20,
        s: clamp((sr / 30) * 100, 0, 100),
        v: formatPercent(sr, 0),
        why: 'Last 12 months: (income − expenses) ÷ income. 30% or more scores full marks.',
    };
}

function healthEmergencyComp(ef) {
    return {
        k: 'Emergency fund',
        w: 20,
        s: clamp((ef / 6) * 100, 0, 100),
        v: ef.toFixed(1) + ' months',
        why: 'Bank balances plus FDs ÷ average monthly expenses. Six months scores full marks.',
    };
}

function healthDebtComp(dti) {
    return {
        k: 'Debt-to-income',
        w: 15,
        s: clamp(100 - ((dti - 10) / 40) * 100, 0, 100),
        v: formatPercent(dti, 0) + ' of income',
        why: 'Monthly EMIs ÷ average monthly income. Under 10% scores full marks, 50% or more scores zero.',
    };
}

function healthBudgetComp(bi) {
    const within = bi.filter((b) => b.pct <= 100).length;
    return {
        k: 'Budget adherence',
        w: 15,
        s: bi.length ? (within / bi.length) * 100 : 100,
        v: within + ' of ' + bi.length + ' within limit',
        why: 'Share of category budgets that are not over their limit this period.',
    };
}

function healthStabilityComp(cv) {
    return {
        k: 'Cash flow stability',
        w: 10,
        s: clamp(100 - cv * 100, 0, 100),
        v: 'Typical swing ' + Math.round(cv * 100) + '%',
        why: 'How much monthly savings swing around their typical (median) value. One-off months like a bonus count less. Steadier savings score higher.',
    };
}

function healthDiversificationComp(spread) {
    return {
        k: 'Diversification',
        w: 10,
        s: clamp((spread.count / 5) * 60 + ((1 - spread.mx) * 40) / 0.7, 0, 100),
        v: spread.count + ' asset classes, largest ' + Math.round(spread.mx * 100) + '%',
        why: 'More asset classes and no single one above ~30% score higher.',
    };
}

function healthGoalComp(goalShare) {
    return {
        k: 'Goal progress',
        w: 10,
        s: goalShare * 100,
        v: Math.round(goalShare * 100) + '% on track',
        why: 'Current amount compared with where each goal should be by today, on a straight line from its start.',
    };
}
