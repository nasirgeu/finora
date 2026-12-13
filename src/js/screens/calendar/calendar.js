/**
 * Calendar
 *
 * Month view of bills, EMIs, SIPs and reminders.
 */

let CALM = CURM;
let CALD = TD;

/** Dot colour for each kind of event. */
const CAL_KIND_COLORS = {
  Bill: '#5F6BD8',
  SIP: '#635BFF',
  EMI: '#8C6A3B',
  'Card bill': '#c8352c',
  Insurance: '#4C7A9A',
  'FD maturity': '#16803f',
  Salary: '#16803f',
  PPF: '#5F6BD8',
};

SC.calendar = () => {
  const first = pd(CALM + '-01');
  const off = (first.getDay() + 6) % 7;
  const n = dimk(CALM);
  const ev = upcoming(addD(CALM + '-01', -off), dayK(CALM, n));
  const days = calGridDays(off);
  const sel = ev.filter(e => e.d == CALD);
  // The sections are joined with a newline and a space, exactly as the old single template did.
  return {
    title: 'Calendar',
    right: `<button class="nbtn" data-act="calT" aria-label="Today">${ic('calendar-check')}</button>`,
    body: [calMonthCard(days, ev), calSelectedDay(sel), calMonthList(ev), calLegend()].join('\n '),
  };
};

/** The dates shown in the grid: five or six weeks starting on the Monday on or before the 1st. */
function calGridDays(off) {
  const days = [];
  for (let i = 0; i < 42; i++) {
    const d = addD(CALM + '-01', i - off);
    if (i >= 35 && mkOf(d) != CALM) break;
    days.push(d);
  }
  return days;
}

/** The card with the month title, previous / next buttons and the day grid. */
function calMonthCard(days, ev) {
  const nav = [
    `<div class="card"><div class="flex" style="justify-content:space-between;margin-bottom:6px">`,
    [
      `<button class="nbtn" data-act="calM" data-d="-1" aria-label="Previous month">${ic('chevron-left')}</button>`,
    ].join(''),
    `<b style="font-size:17px">${mlong(CALM)}</b>`,
    [
      `<button class="nbtn" data-act="calM" data-d="1" aria-label="Next month">${ic('chevron-right')}</button>`,
      `</div>`,
    ].join(''),
  ].join('');
  // The grid starts on a new line with one space, exactly as the old single template did.
  return nav + '\n ' + calGrid(days, ev);
}

/** Weekday headings and one button per date; closes the month card. */
function calGrid(days, ev) {
  const heads = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<div class="dh">${x}</div>`).join('');
  const cells = days.map(d => calDayButton(d, ev)).join('');
  return `<div class="cal">${heads}${cells}</div></div>`;
}

/** One date in the grid: its number and up to three coloured dots for the events on it. */
function calDayButton(d, ev) {
  const e = ev.filter(x => x.d == d);
  const dots = e
    .slice(0, 3)
    .map(x => `<i style="background:${d == CALD ? '' : CAL_KIND_COLORS[x.kind]}"></i>`)
    .join('');
  const classes = `${mkOf(d) != CALM ? 'o' : ''} ${d == TD ? 'td' : ''} ${d == CALD ? 'sel' : ''}`;
  const label = `${dlab(d)}${e.length ? ', ' + e.length + ' events' : ''}`;
  return [
    `<button class="${classes}" data-act="calD" data-d="${d}" aria-label="${label}">`,
    `${+d.slice(8)}`,
    `<span class="dots">${dots}</span>`,
    `</button>`,
  ].join('');
}

/** Amount cell shared by the event rows: the rupee amount (green for inflows), or nothing. */
function calEventAmount(e) {
  return e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${M(e.amt)}</span>` : '';
}

/** The heading with the selected date and the list of events on it. */
function calSelectedDay(sel) {
  const title = pd(CALD).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const rows = sel.length
    ? sel.map(calSelectedEventRow).join('')
    : empty('calendar', 'Nothing scheduled');
  return `<div class="sh"><span>${title}</span></div><div class="list">${rows}</div>`;
}

/** One event on the selected date; tapping it opens the event sheet. */
function calSelectedEventRow(e) {
  return li({
    icon: ibd(e.ic, CAL_KIND_COLORS[e.kind]),
    t1: esc(e.name),
    t2: e.kind + (e.paid ? ' · paid' : ''),
    rt: calEventAmount(e),
    act: 'evt',
    ds: `data-e="${esc(JSON.stringify(e))}"`,
  });
}

/** The "This month" list: every event of the month with its date. */
function calMonthList(ev) {
  const rows = ev
    .filter(e => mkOf(e.d) == CALM)
    .map(e =>
      li({
        icon: ibd(e.ic, CAL_KIND_COLORS[e.kind]),
        t1: esc(e.name),
        t2: dshort(e.d) + ' · ' + e.kind + (e.paid ? ' · paid' : ''),
        rt: calEventAmount(e),
        act: 'evt',
        ds: `data-e="${esc(JSON.stringify(e))}"`,
      })
    )
    .join('');
  return `<div class="sh">This month</div><div class="list">${rows}</div>`;
}

/** The colour key for the event kinds. */
function calLegend() {
  const items = Object.entries(CAL_KIND_COLORS)
    .slice(0, 7)
    .map(([k, c]) => `<span><b style="background:${c}"></b>${k}</span>`)
    .join('');
  return `<div class="legend">${items}</div>`;
}

A.calM = d => {
  CALM = addM(CALM, +d.d);
  CALD = CALM == CURM ? TD : CALM + '-01';
  rr();
};

A.calD = d => {
  CALD = d.d;
  if (mkOf(d.d) != CALM) CALM = mkOf(d.d);
  rr();
};

A.calT = () => {
  CALM = CURM;
  CALD = TD;
  rr();
};
