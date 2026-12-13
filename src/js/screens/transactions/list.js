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

function txListHTML() {
  const r = txFilter();
  const s = sumUp(r);
  const shown = r.slice(0, TXF.lim);
  let html = '';
  let last = '';
  shown.forEach(t => {
    if (TXF.sort == 'new' || TXF.sort == 'old') {
      if (t.date != last) {
        if (last) html += '</div>';
        const day = sum(
          r.filter(x => x.date == t.date && x.type == 'expense'),
          x => x.amt
        );
        html += [
          `<div class="sh">`,
          `<span>`,
          `${t.date == TD ? 'Today' : t.date == addD(TD, -1) ? 'Yesterday' : pd(t.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: t.date.slice(0, 4) == TD.slice(0, 4) ? undefined : 'numeric' })}`,
          `</span>`,
          `<span class="num">${day ? '−' + M(day) : ''}</span>`,
          `</div>`,
          `<div class="list">`,
        ].join('');
        last = t.date;
      }
      html += txRow(t, { date: false });
    } else html += txRow(t);
  });
  if (TXF.sort == 'new' || TXF.sort == 'old') {
    if (last) html += '</div>';
  } else html = `<div class="list">${html}</div>`;
  return [
    `<div class="flex small sub" style="justify-content:space-between;margin:2px 4px 6px">`,
    `<span>`,
    `${r.length.toLocaleString('en-IN')} transactions</span>`,
    `<span>In <b class="pos">${MS(s.inc)}</b> · Out <b>${MS(s.exp)}</b>`,
    `</span>`,
    `</div>`,
    `${r.length ? html : empty('search-x', 'No matching transactions', 'Try a different search or clear the filters.')}`,
    r.length > TXF.lim
      ? [
          `<button class="btn plain" data-act="more" style="margin-top:6px">Show ${Math.min(60, r.length - TXF.lim)} more</button>`,
        ].join('')
      : '',
  ].join('');
}

let TXV = 'list';
let TLM = CURM;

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
  return [
    `<div class="card flex" style="justify-content:space-between;padding:8px 10px">`,
    `<button class="nbtn" data-act="tlm" data-d="-1" aria-label="Previous month">${ic('chevron-left')}</button>`,
    `<b>${mlong(TLM)}</b>`,
    `<button class="nbtn" data-act="tlm" data-d="1" aria-label="Next month" ${TLM >= CURM ? 'disabled style="opacity:.3"' : ''}>`,
    ic('chevron-right'),
    `</button>`,
    `</div>\n <div class="card">`,
    cBars({
      labels: days.map(d => String(+d.slice(8))),
      series: [{ name: 'Spent', col: 'var(--acc)', vals: de }],
      h: 120,
      maxLabels: 8,
    }),
    `<div class="flex small sub" style="justify-content:space-between">`,
    `<span>Spent <b>${M(sum(de))}</b>`,
    `</span>`,
    `<span>Avg/day <b>${M(sum(de) / n)}</b>`,
    `</span>`,
    `<span>Peak <b>${M(Math.max(0, ...de))}</b>`,
    `</span>`,
    `</div>`,
    `</div>\n <div class="tl">`,
    rows
      .map(d => {
        const L = tx.filter(t => t.date == d);
        return [
          `<div style="position:relative;margin-bottom:10px">`,
          `<span class="dot" style="top:4px">`,
          `</span>`,
          `<div class="flex small" style="justify-content:space-between;margin:0 4px 6px">`,
          `<b>`,
          `${pd(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`,
          `</b>`,
          `<span class="sub">Day `,
          `${M(
            sum(
              L.filter(t => t.type == 'expense'),
              t => t.amt
            )
          )}`,
          ` · month so far ${M(cum[d])}`,
          `</span>`,
          `</div>`,
          `<div class="list">${L.map(t => txRow(t, { date: false })).join('')}</div>`,
          `</div>`,
        ].join('');
      })
      .join('') || empty('calendar', 'No spending this month'),
    `</div>`,
  ].join('');
}

SC.txns = () => {
  const nf = TXF.cats.length + TXF.meths.length + TXF.accts.length + (TXF.from || TXF.to ? 1 : 0);
  const nm = S.inbox.filter(m => m.st == 'new').length;
  return {
    title: 'Transactions',
    right: [
      `<button class="nbtn" data-act="selMode" aria-label="${SELM ? 'Done selecting' : 'Select transactions'}">`,
      ic(SELM ? 'x' : 'list-checks'),
      `</button>`,
      `<button class="nbtn" ${gp('inbox')} aria-label="SMS inbox" style="margin-left:6px">`,
      `${ic('inbox')}${nm ? `<span class="dot">${nm}</span>` : ''}`,
      `</button>`,
      `<button class="nbtn" ${gp('import')} aria-label="Import statement" style="margin-left:6px">`,
      ic('file-up'),
      `</button>`,
    ].join(''),
    body: `${seg(
      'txv',
      [
        ['list', 'List'],
        ['timeline', 'Timeline'],
      ],
      TXV
    )}${
      TXV == 'timeline'
        ? timelineHTML()
        : [
            `<div class="search">`,
            ic('search'),
            `<input placeholder="Search merchant, category, amount, tag" value="${esc(TXF.q)}" data-in="txq" aria-label="Search transactions">`,
            TXF.q
              ? `<button class="lnk" data-act="txclr" aria-label="Clear">${ic('x')}</button>`
              : '',
            `</div>\n <div class="chips">`,
            [
              ['all', 'All'],
              ['expense', 'Expenses'],
              ['income', 'Income'],
              ['transfer', 'Transfers'],
            ]
              .map(
                ([v, l]) =>
                  `<button class="chip ${TXF.type == v ? 'on' : ''}" data-act="txtype" data-v="${v}">${l}</button>`
              )
              .join(''),
            `<button class="chip ${nf ? 'on' : ''}" data-act="txfilt">`,
            `${ic('filter')}Filters${nf ? ' · ' + nf : ''}`,
            `</button>`,
            `<button class="chip" data-act="txsort">`,
            ic('arrow-down-up'),
            `${{ new: 'Newest', old: 'Oldest', hi: 'Highest', lo: 'Lowest' }[TXF.sort]}`,
            `</button>`,
            `</div>\n `,
            SELM
              ? [
                  `<div class="flex small" style="justify-content:space-between;margin:0 4px 6px">`,
                  `<span>`,
                  `<b>${SEL.size}</b> selected</span>`,
                  `<span>`,
                  `<button class="lnk" data-act="selAll">Select all shown</button> · <button class="lnk"`,
                  ` data-act="selNone">Clear</button>`,
                  `</span>`,
                  `</div>`,
                ].join('')
              : '',
            `\n <div id="txl">${txListHTML()}</div>`,
            SELM
              ? [
                  `<div class="bulk" id="bulk">`,
                  `<b class="small" style="margin-right:auto">`,
                  `${SEL.size} selected</b>`,
                  `<button class="btn sm sec" data-act="bulkCat">`,
                  `${ic('tag')}Category</button>`,
                  `<button class="btn sm sec" data-act="bulkTag">`,
                  `${ic('hash')}Tag</button>`,
                  `<button class="btn sm sec" data-act="bulkMeth">`,
                  `${ic('credit-card')}Method</button>`,
                  `<button class="btn sm danger" data-act="bulkDel">`,
                  `${ic('trash-2')}Delete</button>`,
                  `</div>`,
                ].join('')
              : '',
          ].join('')
    }`,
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
