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
  const { cats, meth } = anSplitExpenses(tx);
  const ds = tx.map(t => t.date).sort();
  const { iv, dv } = anSavedSplit(ds, whole, inc, exp);
  const sv = anSavedTotal(ds, whole, inc, exp);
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

/** Expenses (within the category filter) added up by main category and by payment method. */
function anSplitExpenses(tx) {
  const cats = {};
  const meth = {};
  tx.filter(t => t.type == 'expense' && catFilt(t)).forEach(t => {
    const mc = mainOfTx(t);
    cats[mc] = (cats[mc] || 0) + t.amt;
    meth[t.method] = (meth[t.method] || 0) + t.amt;
  });
  return { cats, meth };
}

/** The monthly aggregates from the month of the first date to the month of the last (dates are sorted). */
function anMonthsSpanned(ds) {
  const c = agg();
  const months = [];
  for (let k = mkOf(ds[0]); k <= mkOf(ds[ds.length - 1]); k = addM(k, 1)) {
    if (c.by[k]) months.push(c.by[k]);
  }
  return months;
}

/** How much of the saving was put aside (investments) and how much repaid debt. */
function anSavedSplit(ds, whole, inc, exp) {
  if (!ds.length) return { iv: 0, dv: 0 };
  if (whole !== false) {
    let iv = 0;
    let dv = 0;
    anMonthsSpanned(ds).forEach(b => {
      iv += b.inv;
      dv += b.debt;
    });
    return { iv, dv };
  }
  const cs = capSave(
    invSavedIn(ds[0], ds[ds.length - 1]),
    debtSavedIn(ds[0], ds[ds.length - 1]),
    inc,
    exp
  );
  return { iv: cs.inv, dv: cs.debt };
}

/** The total saved: the months' savings added up, or income minus spending for a custom range. */
function anSavedTotal(ds, whole, inc, exp) {
  if (!ds.length) return 0;
  if (whole !== false) {
    let sv = 0;
    anMonthsSpanned(ds).forEach(b => {
      sv += b.sav;
    });
    return sv;
  }
  return Math.max(0, inc - exp);
}

function donutBlock(cats, total) {
  const items = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const top = items.slice(0, 7);
  const rest = sum(items.slice(7), x => x[1]);
  const di = top.map(([k, v]) => ({ label: k, val: v, col: catIc(k)[1] }));
  if (rest) di.push({ label: 'Other', val: rest, col: '#b9b9be' });
  const donut = cDonut({ items: di, size: 150, c1: MS(total), c2: 'spent', act: 'anCat' });
  const legend = di.map(i => anDonutLegendRow(i, total)).join('');
  return [
    [
      `<div class="card">`,
      `<div class="flex" style="gap:14px;align-items:center">`,
      `${donut}`,
      `<div class="grow small">${legend}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="tiny sub"`,
      ` style="margin-top:6px">Tap a category to filter. Investments and transfers are not counted as spending.</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** One legend line of the category donut: colour dot, name and share; tapping it filters by that category. */
function anDonutLegendRow(i, total) {
  const link = i.label != 'Other' ? `data-act="anCat" data-v="${esc(i.label)}"` : '';
  const share = total ? Math.round((i.val / total) * 100) : 0;
  return [
    `<div class="flex" style="justify-content:space-between;padding:3px 0;cursor:pointer" ${link}>`,
    [
      `<span class="flex" style="gap:6px;overflow:hidden">`,
      `<b style="width:9px;height:9px;border-radius:3px;background:${i.col};flex:none">`,
      `</b>`,
    ].join(''),
    [
      `<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(i.label)}</span>`,
      `</span>`,
    ].join(''),
    `<span class="sub num">${share}%</span></div>`,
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
  const selected = AN.cats
    .map(
      c =>
        `<button class="chip on" data-act="anCat" data-v="${esc(c)}">${esc(c)} ${ic('x')}</button>`
    )
    .join('');
  return [
    [
      `<div class="chips">`,
      `<button class="chip ${AN.cats.length ? '' : 'on'}" data-act="anCatClr">All categories</button>`,
    ].join(''),
    `${selected}<button class="chip" data-act="anCatPick">${ic('plus')}Category</button></div>`,
  ].join('');
}
