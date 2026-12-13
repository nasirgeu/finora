/**
 * Net worth
 *
 * Assets, liabilities and history chart.
 */

SC.networth = () => {
  const N = nw();
  const h = nwHist();
  const grp = g => N.parts.filter(p => p.grp == g);
  let range = NWR;
  const hs = range == 'all' ? h : h.slice(-+range);
  const gsum = {};
  N.parts.forEach(p => (gsum[p.grp] = (gsum[p.grp] || 0) + p.val));
  const cols = {
    'Bank accounts': '#3A7BD5',
    Cash: '#8E8E93',
    Investments: '#635BFF',
    Retirement: '#5F6BD8',
    'Other assets': '#8A7F6E',
  };
  const lnk = p =>
    p.k == 'acct'
      ? { go: 'account', p: { id: p.id } }
      : p.k == 'mf'
        ? { go: 'mf' }
        : p.k == 'gold'
          ? { go: 'gold' }
          : p.k == 'fd'
            ? { go: 'fd' }
            : p.k == 'ppf'
              ? { go: 'ppf' }
              : p.k == 'epf'
                ? { go: 'epf' }
                : p.k == 'card'
                  ? { go: 'cards' }
                  : p.k == 'loan'
                    ? { go: 'loan', p: { id: p.id } }
                    : p.k == 'stock'
                      ? { go: 'stocks' }
                      : { act: p.k == 'oa' ? 'editOA' : 'editOL', ds: `data-id="${p.id}"` };
  return {
    title: 'Net worth',
    right: `<button class="nbtn" data-act="addNW" aria-label="Add asset or debt">${ic('plus')}</button>`,
    body: [
      `<div class="card">`,
      `<div class="tiny sub">Assets − liabilities</div>`,
      `<div class="big num">${M(N.net)}</div>`,
      `<div class="g2 small" style="margin-top:6px">`,
      `<span>Assets <b class="num">${MS(N.A)}</b>`,
      `</span>`,
      `<span>Liabilities <b class="num ${N.L > 0 ? 'neg' : ''}">`,
      MS(N.L),
      `</b>`,
      `</span>`,
      h.length > 1
        ? [
            `<span>This month <b class="${N.net - h[h.length - 2].v >= 0 ? 'pos' : 'neg'}">`,
            MS(N.net - h[h.length - 2].v, { plus: true }),
            `</b>`,
            `</span>`,
          ].join('')
        : '',
      h.length > 12
        ? [
            `<span>12 months <b class="${N.net - h[h.length - 13].v >= 0 ? 'pos' : 'neg'}">`,
            MS(N.net - h[h.length - 13].v, { plus: true }),
            `</b> (`,
            PS(((N.net - h[h.length - 13].v) / Math.abs(h[h.length - 13].v)) * 100),
            `)</span>`,
          ].join('')
        : '',
      `</div>\n <div style="margin-top:12px">`,
      seg(
        'nwr',
        [
          ['12', '1Y'],
          ['24', '2Y'],
          ['36', '3Y'],
          ['all', 'All'],
        ],
        range
      ),
      cLine({
        labels: hs.map(x => mlab(x.k)),
        series: [{ name: 'Net worth', col: 'var(--acc)', vals: hs.map(x => x.v), area: true }],
        h: 150,
      }),
      `</div>`,
      `<div`,
      ` class="tiny sub">Month-end values reconstructed from your transactions, NAV history and loan schedules. Past gold values are estimated.</div>`,
      `</div>\n <div class="card">`,
      `<div class="small" style="font-weight:600;margin-bottom:8px">Asset allocation</div>`,
      stackBar(
        Object.entries(gsum).map(([g, v]) => ({ label: g, val: v, col: cols[g] || '#888' }))
      ),
      `</div>\n `,
      ['Bank accounts', 'Cash', 'Investments', 'Retirement', 'Other assets']
        .map(g =>
          grp(g).length
            ? [
                `<div class="sh">`,
                `<span>${g}</span>`,
                `<span class="num">${MS(sum(grp(g), p => p.val))}</span>`,
                `</div>`,
                `<div class="list">`,
                grp(g)
                  .map(p =>
                    li({
                      icon: ibd(p.ic, cols[g]),
                      t1: esc(p.name),
                      rt: `<span class="num">${M(p.val)}</span>`,
                      ...lnk(p),
                    })
                  )
                  .join(''),
                `</div>`,
              ].join('')
            : ''
        )
        .join(''),
      `\n <div class="sh">`,
      `<span>Liabilities</span>`,
      `<span class="num ${N.L > 0 ? 'neg' : ''}">`,
      MS(N.L),
      `</span>`,
      `</div>`,
      `<div class="list">`,
      N.lp
        .map(p =>
          li({
            icon: ibx(p.ic, '#c8352c'),
            t1: esc(p.name),
            t2: p.grp,
            rt: `<span class="num neg">${M(p.val)}</span>`,
            ...lnk(p),
          })
        )
        .join(''),
      `</div>\n <div class="card">`,
      `<div class="small" style="font-weight:600;margin-bottom:6px">Liability breakdown</div>`,
      stackBar(
        N.lp.map((p, i) => ({
          label: p.name,
          val: p.val,
          col: ['#c8352c', '#E0673A', '#D9A100', '#8C6A3B', '#A25BD0'][i % 5],
        }))
      ),
      `</div>\n `,
      note(
        'No double counting: money moved into a SIP, FD, PPF or gold leaves your bank balance and appears once under the investment. Your car is not counted as an asset; its loan is counted as a liability.',
        'badge-check'
      ),
    ].join(''),
  };
};

let NWR = '24';

A.nwr = d => {
  NWR = d.v;
  rr();
};

A.addNW = () =>
  sheet({
    title: 'Add to net worth',
    body: [
      `<div class="list">`,
      li({
        icon: ibx('landmark', '#3A7BD5'),
        t1: 'Bank account or wallet',
        act: 'addAcct',
        chev: 1,
      }),
      li({
        icon: ibx('box', '#8A7F6E'),
        t1: 'Other asset (NPS, bonds, property…)',
        act: 'addOther',
        chev: 1,
      }),
      li({ icon: ibx('file-minus', '#c8352c'), t1: 'Other debt', act: 'addOL', chev: 1 }),
      li({
        icon: ibx('landmark', '#8C6A3B'),
        t1: 'Loan with EMI schedule',
        act: 'addLoan',
        chev: 1,
      }),
      `</div>`,
    ].join(''),
  });

A.addOL = () => {
  closeSheet();
  otherForm('liab');
};

A.editOA = d => otherForm('asset', byId(S.otherAssets, d.id));

A.editOL = d => otherForm('liab', byId(S.otherLiabs, d.id));
