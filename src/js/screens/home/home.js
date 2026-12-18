/**
 * Home screen
 *
 * Home state, the section registry and the page shell: header, quick actions, get-started and
 * backup cards. Each dashboard section is built in sections/ and the controls are in
 * home-controls.js.
 */

let homeTrendMonths = '12';

let homePeriod = 'cur';

let homeMonthPick = null;

/** The ranges offered by the Overview switch: [key, label]. */
const HOME_PERIODS = [
    ['cur', 'Month'],
    ['prev', 'Last'],
    ['q', 'Quarter'],
    ['y', 'Year'],
    ['life', 'Lifetime'],
];

/** The ranges offered by the Income vs expenses switch: [key, label]. */
const HOME_IVE_RANGES = [
    ['6', '6M'],
    ['12', '12M'],
    ['24', '2Y'],
    ['all', 'All'],
];

/** The quick-action chips under the title: [screen, label, icon]. */
const HOME_QUICK_ACTIONS = [
    ['update', 'Update', 'circle-plus'],
    ['accounts', 'Accounts', 'landmark'],
    ['given', 'Family', 'hand-coins'],
];

function hpRange(p) {
    const fy = financialYearOf(CURRENT_MONTH_KEY);
    const fs = appState.set.fyStart || 4;
    return p === 'prev'
        ? [
              addMonths(CURRENT_MONTH_KEY, -1) + '-01',
              dateInMonth(addMonths(CURRENT_MONTH_KEY, -1), 31),
              monthLabelLong(addMonths(CURRENT_MONTH_KEY, -1)),
              1,
          ]
        : p === 'q'
          ? [addMonths(CURRENT_MONTH_KEY, -2) + '-01', TODAY_KEY, 'Last 3 months', 3]
          : p === 'y'
            ? [
                  fy + '-' + padTwoDigits(fs) + '-01',
                  TODAY_KEY,
                  financialYearLabel(fy) + ' so far',
                  monthsBetween(fy + '-' + padTwoDigits(fs), CURRENT_MONTH_KEY) + 1,
              ]
            : p === 'life'
              ? [
                    appState.start + '-01',
                    TODAY_KEY,
                    'Since ' + monthLabel(appState.start),
                    monthsBetween(appState.start, CURRENT_MONTH_KEY) + 1,
                ]
              : [CURRENT_MONTH_KEY + '-01', TODAY_KEY, monthLabelLong(CURRENT_MONTH_KEY), 1];
}

/** Every Home section by its key in appState.set.dash.order; each is given the shared Home context. */
const HOME_SECTIONS = {
    spent: homeSpentSection,
    top: homeTopSection,
    nw: homeNetWorthSection,
    month: homeOverviewSection,
    safe: homeSafeSection,
    kpi: homeGlanceSection,
    ive: homeIncomeVsExpensesSection,
    savings: homeSavingsTrendSection,
    cats: homeCategoriesSection,
    alloc: homeAllocationSection,
    goals: homeGoalsSection,
    recent: homeRecentSection,
    upcoming: homeUpcomingSection,
    insights: homeInsightsSection,
    health: homeHealthSection,
};

screens.home = () => {
    const order = appState.set.dash.order.filter((x) => !appState.set.dash.off.includes(x));
    const ctx = homeContext();
    const hr = new Date().getHours();
    const fresh = !appState.txns.length;
    return {
        title: 'Finora',
        wide: true,
        sub: homeSubtitle(hr),
        right: homeHeaderButtons(),
        body: homeBody(order, ctx, fresh),
    };
};

/** The numbers several Home sections share: net worth now and its monthly change, and the chosen period. */
function homeContext() {
    const N = netWorth();
    const h = netWorthHistory();
    const prev = h.length > 1 ? h[h.length - 2].v : N.net;
    const chg = N.net - prev;
    const [hs, he, hl, hn] = hpRange(homePeriod);
    const ptx = transactionsBetween(hs, he);
    const ps = summariseTransactions(ptx);
    return { N, h, prev, chg, hl, hn, ptx, ps };
}

/** The Search and Customize buttons at the top right. */
function homeHeaderButtons() {
    return [
        `<button class="nbtn" ${navAttrs('search')} aria-label="Search">${iconSvg('search')}</button>`,
        [
            `<button class="nbtn" data-act="customize" aria-label="Customize dashboard" style="margin-left:6px">${iconSvg('sliders-horizontal')}</button>`,
        ].join(''),
    ].join('');
}

/** The greeting under the title: time of day, today's date and the demo badge in demo mode. */
function homeSubtitle(hr) {
    const greeting = hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening';
    const demo = isDemo()
        ? `<span class="demo">${iconSvg('flask-conical', '')}Demo data</span>`
        : '';
    return `Good ${greeting} · ${TODAY.getDate()} ${MONTH_NAMES[TODAY.getMonth()]} ${demo}`;
}

/** The whole Home body: quick chips, first-run steps, backup nudge, the ordered sections and the privacy line. */
function homeBody(order, ctx, fresh) {
    const privacy = [
        `<div class="tiny sub" style="text-align:center;margin-top:16px">All data stays on this device. <a class="lnk" ${navAttrs('privacy')}>Privacy</a>`,
        `</div>`,
    ].join('');
    // The parts are joined with a newline and two spaces, exactly as the old single template did.
    return [
        homeQuickChips(),
        fresh ? homeGetStarted() : '',
        homeBackupCard(),
        (fresh ? '' : homeSectionGrid(order, ctx)) + privacy,
    ].join('\n  ');
}

/** The grid of sections the owner has switched on, in their chosen order. */
function homeSectionGrid(order, ctx) {
    const sections = order.map((k) => (HOME_SECTIONS[k] ? HOME_SECTIONS[k](ctx) : ''));
    return `<div class="dgrid">${sections.join('')}</div>`;
}

/** The row of quick-action chips. */
function homeQuickChips() {
    const chips = HOME_QUICK_ACTIONS.map(homeQuickChip).join('');
    return `<div class="chips" style="margin-bottom:4px">${chips}</div>`;
}

/** One quick-action chip: icon and label, linking to its screen. */
function homeQuickChip(q) {
    const link = q[0] === 'scan' || q[0] === 'voice' ? `data-act="${q[0]}"` : navAttrs(q[0]);
    const badge = q[3] ? ` <span class="pill r" style="padding:1px 6px">${q[3]}</span>` : '';
    return `<button class="chip" ${link}>${iconSvg(q[2])}${q[1]}${badge}</button>`;
}

/** First-run steps shown while there are no transactions. */
function homeGetStarted() {
    const steps = [
        listItem({
            icon: actionChip('landmark'),
            t1: 'Add your bank account',
            t2: 'So balances match your real ones',
            act: 'addAcct',
            chev: 1,
        }),
        listItem({
            icon: actionChip('plus'),
            t1: 'Add a transaction',
            t2: 'Your salary, a bill or an expense',
            act: 'add',
            chev: 1,
        }),
        listItem({
            icon: actionChip('file-up'),
            t1: 'Import a statement',
            t2: 'CSV, Excel or PDF from your bank',
            go: 'import',
        }),
        listItem({
            icon: actionChip('database-backup'),
            t1: 'Restore a backup',
            t2: 'Moving from another phone or browser?',
            go: 'backup',
        }),
    ];
    return `<div class="sh">Get started</div><div class="list">${steps.join('')}</div>`;
}

/** The "Back up your data" card, shown only when a backup is due. */
function homeBackupCard() {
    if (!isBackupNeeded()) return '';
    const last =
        daysSinceBackup() == null
            ? 'No backup yet'
            : 'Last backup ' + daysSinceBackup() + ' days ago';
    return [
        [
            `<div class="card tap flex"`,
            ` style="gap:12px;border:1px solid color-mix(in srgb,var(--neg) 35%,transparent)"`,
            ` data-act="bkNow">`,
        ].join(''),
        `<span class="ib" style="background:#c8352c">${iconSvg('database-backup')}</span>`,
        [
            `<div class="grow">`,
            `<b>Back up your data</b>`,
            `<div class="small sub">`,
            `${last} · removing the app deletes its data</div>`,
            `</div>`,
            iconSvg('chevron-right', 'chev'),
            `</div>`,
        ].join(''),
    ].join('');
}
