/**
 * Net worth
 *
 * Assets, liabilities and history chart.
 */

let NWR = '24';

/** Chip colours for the asset groups. */
const NW_GROUP_COLORS = {
  'Bank accounts': '#3A7BD5',
  Cash: '#8E8E93',
  Investments: '#635BFF',
  Retirement: '#5F6BD8',
  'Other assets': '#8A7F6E',
};

/** The order the asset groups are listed in. */
const NW_GROUP_ORDER = ['Bank accounts', 'Cash', 'Investments', 'Retirement', 'Other assets'];

/** Colours for the segments of the liability breakdown bar, used in turn. */
const NW_LIABILITY_COLORS = ['#c8352c', '#E0673A', '#D9A100', '#8C6A3B', '#A25BD0'];

SC.networth = () => {
  const N = nw();
  const h = nwHist();
  const range = NWR;
  const hs = range == 'all' ? h : h.slice(-+range);
  const gsum = {};
  N.parts.forEach(p => (gsum[p.grp] = (gsum[p.grp] || 0) + p.val));
  // The cards are joined with a newline and a space, exactly as the old single template did.
  return {
    title: 'Net worth',
    right: `<button class="nbtn" data-act="addNW" aria-label="Add asset or debt">${ic('plus')}</button>`,
    body: [
      nwSummaryCard(N, h, hs, range),
      nwAllocationCard(gsum),
      NW_GROUP_ORDER.map(g => nwAssetGroupSection(N, g)).join(''),
      nwLiabilitiesSection(N),
      nwLiabilityBreakdownCard(N),
      nwDoubleCountNote(),
    ].join('\n '),
  };
};

/** Where tapping a net-worth line goes: its detail screen, or the edit sheet for manual items. */
function nwPartLink(p) {
  switch (p.k) {
    case 'acct':
      return { go: 'account', p: { id: p.id } };
    case 'mf':
      return { go: 'mf' };
    case 'gold':
      return { go: 'gold' };
    case 'fd':
      return { go: 'fd' };
    case 'ppf':
      return { go: 'ppf' };
    case 'epf':
      return { go: 'epf' };
    case 'card':
      return { go: 'cards' };
    case 'loan':
      return { go: 'loan', p: { id: p.id } };
    case 'stock':
      return { go: 'stocks' };
    default:
      return { act: p.k == 'oa' ? 'editOA' : 'editOL', ds: `data-id="${p.id}"` };
  }
}

/** The top card: net worth, assets and liabilities, the history chart with its range switch, and a note. */
function nwSummaryCard(N, h, hs, range) {
  const chart = cLine({
    labels: hs.map(x => mlab(x.k)),
    series: [{ name: 'Net worth', col: 'var(--acc)', vals: hs.map(x => x.v), area: true }],
    h: 150,
  });
  const ranges = [
    ['12', '1Y'],
    ['24', '2Y'],
    ['36', '3Y'],
    ['all', 'All'],
  ];
  return [
    nwHeadlineStats(N, h),
    `<div style="margin-top:12px">${seg('nwr', ranges, range)}${chart}</div>` +
      [
        `<div`,
        ` class="tiny sub">Month-end values reconstructed from your transactions, NAV history and loan schedules. Past gold values are estimated.</div>`,
        `</div>`,
      ].join(''),
  ].join('\n ');
}

/** Opens the top card: the net worth figure and the assets / liabilities / change figures under it. */
function nwHeadlineStats(N, h) {
  return [
    [
      `<div class="card">`,
      `<div class="tiny sub">Assets − liabilities</div>`,
      `<div class="big num">${M(N.net)}</div>`,
    ].join(''),
    `<div class="g2 small" style="margin-top:6px"><span>Assets <b class="num">${MS(N.A)}</b></span>`,
    `<span>Liabilities <b class="num ${N.L > 0 ? 'neg' : ''}">${MS(N.L)}</b></span>`,
    `${nwMonthChange(N, h)}${nwYearChange(N, h)}</div>`,
  ].join('');
}

/** "This month" change versus the previous month end (needs two months of history). */
function nwMonthChange(N, h) {
  if (h.length <= 1) return '';
  const d = N.net - h[h.length - 2].v;
  return `<span>This month <b class="${d >= 0 ? 'pos' : 'neg'}">${MS(d, { plus: true })}</b></span>`;
}

/** "12 months" change in rupees and percent versus a year ago (needs 13 months of history). */
function nwYearChange(N, h) {
  if (h.length <= 12) return '';
  const old = h[h.length - 13].v;
  const d = N.net - old;
  const pct = PS((d / Math.abs(old)) * 100);
  return `<span>12 months <b class="${d >= 0 ? 'pos' : 'neg'}">${MS(d, { plus: true })}</b> (${pct})</span>`;
}

/** Stacked bar of the asset groups. */
function nwAllocationCard(gsum) {
  const items = Object.entries(gsum).map(([g, v]) => ({
    label: g,
    val: v,
    col: NW_GROUP_COLORS[g] || '#888',
  }));
  return [
    `<div class="card">`,
    `<div class="small" style="font-weight:600;margin-bottom:8px">Asset allocation</div>`,
    stackBar(items),
    `</div>`,
  ].join('');
}

/** One asset group: its heading with the total, and a row per holding. Empty when the group has none. */
function nwAssetGroupSection(N, g) {
  const parts = N.parts.filter(p => p.grp == g);
  if (!parts.length) return '';
  const rows = parts
    .map(p =>
      li({
        icon: ibd(p.ic, NW_GROUP_COLORS[g]),
        t1: esc(p.name),
        rt: `<span class="num">${M(p.val)}</span>`,
        ...nwPartLink(p),
      })
    )
    .join('');
  return [
    `<div class="sh">`,
    `<span>${g}</span>`,
    `<span class="num">${MS(sum(parts, p => p.val))}</span>`,
    `</div>`,
    `<div class="list">${rows}</div>`,
  ].join('');
}

/** The Liabilities section: heading with the total and a row per card, loan or other debt. */
function nwLiabilitiesSection(N) {
  const rows = N.lp
    .map(p =>
      li({
        icon: ibx(p.ic, '#c8352c'),
        t1: esc(p.name),
        t2: p.grp,
        rt: `<span class="num neg">${M(p.val)}</span>`,
        ...nwPartLink(p),
      })
    )
    .join('');
  const tone = N.L > 0 ? 'neg' : '';
  return [
    `<div class="sh">`,
    `<span>Liabilities</span>`,
    `<span class="num ${tone}">`,
    MS(N.L),
    `</span>`,
    `</div>`,
    `<div class="list">${rows}</div>`,
  ].join('');
}

/** Stacked bar of the liabilities, each in its own colour. */
function nwLiabilityBreakdownCard(N) {
  const items = N.lp.map((p, i) => ({
    label: p.name,
    val: p.val,
    col: NW_LIABILITY_COLORS[i % 5],
  }));
  return [
    `<div class="card">`,
    `<div class="small" style="font-weight:600;margin-bottom:6px">Liability breakdown</div>`,
    stackBar(items),
    `</div>`,
  ].join('');
}

/** Explains why investments and the car are not counted twice. */
function nwDoubleCountNote() {
  return note(
    'No double counting: money moved into a SIP, FD, PPF or gold leaves your bank balance and appears once under the investment. Your car is not counted as an asset; its loan is counted as a liability.',
    'badge-check'
  );
}

A.nwr = d => {
  NWR = d.v;
  rr();
};

A.addNW = () =>
  sheet({
    title: 'Add to net worth',
    body: nwAddMenu(),
  });

/** The "Add to net worth" menu: bank account, other asset, other debt or a loan. */
function nwAddMenu() {
  return [
    [
      `<div class="list">`,
      li({
        icon: ibx('landmark', '#3A7BD5'),
        t1: 'Bank account or wallet',
        act: 'addAcct',
        chev: 1,
      }),
    ].join(''),
    `${li({ icon: ibx('box', '#8A7F6E'), t1: 'Other asset (NPS, bonds, property…)', act: 'addOther', chev: 1 })}`,
    `${li({ icon: ibx('file-minus', '#c8352c'), t1: 'Other debt', act: 'addOL', chev: 1 })}`,
    [
      li({
        icon: ibx('landmark', '#8C6A3B'),
        t1: 'Loan with EMI schedule',
        act: 'addLoan',
        chev: 1,
      }),
      `</div>`,
    ].join(''),
  ].join('');
}

A.addOL = () => {
  closeSheet();
  otherForm('liab');
};

A.editOA = d => otherForm('asset', byId(S.otherAssets, d.id));

A.editOL = d => otherForm('liab', byId(S.otherLiabs, d.id));
