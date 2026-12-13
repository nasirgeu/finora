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

A.txsort = () => {
  sheet({
    title: 'Sort by',
    body: [
      `<div class="list">`,
      [
        ['new', 'Newest first'],
        ['old', 'Oldest first'],
        ['hi', 'Highest amount'],
        ['lo', 'Lowest amount'],
      ]
        .map(([v, l]) =>
          li({
            t1: l,
            rt: TXF.sort == v ? ic('check', 'acc') : '',
            act: 'txsortv',
            ds: `data-v="${v}"`,
            cls: 'noic',
          })
        )
        .join(''),
      `</div>`,
    ].join(''),
  });
};

A.txsortv = d => {
  TXF.sort = d.v;
  closeSheet();
  rr();
};

A.txfilt = () => {
  const ch = (arr, key) =>
    arr
      .map(v =>
        [
          `<button class="chip ${TXF[key].includes(v) ? 'on' : ''}" data-fk="${key}" data-fv="${esc(v)}">`,
          esc(key == 'accts' ? acctName(v) : v),
          `</button>`,
        ].join('')
      )
      .join('');
  sheet({
    title: 'Filters',
    ok: 'Apply',
    cancel: 'Reset',
    body: [
      `<div class="sh">Date range</div>`,
      `<div class="g2" style="margin-bottom:6px">`,
      `<input type="date" class="inp box" id="ff" value="${TXF.from}" aria-label="From">`,
      `<input type="date" class="inp box" id="ft" value="${TXF.to}" aria-label="To">`,
      `</div>`,
      `<div class="chips" style="flex-wrap:wrap;margin:0">`,
      [
        ['This month', CURM + '-01', TD],
        ['Last month', addM(CURM, -1) + '-01', dayK(addM(CURM, -1), 31)],
        ['Last 90 days', addD(TD, -90), TD],
        ['This year', TD.slice(0, 4) + '-01-01', TD],
      ]
        .map(([l, f, t]) => `<button class="chip" data-rng="${f}|${t}">${l}</button>`)
        .join(''),
      `</div>\n <div class="sh">Categories</div>`,
      `<div class="chips" style="flex-wrap:wrap;margin:0">${ch([...EXPCATS, 'Income', 'Transfers'], 'cats')}</div>`,
      `<div class="sh">Payment method</div>`,
      `<div class="chips" style="flex-wrap:wrap;margin:0">${ch(METHODS, 'meths')}</div>`,
      `<div class="sh">Account</div>`,
      `<div class="chips" style="flex-wrap:wrap;margin:0">`,
      `${ch(
        [...S.accounts, ...S.cards].map(a => a.id),
        'accts'
      )}`,
      `</div>`,
    ].join(''),
    mount(sb, ov) {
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
      ov.querySelector('[data-x=cancel]').addEventListener('click', () => {
        TXF.cats = [];
        TXF.meths = [];
        TXF.accts = [];
        TXF.from = '';
        TXF.to = '';
        rr();
      });
    },
    onOk(sb) {
      TXF.from = fv(sb, '#ff');
      TXF.to = fv(sb, '#ft');
      TXF.lim = 60;
      rr();
    },
  });
};
