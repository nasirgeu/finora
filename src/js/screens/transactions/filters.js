/**
 * Search and filters
 *
 * Text search, type chips and sort options for the list.
 */

fieldHandlers.txq = (element) => {
    transactionFilters.q = element.value;
    transactionFilters.lim = 60;
    const l = document.getElementById('txl');
    l.innerHTML = txListHTML();
};

actions.txclr = () => {
    transactionFilters.q = '';
    rerender();
};

actions.txtype = (dataset) => {
    transactionFilters.type = dataset.v;
    transactionFilters.lim = 60;
    rerender();
};

actions.more = () => {
    transactionFilters.lim += 60;
    const l = document.getElementById('txl');
    l.innerHTML = txListHTML();
};

const TX_SORT_OPTIONS = [
    ['new', 'Newest first'],
    ['old', 'Oldest first'],
    ['hi', 'Highest amount'],
    ['lo', 'Lowest amount'],
];

/** Sheet body for "Sort by": one row per order, with a tick on the current one. */
function txSortBody() {
    const rows = TX_SORT_OPTIONS.map(([v, l]) =>
        listItem({
            t1: l,
            rt: transactionFilters.sort == v ? iconSvg('check', 'acc') : '',
            act: 'txsortv',
            ds: `data-v="${v}"`,
            cls: 'noic',
        }),
    ).join('');
    return `<div class="list">${rows}</div>`;
}

actions.txsort = () => {
    sheet({
        title: 'Sort by',
        body: txSortBody(),
    });
};

actions.txsortv = (dataset) => {
    transactionFilters.sort = dataset.v;
    closeSheet();
    rerender();
};

/** Filter chips for a list of values; chips for values already in transactionFilters[key] are switched on. */
function txFilterChips(values, key) {
    return values
        .map((v) =>
            [
                `<button class="chip ${transactionFilters[key].includes(v) ? 'on' : ''}" data-fk="${key}" data-fv="${escapeHtml(v)}">`,
                escapeHtml(key === 'accts' ? accountName(v) : v),
                `</button>`,
            ].join(''),
        )
        .join('');
}

/** A heading followed by a wrapped row of chips. */
function txFilterGroup(title, chips) {
    return `<div class="sh">${title}</div><div class="chips" style="flex-wrap:wrap;margin:0">${chips}</div>`;
}

/** Shortcut chips that fill the date range: this month, last month, last 90 days, this year. */
function txFilterRangeChips() {
    return [
        ['This month', CURRENT_MONTH_KEY + '-01', TODAY_KEY],
        [
            'Last month',
            addMonths(CURRENT_MONTH_KEY, -1) + '-01',
            dateInMonth(addMonths(CURRENT_MONTH_KEY, -1), 31),
        ],
        ['Last 90 days', addDays(TODAY_KEY, -90), TODAY_KEY],
        ['This year', TODAY_KEY.slice(0, 4) + '-01-01', TODAY_KEY],
    ]
        .map(([l, f, t]) => `<button class="chip" data-rng="${f}|${t}">${l}</button>`)
        .join('');
}

/** Date range inputs and shortcuts (the first block of the Filters sheet). */
function txFilterDates() {
    return [
        `<div class="sh">Date range</div><div class="g2" style="margin-bottom:6px">`,
        `<input type="date" class="inp box" id="ff" value="${transactionFilters.from}" aria-label="From">`,
        `<input type="date" class="inp box" id="ft" value="${transactionFilters.to}" aria-label="To"></div>`,
        `<div class="chips" style="flex-wrap:wrap;margin:0">${txFilterRangeChips()}</div>`,
    ].join('');
}

/** Category, payment-method and account chip groups (the second block of the Filters sheet). */
function txFilterGroups() {
    return [
        txFilterGroup(
            'Categories',
            txFilterChips([...EXPENSE_CATEGORIES, 'Income', 'Transfers'], 'cats'),
        ),
        txFilterGroup('Payment method', txFilterChips(PAYMENT_METHODS, 'meths')),
        txFilterGroup(
            'Account',
            txFilterChips(
                [...appState.accounts, ...appState.cards].map((a) => a.id),
                'accts',
            ),
        ),
    ].join('');
}

/** Sheet body for Filters. The two blocks are joined with a newline and a space, as the old template did. */
function txFilterBody() {
    return [txFilterDates(), txFilterGroups()].join('\n ');
}

/** Chip taps toggle a filter value; range chips fill the two date inputs. */
function txFilterWireChips(sheetBody) {
    sheetBody.addEventListener('click', (event) => {
        const c = event.target.closest('[data-fk]');
        if (c) {
            const k = c.dataset.fk;
            const v = c.dataset.fv;
            transactionFilters[k] = transactionFilters[k].includes(v)
                ? transactionFilters[k].filter((x) => x != v)
                : [...transactionFilters[k], v];
            c.classList.toggle('on');
        }
        const r = event.target.closest('[data-rng]');
        if (r) {
            const [f, t] = r.dataset.rng.split('|');
            sheetBody.querySelector('#ff').value = f;
            sheetBody.querySelector('#ft').value = t;
        }
    });
}

/** The sheet's Cancel button is relabelled Reset: it clears every filter. */
function txFilterWireReset(overlay) {
    overlay.querySelector('[data-x=cancel]').addEventListener('click', () => {
        transactionFilters.cats = [];
        transactionFilters.meths = [];
        transactionFilters.accts = [];
        transactionFilters.from = '';
        transactionFilters.to = '';
        rerender();
    });
}

actions.txfilt = () => {
    sheet({
        title: 'Filters',
        ok: 'Apply',
        cancel: 'Reset',
        body: txFilterBody(),
        mount(sheetBody, overlay) {
            txFilterWireChips(sheetBody);
            txFilterWireReset(overlay);
        },
        onOk(sheetBody) {
            transactionFilters.from = fieldValue(sheetBody, '#ff');
            transactionFilters.to = fieldValue(sheetBody, '#ft');
            transactionFilters.lim = 60;
            rerender();
        },
    });
};
