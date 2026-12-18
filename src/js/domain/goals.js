/**
 * Goals
 *
 * Goal progress and projected completion.
 */

function goalInfo(goal) {
    let cur = 0;
    if (goal.link === 'mf') cur = mutualFundSummary().val;
    else if (goal.link && goal.link.startsWith('acct:')) cur = accountBalance(goal.link.slice(5));
    cur += sumBy(goal.contribs, (c) => c.amt);
    const left = Math.max(0, goal.target - cur);
    const mo = Math.max(1, monthsBetween(CURRENT_MONTH_KEY, monthKeyOf(goal.date)));
    const need = left / mo;
    const st =
        goal.created ||
        (goal.contribs[0] ? goal.contribs[0].d : addMonths(CURRENT_MONTH_KEY, -12) + '-01');
    const span = Math.max(1, daysBetween(st, goal.date));
    const el = clamp(daysBetween(st, TODAY_KEY) / span, 0.05, 1);
    const rate =
        goal.monthly ||
        sumBy(
            goal.contribs.filter((c) => daysBetween(c.d, TODAY_KEY) <= 183),
            (c) => c.amt,
        ) / 6;
    const estM = left <= 0 ? 0 : rate > 0 ? Math.ceil(left / rate) : null;
    return {
        ...goal,
        cur,
        left,
        mo,
        need,
        rate,
        estM,
        est: estM == null ? null : addMonths(CURRENT_MONTH_KEY, estM),
        pct: goal.target ? Math.min(100, (cur / goal.target) * 100) : 0,
        onTrack: goal.target ? cur / goal.target / el : 0,
    };
}
