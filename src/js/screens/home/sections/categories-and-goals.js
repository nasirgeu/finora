/**
 * Home sections: categories, allocation and goals
 *
 * The spending-by-category donut, the asset allocation card and the goal progress rings.
 */

/** Where money went in the chosen period: a donut of the top six categories plus "Other". */
function homeCategoriesSection(ctx) {
    const { ptx, ps, hl } = ctx;
    const o = {};
    ptx.filter((t) => t.type === 'expense').forEach((t) => {
        const mc = mainCategoryOfTx(t);
        o[mc] = (o[mc] || 0) + t.amt;
    });
    const it = Object.entries(o).sort((a, b) => b[1] - a[1]);
    const top = it.slice(0, 6).map(([k, v]) => ({ label: k, val: v, col: categoryIcon(k)[1] }));
    const rest = sumBy(it.slice(6), (e) => e[1]);
    if (rest) top.push({ label: 'Other', val: rest, col: '#b9b9be' });
    const body = top.length
        ? homeCategoryDonut(top, ps)
        : emptyView('chart-pie', 'No expenses in this period');
    return [
        `<div>`,
        `<div class="sh">`,
        `<span>Where money went · ${escapeHtml(hl)}`,
        `</span>`,
        `</div>`,
        `<div class="card">${body}</div>`,
        `</div>`,
    ].join('');
}

/** The donut with a legend of the categories and their share of spending. */
function homeCategoryDonut(top, ps) {
    const donut = donutChart({ items: top, size: 132, c1: formatMoneyShort(ps.exp), c2: 'spent' });
    const legend = top.map((i) => homeCategoryLegendRow(i, ps)).join('');
    return `<div class="flex" style="gap:14px">${donut}<div class="grow small">${legend}</div></div>`;
}

/** One legend line: colour dot, category name and its percentage; tapping opens that category. */
function homeCategoryLegendRow(i, ps) {
    const link = i.label !== 'Other' ? `data-act="catGo" data-c="${escapeHtml(i.label)}"` : '';
    return [
        `<div class="flex" style="justify-content:space-between;padding:2px 0;cursor:pointer" ${link}>`,
        [
            `<span class="flex" style="gap:6px;overflow:hidden">`,
            `<b style="width:9px;height:9px;border-radius:3px;background:${i.col};flex:none">`,
            `</b>`,
        ].join(''),
        [
            `<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(i.label)}</span>`,
            `</span>`,
        ].join(''),
        `<span class="sub">${Math.round((i.val / ps.exp) * 100)}%</span></div>`,
    ].join('');
}

/** Investment allocation as a stacked bar of asset classes. */
function homeAllocationSection() {
    const cl = invClasses().filter((c) => c.val > 0);
    const body = cl.length
        ? stackBar(cl.map((c) => ({ label: c.name, val: c.val, col: c.col })))
        : emptyView('chart-pie', 'No investments yet');
    return [
        `<div>`,
        `<div class="sh">`,
        `<span>Investment allocation</span>`,
        `<a ${navAttrs('inv')}>Portfolio</a>`,
        `</div>`,
        `<div class="card">${body}</div>`,
        `</div>`,
    ].join('');
}

/** Up to four goals as progress rings. */
function homeGoalsSection() {
    const G = appState.goals.map(goalInfo);
    const body = G.length
        ? [
              `<div class="flex" style="justify-content:space-around;gap:8px;flex-wrap:wrap">${G.slice(0, 4).map(homeGoalRing).join('')}</div>`,
          ].join('')
        : emptyView('target', 'No goals yet');
    return [
        `<div>`,
        `<div class="sh">`,
        `<span>Goals</span>`,
        `<a ${navAttrs('goals')}>All goals</a>`,
        `</div>`,
        `<div class="card">${body}</div>`,
        `</div>`,
    ].join('');
}

/** One goal: progress ring, name and estimated completion. */
function homeGoalRing(g) {
    return [
        [
            `<div style="text-align:center;cursor:pointer;width:88px" ${navAttrs('goals')}>`,
            progressRing(g.pct, 64, g.pct >= 100 ? 'var(--pos)' : 'var(--acc)', 7),
        ].join(''),
        `<div class="tiny" style="margin-top:4px;font-weight:500">${escapeHtml(g.name)}</div>`,
        `<div class="tiny sub">${g.est ? 'Est. ' + monthLabel(g.est) : '—'}</div></div>`,
    ].join('');
}
