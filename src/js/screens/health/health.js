/**
 * Health score screen
 *
 * Explains each component of the health score.
 */

screens.health = () => {
    const h = healthReport();
    const ks = monthlyAggregates().keys.slice(-7, -1);
    const hist = ks.map((k) => ({ k, s: healthReport(k).score }));
    const weak = h.comp.slice().sort((a, b) => a.s - b.s);
    // The sections are joined with a newline and a space, exactly as the old single template did.
    return {
        title: 'Health score',
        body: [
            healthScoreCard(h),
            healthTrendSection(hist),
            healthBreakdownSection(h),
            healthTipsSection(h, weak),
        ].join('\n '),
    };
};

/** Colour for a score: green from 70, amber from 50, red below. */
function healthScoreColor(score) {
    return score >= 70 ? 'var(--pos)' : score >= 50 ? 'var(--warn)' : 'var(--neg)';
}

/** Word for a score: Excellent, Good, Fair or Needs attention. */
function healthScoreWord(score) {
    return score >= 80
        ? 'Excellent'
        : score >= 70
          ? 'Good'
          : score >= 50
            ? 'Fair'
            : 'Needs attention';
}

/** The big ring with the overall score and its one-word verdict. */
function healthScoreCard(h) {
    return [
        [
            `<div class="card" style="text-align:center">`,
            progressRing(h.score, 130, healthScoreColor(h.score), 12, h.score),
        ].join(''),
        `<div style="font-weight:600;font-size:17px;margin-top:6px">${healthScoreWord(h.score)}</div>`,
        `<div class="small sub">Out of 100 · weighted average of seven measures</div></div>`,
    ].join('');
}

/** Line chart of the score at each of the last six month ends. */
function healthTrendSection(hist) {
    const chart = lineChart({
        labels: hist.map((x) => monthLabel(x.k)),
        series: [{ name: 'Score', col: 'var(--acc)', vals: hist.map((x) => x.s), area: true }],
        h: 110,
    });
    return [
        `<div class="sh">Trend · last 6 months</div><div class="card">${chart}`,
        [
            `<div`,
            ` class="tiny sub">Past scores use balances and spending as they were at each month end.</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Colour name for one component's score: positive from 70, warning from 40, negative below. */
function healthComponentTone(s) {
    return s >= 70 ? 'pos' : s >= 40 ? 'warn' : 'neg';
}

/** The "How it's calculated" list: one row per scored component. */
function healthBreakdownSection(h) {
    return [
        `<div class="sh">How it’s calculated</div>`,
        `<div class="list">${h.comp.map(healthComponentRow).join('')}</div>`,
    ].join('');
}

/** One component: name, weight and score, its value text, a bar and the reason it is scored this way. */
function healthComponentRow(c) {
    const tone = healthComponentTone(c.s);
    return [
        [
            `<div class="li noic" style="display:block">`,
            `<div class="flex" style="justify-content:space-between">`,
        ].join(''),
        [
            `<b>${c.k}</b>`,
            `<span class="small sub">weight ${c.w}% · <b class="${tone}">`,
            `${Math.round(c.s)}`,
            `</b>`,
            `</span>`,
            `</div>`,
        ].join(''),
        `<div class="small" style="margin:4px 0 6px">${escapeHtml(c.v)}</div>`,
        progressBar(c.s, c.s >= 70 ? 'var(--pos)' : c.s >= 40 ? 'var(--warn)' : 'var(--neg)'),
        `<div class="tiny sub" style="margin-top:6px">${c.why}</div></div>`,
    ].join('');
}

/** One practical tip for each component, keyed by the component's name. */
function healthTips(h) {
    return {
        'Savings rate': 'Automate a transfer to savings on salary day, before you spend.',
        'Emergency fund': `Build liquid savings to ${formatMoney(h.avgExp * 6, { show: true })} (6 months of expenses).`,
        'Debt-to-income': 'Prepay the highest-rate loan first — the personal loan at 12.5%.',
        'Budget adherence': 'Review the categories over limit and raise or tighten them.',
        'Cash flow stability': 'Smooth out big one-off spends by saving for them in advance.',
        Diversification: 'Avoid having more than a third of assets in one class.',
        'Goal progress': 'Increase monthly contributions to goals that are behind.',
    };
}

/** The three weakest components with a tip for each. */
function healthTipsSection(h, weak) {
    const tips = healthTips(h);
    const rows = weak
        .slice(0, 3)
        .map((c) =>
            listItem({
                icon: actionChip('lightbulb', '#a46400'),
                t1: c.k,
                t2: `<span style="white-space:normal">${tips[c.k]}</span>`,
            }),
        )
        .join('');
    return `<div class="sh">What would help most</div><div class="list">${rows}</div>`;
}
