/**
 * Calendar
 *
 * Month view of bills, EMIs, SIPs and reminders.
 */

let calendarMonth = CURRENT_MONTH_KEY;
let calendarDay = TODAY_KEY;

/** Dot colour for each kind of event. */
const CALENDAR_KIND_COLORS = {
    Bill: '#5F6BD8',
    SIP: '#635BFF',
    EMI: '#8C6A3B',
    'Card bill': '#c8352c',
    Insurance: '#4C7A9A',
    'FD maturity': '#16803f',
    Salary: '#16803f',
    PPF: '#5F6BD8',
};

screens.calendar = () => {
    const first = parseDateKey(calendarMonth + '-01');
    const off = (first.getDay() + 6) % 7;
    const n = daysInMonth(calendarMonth);
    const ev = upcoming(addDays(calendarMonth + '-01', -off), dateInMonth(calendarMonth, n));
    const days = calendarGridDays(off);
    const sel = ev.filter((e) => e.d == calendarDay);
    // The sections are joined with a newline and a space, exactly as the old single template did.
    return {
        title: 'Calendar',
        right: `<button class="nbtn" data-act="calT" aria-label="Today">${iconSvg('calendar-check')}</button>`,
        body: [
            calendarMonthCard(days, ev),
            calendarSelectedDay(sel),
            calendarMonthList(ev),
            calendarLegend(),
        ].join('\n '),
    };
};

/** The dates shown in the grid: five or six weeks starting on the Monday on or before the 1st. */
function calendarGridDays(off) {
    const days = [];
    for (let i = 0; i < 42; i++) {
        const d = addDays(calendarMonth + '-01', i - off);
        if (i >= 35 && monthKeyOf(d) != calendarMonth) break;
        days.push(d);
    }
    return days;
}

/** The card with the month title, previous / next buttons and the day grid. */
function calendarMonthCard(days, ev) {
    const nav = [
        `<div class="card"><div class="flex" style="justify-content:space-between;margin-bottom:6px">`,
        [
            `<button class="nbtn" data-act="calM" data-d="-1" aria-label="Previous month">${iconSvg('chevron-left')}</button>`,
        ].join(''),
        `<b style="font-size:17px">${monthLabelLong(calendarMonth)}</b>`,
        [
            `<button class="nbtn" data-act="calM" data-d="1" aria-label="Next month">${iconSvg('chevron-right')}</button>`,
            `</div>`,
        ].join(''),
    ].join('');
    // The grid starts on a new line with one space, exactly as the old single template did.
    return nav + '\n ' + calendarGrid(days, ev);
}

/** Weekday headings and one button per date; closes the month card. */
function calendarGrid(days, ev) {
    const heads = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
        .map((x) => `<div class="dh">${x}</div>`)
        .join('');
    const cells = days.map((d) => calendarDayButton(d, ev)).join('');
    return `<div class="cal">${heads}${cells}</div></div>`;
}

/** One date in the grid: its number and up to three coloured dots for the events on it. */
function calendarDayButton(d, ev) {
    const e = ev.filter((x) => x.d == d);
    const dots = e
        .slice(0, 3)
        .map(
            (x) =>
                `<i style="background:${d == calendarDay ? '' : CALENDAR_KIND_COLORS[x.kind]}"></i>`,
        )
        .join('');
    const classes = `${monthKeyOf(d) != calendarMonth ? 'o' : ''} ${d == TODAY_KEY ? 'td' : ''} ${d == calendarDay ? 'sel' : ''}`;
    const label = `${dateLabel(d)}${e.length ? ', ' + e.length + ' events' : ''}`;
    return [
        `<button class="${classes}" data-act="calD" data-d="${d}" aria-label="${label}">`,
        `${+d.slice(8)}`,
        `<span class="dots">${dots}</span>`,
        `</button>`,
    ].join('');
}

/** Amount cell shared by the event rows: the rupee amount (green for inflows), or nothing. */
function calendarEventAmount(e) {
    return e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${formatMoney(e.amt)}</span>` : '';
}

/** The heading with the selected date and the list of events on it. */
function calendarSelectedDay(sel) {
    const title = parseDateKey(calendarDay).toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
    const rows = sel.length
        ? sel.map(calendarSelectedEventRow).join('')
        : emptyView('calendar', 'Nothing scheduled');
    return `<div class="sh"><span>${title}</span></div><div class="list">${rows}</div>`;
}

/** One event on the selected date; tapping it opens the event sheet. */
function calendarSelectedEventRow(e) {
    return listItem({
        icon: dataChip(e.ic, CALENDAR_KIND_COLORS[e.kind]),
        t1: escapeHtml(e.name),
        t2: e.kind + (e.paid ? ' · paid' : ''),
        rt: calendarEventAmount(e),
        act: 'evt',
        ds: `data-e="${escapeHtml(JSON.stringify(e))}"`,
    });
}

/** The "This month" list: every event of the month with its date. */
function calendarMonthList(ev) {
    const rows = ev
        .filter((e) => monthKeyOf(e.d) == calendarMonth)
        .map((e) =>
            listItem({
                icon: dataChip(e.ic, CALENDAR_KIND_COLORS[e.kind]),
                t1: escapeHtml(e.name),
                t2: dateLabelShort(e.d) + ' · ' + e.kind + (e.paid ? ' · paid' : ''),
                rt: calendarEventAmount(e),
                act: 'evt',
                ds: `data-e="${escapeHtml(JSON.stringify(e))}"`,
            }),
        )
        .join('');
    return `<div class="sh">This month</div><div class="list">${rows}</div>`;
}

/** The colour key for the event kinds. */
function calendarLegend() {
    const items = Object.entries(CALENDAR_KIND_COLORS)
        .slice(0, 7)
        .map(([k, c]) => `<span><b style="background:${c}"></b>${k}</span>`)
        .join('');
    return `<div class="legend">${items}</div>`;
}

actions.calM = (dataset) => {
    calendarMonth = addMonths(calendarMonth, +dataset.d);
    calendarDay = calendarMonth == CURRENT_MONTH_KEY ? TODAY_KEY : calendarMonth + '-01';
    rerender();
};

actions.calD = (dataset) => {
    calendarDay = dataset.d;
    if (monthKeyOf(dataset.d) != calendarMonth) calendarMonth = monthKeyOf(dataset.d);
    rerender();
};

actions.calT = () => {
    calendarMonth = CURRENT_MONTH_KEY;
    calendarDay = TODAY_KEY;
    rerender();
};
