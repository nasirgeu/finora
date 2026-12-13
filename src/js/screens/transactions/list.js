/**
 * Transactions list
 *
 * List and timeline views with filters and pagination.
 */

let TXF = {
  q: '',
  type: 'all',
  cats: [],
  meths: [],
  accts: [],
  sort: 'new',
  from: '',
  to: '',
  lim: 60,
};

/** Transactions that match the search, type, category, method, account and date filters, in the chosen order. */
function txFilter() {
  const q = TXF.q.toLowerCase();
  let r = S.txns.filter(
    t =>
      (TXF.type == 'all' || t.type == TXF.type) &&
      (!TXF.cats.length || TXF.cats.includes(mainOfTx(t))) &&
      (!TXF.meths.length || TXF.meths.includes(t.method)) &&
      (!TXF.accts.length || TXF.accts.includes(t.acct)) &&
      (!TXF.from || t.date >= TXF.from) &&
      (!TXF.to || t.date <= TXF.to) &&
      (!q ||
        (
          t.mer +
          ' ' +
          mainOfTx(t) +
          ' ' +
          t.cat +
          ' ' +
          t.note +
          ' ' +
          t.method +
          ' ' +
          (t.tags || []).join(' ') +
          ' ' +
          t.amt +
          ' ' +
          (t.ref || '')
        )
          .toLowerCase()
          .includes(q))
  );
  if (TXF.sort == 'old') r = r.slice().reverse();
  if (TXF.sort == 'hi') r = r.slice().sort((a, b) => b.amt - a.amt);
  if (TXF.sort == 'lo') r = r.slice().sort((a, b) => a.amt - b.amt);
  return r;
}

/** "Today", "Yesterday" or a short date, shown above one day's transactions. */
function txDayLabel(date) {
  if (date == TD) return 'Today';
  if (date == addD(TD, -1)) return 'Yesterday';
  return pd(date).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: date.slice(0, 4) == TD.slice(0, 4) ? undefined : 'numeric',
  });
}

/** Opens one day group: the day label, what was spent that day, and the start of its list. */
function txDayHeader(r, date) {
  const day = sum(
    r.filter(x => x.date == date && x.type == 'expense'),
    x => x.amt
  );
  return [
    `<div class="sh">`,
    `<span>${txDayLabel(date)}</span>`,
    `<span class="num">${day ? '−' + M(day) : ''}</span>`,
    `</div>`,
    `<div class="list">`,
  ].join('');
}

/** The rows under a header per day (used when the list is sorted by date). */
function txRowsByDay(r, shown) {
  let html = '';
  let last = '';
  shown.forEach(t => {
    if (t.date != last) {
      if (last) html += '</div>';
      html += txDayHeader(r, t.date);
      last = t.date;
    }
    html += txRow(t, { date: false });
  });
  if (last) html += '</div>';
  return html;
}

/** The rows as one flat list (used when the list is sorted by amount). */
function txRowsFlat(shown) {
  return `<div class="list">${shown.map(t => txRow(t)).join('')}</div>`;
}

/** The "N transactions / In ... Out ..." line above the list. */
function txSummaryRow(r, s) {
  return [
    `<div class="flex small sub" style="justify-content:space-between;margin:2px 4px 6px">`,
    `<span>`,
    `${r.length.toLocaleString('en-IN')} transactions</span>`,
    `<span>In <b class="pos">${MS(s.inc)}</b> · Out <b>${MS(s.exp)}</b>`,
    `</span>`,
    `</div>`,
  ].join('');
}

/** The "Show N more" button under the list, when more transactions match than are shown. */
function txShowMoreButton(r) {
  if (r.length <= TXF.lim) return '';
  return [
    `<button class="btn plain" data-act="more" style="margin-top:6px">Show ${Math.min(60, r.length - TXF.lim)} more</button>`,
  ].join('');
}

/** The list view body: summary line, rows (grouped by day when sorted by date) and the "show more" button. */
function txListHTML() {
  const r = txFilter();
  const s = sumUp(r);
  const shown = r.slice(0, TXF.lim);
  const byDay = TXF.sort == 'new' || TXF.sort == 'old';
  const rows = byDay ? txRowsByDay(r, shown) : txRowsFlat(shown);
  const body = r.length
    ? rows
    : empty('search-x', 'No matching transactions', 'Try a different search or clear the filters.');
  return txSummaryRow(r, s) + body + txShowMoreButton(r);
}

let TXV = 'list';
let TLM = CURM;

/** Month switcher at the top of the timeline (the next-month button is disabled in the current month). */
function timelineMonthNav() {
  const nextOff = TLM >= CURM ? 'disabled style="opacity:.3"' : '';
  return [
    [
      `<div class="card flex" style="justify-content:space-between;padding:8px 10px">`,
      `<button class="nbtn" data-act="tlm" data-d="-1" aria-label="Previous month">${ic('chevron-left')}</button>`,
    ].join(''),
    [
      `<b>${mlong(TLM)}</b>`,
      `<button class="nbtn" data-act="tlm" data-d="1" aria-label="Next month" ${nextOff}>`,
      ic('chevron-right'),
      `</button>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Daily spending bar chart with the month's spent, average per day and peak day. */
function timelineChart(days, de, n) {
  const chart = cBars({
    labels: days.map(d => String(+d.slice(8))),
    series: [{ name: 'Spent', col: 'var(--acc)', vals: de }],
    h: 120,
    maxLabels: 8,
  });
  return [
    `<div class="card">${chart}<div class="flex small sub" style="justify-content:space-between">`,
    `<span>Spent <b>${M(sum(de))}</b></span><span>Avg/day <b>${M(sum(de) / n)}</b></span>`,
    `<span>Peak <b>${M(Math.max(0, ...de))}</b></span></div></div>`,
  ].join('');
}

/** One day on the timeline: its date, the day's spending and running month total, and its rows. */
function timelineDay(d, tx, cum) {
  const L = tx.filter(t => t.date == d);
  const dayLabel = pd(d).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const spent = sum(
    L.filter(t => t.type == 'expense'),
    t => t.amt
  );
  return [
    `<div style="position:relative;margin-bottom:10px"><span class="dot" style="top:4px"></span>`,
    `<div class="flex small" style="justify-content:space-between;margin:0 4px 6px"><b>${dayLabel}</b>`,
    `<span class="sub">Day ${M(spent)} · month so far ${M(cum[d])}</span></div>`,
    `<div class="list">${L.map(t => txRow(t, { date: false })).join('')}</div></div>`,
  ].join('');
}

/** The timeline view body: month switcher, daily spending chart and one block per day with spending. */
function timelineHTML() {
  const tx = S.txns.filter(
    t =>
      mkOf(t.date) == TLM &&
      t.type != 'transfer' &&
      (!TXF.cats.length || TXF.cats.includes(mainOfTx(t)))
  );
  const n = TLM == CURM ? TODAY.getDate() : dimk(TLM);
  const days = Array.from({ length: n }, (_, i) => dayK(TLM, i + 1));
  const de = days.map(d =>
    sum(
      tx.filter(t => t.date == d && t.type == 'expense'),
      t => t.amt
    )
  );
  let run = 0;
  const rows = days
    .slice()
    .reverse()
    .filter(d => tx.some(t => t.date == d));
  const cum = {};
  days.forEach((d, i) => {
    run += de[i];
    cum[d] = run;
  });
  const dayRows =
    rows.map(d => timelineDay(d, tx, cum)).join('') || empty('calendar', 'No spending this month');
  // The three parts are joined with a newline and a space, exactly as the old single template did.
  return [timelineMonthNav(), timelineChart(days, de, n), `<div class="tl">${dayRows}</div>`].join(
    '\n '
  );
}

const TX_TYPE_CHIPS = [
  ['all', 'All'],
  ['expense', 'Expenses'],
  ['income', 'Income'],
  ['transfer', 'Transfers'],
];

const TX_SORT_LABELS = { new: 'Newest', old: 'Oldest', hi: 'Highest', lo: 'Lowest' };

/** Header buttons: select mode, SMS inbox (with a count of new messages) and import. */
function txnsHeaderButtons(nm) {
  const selecting = [
    `<button class="nbtn" data-act="selMode" aria-label="${SELM ? 'Done selecting' : 'Select transactions'}">`,
    ic(SELM ? 'x' : 'list-checks'),
    `</button>`,
  ].join('');
  const inbox = [
    `<button class="nbtn" ${gp('inbox')} aria-label="SMS inbox" style="margin-left:6px">`,
    `${ic('inbox')}${nm ? `<span class="dot">${nm}</span>` : ''}`,
    `</button>`,
  ].join('');
  const importBtn = [
    `<button class="nbtn" ${gp('import')} aria-label="Import statement" style="margin-left:6px">`,
    ic('file-up'),
    `</button>`,
  ].join('');
  return selecting + inbox + importBtn;
}

/** Search box with a clear button once something is typed. */
function txSearchBox() {
  const clear = TXF.q
    ? `<button class="lnk" data-act="txclr" aria-label="Clear">${ic('x')}</button>`
    : '';
  return [
    `<div class="search">`,
    ic('search'),
    `<input placeholder="Search merchant, category, amount, tag" value="${esc(TXF.q)}" data-in="txq" aria-label="Search transactions">`,
    `${clear}`,
    `</div>`,
  ].join('');
}

/** Type chips (All / Expenses / Income / Transfers) plus the Filters and Sort chips. */
function txTypeChips(nf) {
  const types = TX_TYPE_CHIPS.map(
    ([v, l]) =>
      `<button class="chip ${TXF.type == v ? 'on' : ''}" data-act="txtype" data-v="${v}">${l}</button>`
  ).join('');
  const filters = [
    `<button class="chip ${nf ? 'on' : ''}" data-act="txfilt">`,
    `${ic('filter')}Filters${nf ? ' · ' + nf : ''}`,
    `</button>`,
  ].join('');
  const sort = `<button class="chip" data-act="txsort">${ic('arrow-down-up')}${TX_SORT_LABELS[TXF.sort]}</button>`;
  return `<div class="chips">${types}${filters}${sort}</div>`;
}

/** "N selected / Select all shown / Clear" line, only while selecting. */
function txSelectBar() {
  if (!SELM) return '';
  return [
    [
      `<div class="flex small" style="justify-content:space-between;margin:0 4px 6px">`,
      `<span>`,
      `<b>${SEL.size}</b> selected</span>`,
    ].join(''),
    [
      `<span>`,
      `<button class="lnk" data-act="selAll">Select all shown</button> · <button class="lnk"`,
      ` data-act="selNone">Clear</button>`,
      `</span>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Bulk-action bar pinned under the list while selecting. */
function txBulkBar() {
  if (!SELM) return '';
  return [
    `<div class="bulk" id="bulk"><b class="small" style="margin-right:auto">${SEL.size} selected</b>`,
    `<button class="btn sm sec" data-act="bulkCat">${ic('tag')}Category</button>`,
    `<button class="btn sm sec" data-act="bulkTag">${ic('hash')}Tag</button>`,
    `<button class="btn sm sec" data-act="bulkMeth">${ic('credit-card')}Method</button>`,
    `<button class="btn sm danger" data-act="bulkDel">${ic('trash-2')}Delete</button></div>`,
  ].join('');
}

/** The List view: search, chips, selection bar, the list itself and the bulk bar. */
function txListView(nf) {
  // The parts are joined with a newline and a space, exactly as the old single template did.
  return [
    txSearchBox(),
    txTypeChips(nf),
    txSelectBar(),
    `<div id="txl">${txListHTML()}</div>${txBulkBar()}`,
  ].join('\n ');
}

SC.txns = () => {
  const nf = TXF.cats.length + TXF.meths.length + TXF.accts.length + (TXF.from || TXF.to ? 1 : 0);
  const nm = S.inbox.filter(m => m.st == 'new').length;
  const switcher = seg(
    'txv',
    [
      ['list', 'List'],
      ['timeline', 'Timeline'],
    ],
    TXV
  );
  return {
    title: 'Transactions',
    right: txnsHeaderButtons(nm),
    body: switcher + (TXV == 'timeline' ? timelineHTML() : txListView(nf)),
  };
};

A.txv = d => {
  TXV = d.v;
  rr();
};

A.tlm = d => {
  const n = addM(TLM, +d.d);
  if (n <= CURM && n >= S.start) {
    TLM = n;
    rr();
  }
};
