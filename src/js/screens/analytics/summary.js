/**
 * Analytics summary
 *
 * Totals, category donut, method split and category chips.
 */

let AN = {
  mode: 'month',
  k: addM(CURM, 0),
  y: +CURM.slice(0, 4),
  from: addD(TD, -90),
  to: TD,
  cats: [],
  dsel: null,
};

function catFilt(t) {
  return !AN.cats.length || AN.cats.includes(mainOfTx(t));
}

function anSummary(tx, months, whole) {
  const inc = sum(
    tx.filter(t => t.type == 'income'),
    t => t.amt
  );
  const exp = sum(
    tx.filter(t => t.type == 'expense' && catFilt(t)),
    t => t.amt
  );
  const cats = {};
  const meth = {};
  tx.filter(t => t.type == 'expense' && catFilt(t)).forEach(t => {
    {
      const mc = mainOfTx(t);
      cats[mc] = (cats[mc] || 0) + t.amt;
    }
    meth[t.method] = (meth[t.method] || 0) + t.amt;
  });
  const ds = tx.map(t => t.date).sort();
  let iv = 0;
  let dv = 0;
  if (ds.length) {
    if (whole !== false) {
      const c = agg();
      for (let k = mkOf(ds[0]); k <= mkOf(ds[ds.length - 1]); k = addM(k, 1)) {
        const b = c.by[k];
        if (b) {
          iv += b.inv;
          dv += b.debt;
        }
      }
    } else {
      const cs = capSave(
        invSavedIn(ds[0], ds[ds.length - 1]),
        debtSavedIn(ds[0], ds[ds.length - 1]),
        inc,
        exp
      );
      iv = cs.inv;
      dv = cs.debt;
    }
  }
  let sv = 0;
  if (ds.length) {
    if (whole !== false) {
      const c = agg();
      for (let k = mkOf(ds[0]); k <= mkOf(ds[ds.length - 1]); k = addM(k, 1)) {
        const b = c.by[k];
        if (b) sv += b.sav;
      }
    } else sv = Math.max(0, inc - exp);
  }
  return {
    inc,
    exp,
    sav: sv,
    sinv: iv,
    sdebt: dv,
    skept: Math.max(0, sv - iv - dv),
    rate: inc ? (sv / inc) * 100 : 0,
    cats,
    meth,
    n: tx.length,
  };
}

function donutBlock(cats, total) {
  const items = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const top = items.slice(0, 7);
  const rest = sum(items.slice(7), x => x[1]);
  const di = top.map(([k, v]) => ({ label: k, val: v, col: catIc(k)[1] }));
  if (rest) di.push({ label: 'Other', val: rest, col: '#b9b9be' });
  return [
    `<div class="card">`,
    `<div class="flex" style="gap:14px;align-items:center">`,
    cDonut({ items: di, size: 150, c1: MS(total), c2: 'spent', act: 'anCat' }),
    `<div class="grow small">`,
    di
      .map(i =>
        [
          `<div class="flex" style="justify-content:space-between;padding:3px 0;cursor:pointer" `,
          i.label != 'Other' ? `data-act="anCat" data-v="${esc(i.label)}"` : '',
          `>`,
          `<span class="flex" style="gap:6px;overflow:hidden">`,
          `<b style="width:9px;height:9px;border-radius:3px;background:${i.col};flex:none">`,
          `</b>`,
          `<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(i.label)}</span>`,
          `</span>`,
          `<span class="sub num">`,
          `${total ? Math.round((i.val / total) * 100) : 0}%</span>`,
          `</div>`,
        ].join('')
      )
      .join(''),
    `</div>`,
    `</div>`,
    `<div class="tiny sub"`,
    ` style="margin-top:6px">Tap a category to filter. Investments and transfers are not counted as spending.</div>`,
    `</div>`,
  ].join('');
}

function methBlock(meth) {
  return [
    `<div class="card">`,
    hbars(
      Object.entries(meth)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v], i) => ({ label: k, val: v, col: PAL[i], dot: 1 }))
    ),
    `</div>`,
  ].join('');
}

function catChips() {
  return [
    `<div class="chips">`,
    `<button class="chip ${AN.cats.length ? '' : 'on'}" data-act="anCatClr">All categories</button>`,
    AN.cats
      .map(
        c =>
          `<button class="chip on" data-act="anCat" data-v="${esc(c)}">${esc(c)} ${ic('x')}</button>`
      )
      .join(''),
    `<button class="chip" data-act="anCatPick">`,
    `${ic('plus')}Category</button>`,
    `</div>`,
  ].join('');
}
