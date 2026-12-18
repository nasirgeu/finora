/**
 * Home section: safe to spend
 *
 * The safe-to-spend card: what is left after upcoming bills, with the rows that explain it.
 */

/** Safe to spend: what is left for today and the period. */
function homeSafeSection() {
    const s = safeToSpend();
    // The parts are joined with a newline and two spaces, exactly as the old single template did.
    return [
        homeSafeHead(s),
        homeSafeRows(s),
        [
            `<div class="tiny sub"`,
            ` style="margin-top:6px">A planning estimate, not your available bank balance.</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('\n  ');
}

/** Opens the card: a ring showing today's spend against the daily limit, and what is left today. */
function homeSafeHead(s) {
    const used = s.daily ? clamp((1 - s.today / Math.max(1, s.daily)) * 100, 0, 100) : 0;
    const ringColor = s.safeToday > 0 ? 'var(--pos)' : 'var(--neg)';
    return [
        `<div><div class="sh"><span>Safe to spend</span><a data-act="safeInfo">How it works</a></div>`,
        `<div class="card"><div class="flex" style="gap:14px">${progressRing(used, 74, ringColor, 8, '')}`,
        [
            `<div class="grow">`,
            `<div class="tiny sub">Left for today</div>`,
            `<div class="big num" style="font-size:28px">${formatMoney(s.safeToday)}</div>`,
        ].join(''),
        `<div class="small sub">Daily limit ${formatMoney(s.daily)} · spent today ${formatMoney(s.today)}</div></div></div>`,
    ].join('');
}

/** Left for the period, bills and EMIs still due, and days left. */
function homeSafeRows(s) {
    return [
        [
            `<div class="row small" style="margin-top:8px">`,
            `<span class="sub">Left for this period</span>`,
            `<b class="num">${formatMoney(Math.max(0, s.remaining))}</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row small">`,
            `<span class="sub">Bills and EMIs still due</span>`,
            `<b class="num">${formatMoney(s.commit)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row small"><span class="sub">Days left</span><b>${s.p.left} of ${s.p.days}</b></div>`,
    ].join('');
}
