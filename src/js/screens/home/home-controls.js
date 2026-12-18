/**
 * Home controls and the safe-to-spend sheet
 *
 * Handlers for the period switch, hide-balances toggle and trend range, plus the sheet that
 * explains how safe-to-spend is worked out.
 */

actions.hp = (dataset) => {
    homePeriod = dataset.v;
    rerender();
};

actions.hide = (dataset, element, event) => {
    event.stopPropagation();
    appState.set.hide = !appState.set.hide;
    saveState();
    rerender();
};

actions.ive = (dataset) => {
    homeTrendMonths = dataset.v;
    rerender();
};

actions.safeInfo = () => {
    const s = safeToSpend();
    sheet({
        title: 'Safe to spend',
        body: homeSafeInfoBody(s),
    });
};

/** Sheet body explaining how safe to spend is worked out, plus the bills still due this period. */
function homeSafeInfoBody(s) {
    const intro = noteBox(
        'This is a planning estimate based on what Finora knows. It is not your available bank balance.',
        'info',
    );
    const hint = `<p class="hint">Change the savings target and the budget period start day in Settings.</p>`;
    // The two parts are joined with a newline and two spaces, exactly as the old single template did.
    return [intro + homeSafeBreakdown(s), homeSafeDueList(s) + hint].join('\n  ');
}

/** The step-by-step sum: income, minus spent, bills, SIPs and the savings target, equals what is left. */
function homeSafeBreakdown(s) {
    const target = Math.max(0, s.inc - s.spent - s.commit - s.sips - s.remaining);
    return [
        [
            `<div class="card">`,
            `<div class="row">`,
            `<span>Income this period</span>`,
            `<b class="num">${formatMoney(s.inc)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><span>− Already spent</span><b class="num">${formatMoney(s.spent)}</b></div>`,
        [
            `<div class="row">`,
            `<span>− Bills, EMIs and premiums still due</span>`,
            `<b class="num">${formatMoney(s.commit)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><span>− SIPs still due</span><b class="num">${formatMoney(s.sips)}</b></div>`,
        [
            `<div class="row">`,
            `<span>− Savings target (${appState.set.saveRate}% of income, net of SIPs)</span>`,
            `<b class="num">${formatMoney(target)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><b>= Left for the period</b><b class="num">${formatMoney(s.remaining)}</b></div>`,
        [
            `<div class="row">`,
            `<span>÷ ${s.p.left} days left (to ${dateLabelShort(s.p.e)})</span>`,
            `<b class="num">`,
            `${formatMoney(s.daily)}/day</b>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** The list of bills and EMIs still due this period, or nothing when there are none. */
function homeSafeDueList(s) {
    if (!s.up.length) return '';
    const rows = s.up
        .map((e) =>
            listItem({
                icon: actionChip(e.ic, '#8E8E93'),
                t1: escapeHtml(e.name),
                t2: relativeDayLabel(e.d),
                rt: formatMoney(e.amt),
            }),
        )
        .join('');
    return `<div class="sh">Still due this period</div><div class="list">${rows}</div>`;
}
