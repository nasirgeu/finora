/**
 * Search and filters
 *
 * Text search, type chips and sort options for the list.
 */

I.txq = el => {
  TXF.q = el.value;
  TXF.lim = 60;
  const l = document.getElementById('txl');
  l.innerHTML = txListHTML();
  icons();
};

A.txclr = () => {
  TXF.q = '';
  rr();
};

A.txtype = d => {
  TXF.type = d.v;
  TXF.lim = 60;
  rr();
};

A.more = () => {
  TXF.lim += 60;
  const l = document.getElementById('txl');
  l.innerHTML = txListHTML();
  icons();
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
    li({
      t1: l,
      rt: TXF.sort == v ? ic('check', 'acc') : '',
      act: 'txsortv',
      ds: `data-v="${v}"`,
      cls: 'noic',
    })
  ).join('');
  return `<div class="list">${rows}</div>`;
}

A.txsort = () => {
  sheet({
    title: 'Sort by',
    body: txSortBody(),
  });
};

A.txsortv = d => {
  TXF.sort = d.v;
  closeSheet();
  rr();
};

/** Filter chips for a list of values; chips for values already in TXF[key] are switched on. */
function txFilterChips(values, key) {
  return values
    .map(v =>
      [
        `<button class="chip ${TXF[key].includes(v) ? 'on' : ''}" data-fk="${key}" data-fv="${esc(v)}">`,
        esc(key == 'accts' ? acctName(v) : v),
        `</button>`,
      ].join('')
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
    ['This month', CURM + '-01', TD],
    ['Last month', addM(CURM, -1) + '-01', dayK(addM(CURM, -1), 31)],
    ['Last 90 days', addD(TD, -90), TD],
    ['This year', TD.slice(0, 4) + '-01-01', TD],
  ]
    .map(([l, f, t]) => `<button class="chip" data-rng="${f}|${t}">${l}</button>`)
    .join('');
}

/** Date range inputs and shortcuts (the first block of the Filters sheet). */
function txFilterDates() {
  return [
    `<div class="sh">Date range</div><div class="g2" style="margin-bottom:6px">`,
    `<input type="date" class="inp box" id="ff" value="${TXF.from}" aria-label="From">`,
    `<input type="date" class="inp box" id="ft" value="${TXF.to}" aria-label="To"></div>`,
    `<div class="chips" style="flex-wrap:wrap;margin:0">${txFilterRangeChips()}</div>`,
  ].join('');
}

/** Category, payment-method and account chip groups (the second block of the Filters sheet). */
function txFilterGroups() {
  return [
    txFilterGroup('Categories', txFilterChips([...EXPCATS, 'Income', 'Transfers'], 'cats')),
    txFilterGroup('Payment method', txFilterChips(METHODS, 'meths')),
    txFilterGroup(
      'Account',
      txFilterChips(
        [...S.accounts, ...S.cards].map(a => a.id),
        'accts'
      )
    ),
  ].join('');
}

/** Sheet body for Filters. The two blocks are joined with a newline and a space, as the old template did. */
function txFilterBody() {
  return [txFilterDates(), txFilterGroups()].join('\n ');
}

/** Chip taps toggle a filter value; range chips fill the two date inputs. */
function txFilterWireChips(sb) {
  sb.addEventListener('click', e => {
    const c = e.target.closest('[data-fk]');
    if (c) {
      const k = c.dataset.fk;
      const v = c.dataset.fv;
      TXF[k] = TXF[k].includes(v) ? TXF[k].filter(x => x != v) : [...TXF[k], v];
      c.classList.toggle('on');
    }
    const r = e.target.closest('[data-rng]');
    if (r) {
      const [f, t] = r.dataset.rng.split('|');
      sb.querySelector('#ff').value = f;
      sb.querySelector('#ft').value = t;
    }
  });
}

/** The sheet's Cancel button is relabelled Reset: it clears every filter. */
function txFilterWireReset(ov) {
  ov.querySelector('[data-x=cancel]').addEventListener('click', () => {
    TXF.cats = [];
    TXF.meths = [];
    TXF.accts = [];
    TXF.from = '';
    TXF.to = '';
    rr();
  });
}

A.txfilt = () => {
  sheet({
    title: 'Filters',
    ok: 'Apply',
    cancel: 'Reset',
    body: txFilterBody(),
    mount(sb, ov) {
      txFilterWireChips(sb);
      txFilterWireReset(ov);
    },
    onOk(sb) {
      TXF.from = fv(sb, '#ff');
      TXF.to = fv(sb, '#ft');
      TXF.lim = 60;
      rr();
    },
  });
};
