/**
 * Home sections: net worth and overview
 *
 * The net worth card with its monthly and yearly change, and the overall progress overview
 * with totals and rates.
 */

/** The net worth hero card: figure, monthly change, savings tabs and the assets / liabilities footer. */
function homeNetWorthSection(ctx) {
    // The parts are joined with a newline and two spaces, exactly as the old single template did.
    return [
        homeNetWorthHead(ctx.N),
        homeNetWorthChange(ctx.chg, ctx.prev),
        savedBlock() + homeNetWorthFooter(ctx.N),
    ].join('\n  ');
}

/** Opens the hero card: the hide-amounts eye and the net worth figure. */
function homeNetWorthHead(N) {
    const hidden = appState.set.hide;
    return [
        [
            `<div class="hero tap span" ${navAttrs('networth')}>`,
            `<button class="eye" data-act="hide" aria-label="${hidden ? 'Show' : 'Hide'} amounts">`,
            iconSvg(hidden ? 'eye-off' : 'eye'),
            `</button>`,
        ].join(''),
        `<div class="l">Net worth</div><div class="big" style="margin:4px 0 2px">${formatMoney(N.net)}</div>`,
    ].join('');
}

/** The "▲ ₹x (y%) this month" line, hidden together with the amounts. */
function homeNetWorthChange(chg, prev) {
    if (appState.set.hide) return '';
    const pct = prev
        ? '(' + formatPercentSigned(Math.abs((chg / Math.abs(prev)) * 100)) + ') '
        : '';
    return [
        [
            `<div class="nwchg" style="color:${chg >= 0 ? '#8CF2B4' : '#FFB4AE'}">`,
            `<span>${chg >= 0 ? '▲' : '▼'}</span>`,
            `<b>${formatMoneyShort(Math.abs(chg))}</b>`,
        ].join(''),
        `<span style="color:#E0E7FF">${pct}this month</span></div>`,
    ].join('');
}

/** Closes the hero card with the assets and liabilities totals. */
function homeNetWorthFooter(N) {
    return [
        [
            `<div class="svf">`,
            `<div>`,
            `<div class="k">Assets</div>`,
            `<div class="num" style="font-weight:600">${formatMoneyShort(N.A)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div>`,
            `<div class="k">Liabilities</div>`,
            `<div class="num" style="font-weight:600">${formatMoneyShort(N.L)}</div>`,
            `</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Overview for the chosen period: income, expenses, savings, the spending bar and a few rates. */
function homeOverviewSection(ctx) {
    const { hl, hn, ps } = ctx;
    const bud =
        homePeriod === 'cur'
            ? sumBy(appState.budgets, (b) => Math.max(0, budgetInfo(b).left))
            : null;
    const spendBar = progressBar(
        ps.inc ? (ps.exp / ps.inc) * 100 : 0,
        ps.exp > ps.inc ? 'var(--neg)' : 'var(--acc)',
    );
    // The parts are joined with a newline and two spaces, exactly as the old single template did.
    return [
        homeOverviewHead(hl),
        homeOverviewTotals(ps),
        `<div style="margin:10px 0 6px">${spendBar}</div>`,
        homeOverviewRates(ps, hn, bud),
    ].join('\n  ');
}

/** Opens the Overview section: heading, the period switch and the start of the card. */
function homeOverviewHead(hl) {
    return [
        `<div class="span">`,
        `<div class="sh">`,
        `<span>Overview · ${escapeHtml(hl)}`,
        `</span>`,
        `<a ${navAttrs('an')}>Analytics</a>`,
        `</div>`,
        segmentedControl('hp', HOME_PERIODS, homePeriod),
        `<div class="card">`,
    ].join('');
}

/** Income, expenses and savings (with where the savings went) for the period. */
function homeOverviewTotals(ps) {
    return [
        [
            `<div class="g3">`,
            `<div>`,
            `<div class="tiny sub">Income</div>`,
            `<div class="num pos" style="font-weight:600">${formatMoneyShort(ps.inc)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div>`,
            `<div class="tiny sub">Expenses</div>`,
            `<div class="num" style="font-weight:600">${formatMoneyShort(ps.exp)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div>`,
            `<div class="tiny sub">Savings</div>`,
            `<div class="num" style="font-weight:600">${formatMoneyShort(ps.sav)}</div>`,
        ].join(''),
        [
            `<div class="tiny sub">Put aside ${formatMoneyShort(ps.inv || 0)} · Debt ${formatMoneyShort(ps.debt || 0)} · In bank ${formatMoneyShort(ps.kept || 0)}`,
            `</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Savings rate, average monthly expenses and budget left; closes the section. */
function homeOverviewRates(ps, hn, bud) {
    const tone = !ps.inc ? '' : ps.rate >= 20 ? 'pos' : ps.rate < 0 ? 'neg' : '';
    const avg =
        hn > 1 ? `<span>Avg expenses <b>${formatMoneyShort(ps.exp / hn)}</b>/mo</span>` : '';
    const left = bud != null ? `<span>Budget left <b>${formatMoneyShort(bud)}</b></span>` : '';
    return [
        [
            `<div class="flex small sub" style="justify-content:space-between;flex-wrap:wrap;gap:4px">`,
            `<span>Savings rate <b class="${tone}">`,
            ps.inc ? formatPercent(ps.rate, 0) : '—',
            `</b>`,
            `</span>`,
        ].join(''),
        `${avg}${left}</div></div></div>`,
    ].join('');
}
