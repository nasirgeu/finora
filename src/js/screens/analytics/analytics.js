/**
 * Analytics screen
 *
 * The Analytics screen entry, its mode and range chips, and the pieces shared by every view:
 * stat tiles, the savings split and the category sections.
 */

/** The period switch at the top: [mode, label]. */
const ANALYTICS_MODES = [
    ['month', 'Month'],
    ['year', 'Year'],
    ['life', 'Lifetime'],
    ['range', 'Custom'],
];

/** The quick range chips of the custom range: [label, days]. */
const ANALYTICS_RANGE_CHIPS = [
    ['30 days', 30],
    ['90 days', 90],
    ['6 months', 182],
    ['1 year', 365],
];

screens.an = (params) => {
    if (params && params.mode && !params.used) {
        analyticsState.mode = params.mode;
        if (params.k) analyticsState.k = params.k;
        params.used = 1;
    }
    const c = monthlyAggregates();
    const body = analyticsModeBody(c);
    return {
        title: 'Analytics',
        right: `<button class="nbtn" ${navAttrs('reports')} aria-label="Reports">${iconSvg('file-chart-column')}</button>`,
        body: segmentedControl('anMode', ANALYTICS_MODES, analyticsState.mode) + body,
    };
};

/** The body for the chosen mode: month, year, lifetime, or (anything else) the custom range. */
function analyticsModeBody(c) {
    if (analyticsState.mode === 'month') return analyticsMonthBody();
    if (analyticsState.mode === 'year') return analyticsYearBody(c);
    if (analyticsState.mode === 'life') return analyticsLifeBody(c);
    return analyticsRangeBody();
}

/** A summary tile that opens the matching transactions when tapped; `extra` goes under the value. */
function analyticsOpenStat(type, label, tone, value, extra) {
    return [
        [
            `<div class="stat" role="button" tabindex="0" style="cursor:pointer" data-act="anOpen" data-t="${type}">`,
        ].join(''),
        [
            `<div class="l">${label}</div>`,
            `<div class="v${tone ? ' ' + tone : ''}">`,
            `${value}`,
            `</div>`,
            `${extra || ''}`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** A plain summary tile: label and value (the value is coloured by `tone` when given). */
function analyticsStat(label, tone, value) {
    return [
        `<div class="stat">`,
        `<div class="l">${label}</div>`,
        `<div class="v${tone ? ' ' + tone : ''}">`,
        `${value}`,
        `</div>`,
        `</div>`,
    ].join('');
}

/** "Put aside · Debt · In bank" under a Savings tile; amounts are formatted by `fmt` (M or MS). */
function analyticsSavingsSplit(s, fmt) {
    return [
        `<div class="tiny sub">Put aside ${fmt(s.sinv)} · Debt ${fmt(s.sdebt)} · In bank ${fmt(s.skept)}`,
        `</div>`,
    ].join('');
}

/** The two sections that close every mode: spending by category and by payment method. */
function analyticsCategorySections(s, heading) {
    return [
        `<div class="sh">${heading}</div>`,
        donutBlock(s.cats, s.exp),
        `<div class="sh">By payment method</div>`,
        methBlock(s.meth),
    ].join('');
}
