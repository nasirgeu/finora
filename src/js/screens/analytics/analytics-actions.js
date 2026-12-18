/**
 * Analytics actions
 *
 * Handlers for switching mode, moving between months and years, opening a stat, filtering by
 * category and setting a custom range.
 */

actions.anMode = (dataset) => {
    analyticsState.mode = dataset.v;
    rerender();
};

actions.anK = (dataset) => {
    const n = addMonths(analyticsState.k, +dataset.d);
    if (n <= CURRENT_MONTH_KEY && n >= appState.start) {
        analyticsState.k = n;
        rerender();
    }
};

actions.anY = (dataset) => {
    analyticsState.y = +dataset.v;
    rerender();
};

actions.anOpen = (dataset) => {
    let from = '';
    let to = '';
    if (analyticsState.mode === 'month') {
        from = dateInMonth(analyticsState.k, 1);
        to = dateInMonth(analyticsState.k, daysInMonth(analyticsState.k));
    } else if (analyticsState.mode === 'year') {
        from = analyticsState.y + '-01-01';
        to = analyticsState.y + '-12-31';
    } else if (analyticsState.mode === 'custom') {
        from = analyticsState.from;
        to = analyticsState.to;
    }
    transactionFilters = {
        ...transactionFilters,
        type: dataset.t || 'all',
        cats: analyticsState.cats.slice(),
        meths: [],
        accts: [],
        q: '',
        from,
        to,
        lim: 60,
    };
    goToTab('txns', 'txns');
};

actions.anCat = (dataset) => {
    const v = dataset.v;
    if (!v || v === 'Other') return;
    analyticsState.cats = analyticsState.cats.includes(v)
        ? analyticsState.cats.filter((x) => x != v)
        : [...analyticsState.cats, v];
    rerender();
};

actions.anCatClr = () => {
    analyticsState.cats = [];
    rerender();
};

actions.anCatPick = () =>
    sheet({
        title: 'Filter by category',
        ok: 'Apply',
        body: analyticsCatPickBody(),
        mount(sheetBody) {
            sheetBody.addEventListener('click', (event) => {
                const b = event.target.closest('[data-pc]');
                if (b) b.classList.toggle('on');
            });
        },
        onOk(sheetBody) {
            analyticsState.cats = [...sheetBody.querySelectorAll('[data-pc].on')].map(
                (b) => b.dataset.pc,
            );
            rerender();
        },
    });

/** The category filter sheet: one toggle chip per expense category. */
function analyticsCatPickBody() {
    const chips = EXPENSE_CATEGORIES.map((c) =>
        [
            `<button class="chip ${analyticsState.cats.includes(c) ? 'on' : ''}" data-pc="${c}">`,
            `${iconSvg(categoryIcon(c)[0])}${c}`,
            `</button>`,
        ].join(''),
    ).join('');
    return `<div class="chips" style="flex-wrap:wrap;margin:0">${chips}</div>`;
}

fieldHandlers.anFrom = (element) => {
    if (element.value) {
        analyticsState.from = element.value;
        if (analyticsState.from > analyticsState.to) analyticsState.to = analyticsState.from;
        rerender();
    }
};

fieldHandlers.anTo = (element) => {
    if (element.value) {
        analyticsState.to = element.value;
        if (analyticsState.to < analyticsState.from) analyticsState.from = analyticsState.to;
        rerender();
    }
};

actions.anRng = (dataset) => {
    analyticsState.to = TODAY_KEY;
    analyticsState.from = addDays(TODAY_KEY, -+dataset.n + 1);
    rerender();
};
