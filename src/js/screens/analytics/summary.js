/**
 * Analytics summary
 *
 * Totals, category donut, method split and category chips.
 */

let analyticsState = {
    mode: 'month',
    k: addMonths(CURRENT_MONTH_KEY, 0),
    y: +CURRENT_MONTH_KEY.slice(0, 4),
    from: addDays(TODAY_KEY, -90),
    to: TODAY_KEY,
    cats: [],
    dsel: null,
};

function catFilt(t) {
    return !analyticsState.cats.length || analyticsState.cats.includes(mainCategoryOfTx(t));
}

function analyticsSummary(tx, months, whole) {
    const inc = sumBy(
        tx.filter((t) => t.type === 'income'),
        (t) => t.amt,
    );
    const exp = sumBy(
        tx.filter((t) => t.type === 'expense' && catFilt(t)),
        (t) => t.amt,
    );
    const { cats, meth } = analyticsSplitExpenses(tx);
    const ds = tx.map((t) => t.date).sort();
    const { iv, dv } = analyticsSavedSplit(ds, whole, inc, exp);
    const sv = analyticsSavedTotal(ds, whole, inc, exp);
    return {
        inc,
        exp,
        sav: sv,
        sinv: iv,
        sdebt: dv,
        skept: Math.max(0, sv - iv - dv),
        rate: inc ? (sv / inc) * 100 : 0,
        cats,
        meth,
        n: tx.length,
    };
}

/** Expenses (within the category filter) added up by main category and by payment method. */
function analyticsSplitExpenses(tx) {
    const cats = {};
    const meth = {};
    tx.filter((t) => t.type === 'expense' && catFilt(t)).forEach((t) => {
        const mc = mainCategoryOfTx(t);
        cats[mc] = (cats[mc] || 0) + t.amt;
        meth[t.method] = (meth[t.method] || 0) + t.amt;
    });
    return { cats, meth };
}

/** The monthly aggregates from the month of the first date to the month of the last (dates are sorted). */
function analyticsMonthsSpanned(ds) {
    const c = monthlyAggregates();
    const months = [];
    for (let k = monthKeyOf(ds[0]); k <= monthKeyOf(ds[ds.length - 1]); k = addMonths(k, 1)) {
        if (c.by[k]) months.push(c.by[k]);
    }
    return months;
}

/** How much of the saving was put aside (investments) and how much repaid debt. */
function analyticsSavedSplit(ds, whole, inc, exp) {
    if (!ds.length) return { iv: 0, dv: 0 };
    if (whole !== false) {
        let iv = 0;
        let dv = 0;
        analyticsMonthsSpanned(ds).forEach((b) => {
            iv += b.inv;
            dv += b.debt;
        });
        return { iv, dv };
    }
    const cs = capSavings(
        investedSavingsIn(ds[0], ds[ds.length - 1]),
        debtRepaidSavingsIn(ds[0], ds[ds.length - 1]),
        inc,
        exp,
    );
    return { iv: cs.inv, dv: cs.debt };
}

/** The total saved: the months' savings added up, or income minus spending for a custom range. */
function analyticsSavedTotal(ds, whole, inc, exp) {
    if (!ds.length) return 0;
    if (whole !== false) {
        let sv = 0;
        analyticsMonthsSpanned(ds).forEach((b) => {
            sv += b.sav;
        });
        return sv;
    }
    return Math.max(0, inc - exp);
}

function donutBlock(cats, total) {
    const items = Object.entries(cats).sort((a, b) => b[1] - a[1]);
    const top = items.slice(0, 7);
    const rest = sumBy(items.slice(7), (x) => x[1]);
    const di = top.map(([k, v]) => ({ label: k, val: v, col: categoryIcon(k)[1] }));
    if (rest) di.push({ label: 'Other', val: rest, col: '#b9b9be' });
    const donut = donutChart({
        items: di,
        size: 150,
        c1: formatMoneyShort(total),
        c2: 'spent',
        act: 'anCat',
    });
    const legend = di.map((i) => analyticsDonutLegendRow(i, total)).join('');
    return [
        [
            `<div class="card">`,
            `<div class="flex" style="gap:14px;align-items:center">`,
            `${donut}`,
            `<div class="grow small">${legend}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="tiny sub"`,
            ` style="margin-top:6px">Tap a category to filter. Investments and transfers are not counted as spending.</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** One legend line of the category donut: colour dot, name and share; tapping it filters by that category. */
function analyticsDonutLegendRow(i, total) {
    const link = i.label !== 'Other' ? `data-act="anCat" data-v="${escapeHtml(i.label)}"` : '';
    const share = total ? Math.round((i.val / total) * 100) : 0;
    return [
        `<div class="flex" style="justify-content:space-between;padding:3px 0;cursor:pointer" ${link}>`,
        [
            `<span class="flex" style="gap:6px;overflow:hidden">`,
            `<b style="width:9px;height:9px;border-radius:3px;background:${i.col};flex:none">`,
            `</b>`,
        ].join(''),
        [
            `<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(i.label)}</span>`,
            `</span>`,
        ].join(''),
        `<span class="sub num">${share}%</span></div>`,
    ].join('');
}

function methBlock(meth) {
    return [
        `<div class="card">`,
        horizontalBars(
            Object.entries(meth)
                .sort((a, b) => b[1] - a[1])
                .map(([k, v], i) => ({ label: k, val: v, col: CHART_PALETTE[i], dot: 1 })),
        ),
        `</div>`,
    ].join('');
}

function catChips() {
    const selected = analyticsState.cats
        .map(
            (c) =>
                `<button class="chip on" data-act="anCat" data-v="${escapeHtml(c)}">${escapeHtml(c)} ${iconSvg('x')}</button>`,
        )
        .join('');
    return [
        [
            `<div class="chips">`,
            `<button class="chip ${analyticsState.cats.length ? '' : 'on'}" data-act="anCatClr">All categories</button>`,
        ].join(''),
        `${selected}<button class="chip" data-act="anCatPick">${iconSvg('plus')}Category</button></div>`,
    ].join('');
}
