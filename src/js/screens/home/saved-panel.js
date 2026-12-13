/**
 * Saved panel
 *
 * Actual savings vs. overall progress panel and its tab keyboard navigation.
 */

function savedTile(b) {
  if (b.exp > b.inc)
    return [
      `<div class="card tap" data-act="savDet" style="margin:0;padding:12px 14px;position:relative">`,
      `<span class="exp">${ic('chevron-right')}</span>`,
      `<div class="tiny sub">Saved</div>`,
      `<div class="num" style="font-size:18px;font-weight:600;margin:2px 0 8px">${M(0)}</div>`,
      `<div class="tiny" style="color:var(--neg);line-height:1.35">Spending is ${MS(b.exp - b.inc)} ahead of income this month</div>`,
      `</div>`,
    ].join('');
  const seg = [
    ['Put aside', b.inv, '#635BFF'],
    ['Debt', b.debt, '#0FA3B1'],
    ['In bank', b.kept, '#9AA3B2'],
  ];
  return [
    `<div class="card tap" data-act="savDet" style="margin:0;padding:12px 14px;position:relative">`,
    `<span class="exp">${ic('chevron-right')}</span>`,
    `<div class="tiny sub">Saved</div>`,
    `<div class="num" style="font-size:18px;font-weight:600;margin:2px 0 8px">${M(b.sav)}</div>\n <div style="display:flex;height:5px;border-radius:3px;overflow:hidden;gap:2px;background:var(--line)">`,
    seg
      .map(s => (s[1] > 0 ? `<span style="flex-grow:${s[1]};background:${s[2]}"></span>` : ''))
      .join(''),
    `</div>\n <div style="margin-top:8px;display:grid;gap:3px">`,
    seg
      .map(s =>
        [
          `<div class="flex tiny sub" style="justify-content:space-between">`,
          `<span class="flex" style="gap:5px;align-items:center">`,
          `<b style="width:7px;height:7px;border-radius:50%;background:${s[2]};flex:none">`,
          `</b>`,
          `${s[0]}`,
          `</span>`,
          `<span class="num">${MS(s[1])}</span>`,
          `</div>`,
        ].join('')
      )
      .join(''),
    `</div>`,
    `</div>`,
  ].join('');
}

function trackLine() {
  const f = S.set.trackFrom || '2027-01';
  const c = agg();
  if (CURM < f)
    return `<div class="cap" style="margin-top:8px">Progress tracking starts ${mlong(f)}</div>`;
  return [
    `<div class="cap" style="margin-top:8px">Since ${mlong(f)} · saved <b style="color:#fff">`,
    MS(
      sum(
        c.keys.filter(k => k >= f),
        k => c.by[k].sav
      )
    ),
    `</b>`,
    `</div>`,
  ].join('');
}

function svPanel(w) {
  const v = svInfo();
  const P = (k, l, x, c) =>
    `<div><div class="k"><i style="background:${c}"></i>${l}</div><b class="num">${MS(x)}</b></div>`;
  const parts =
    w == 'actual'
      ? [
          ['Bank & Cash', v.cash, '#C7D2FE'],
          ['Investments', v.inv, '#A5F3FC'],
          ['Other assets', v.oth, '#FDE68A'],
        ]
      : [
          ['Actual savings', v.actual, '#C7D2FE'],
          ['Family savings', v.fam, '#FBCFE8'],
          ['Debt reduction', v.debt, '#A7F3D0'],
        ];
  const tot = sum(parts, p => Math.max(0, p[1]));
  return [
    `<div class="amt num">${M(w == 'actual' ? v.actual : v.progress)}</div>`,
    `<div class="cap">`,
    w == 'actual' ? 'Assets you hold today' : 'Tracking progress, not money you hold',
    `</div>`,
    `<div class="cols">${parts.map(p => P(0, p[0], p[1], p[2])).join('')}</div>`,
    w == 'progress' ? trackLine() : '',
    tot > 0
      ? [
          `<div class="sbar" aria-hidden="true">`,
          parts
            .map(p =>
              p[1] > 0 ? `<span style="flex-grow:${p[1]};background:${p[2]}"></span>` : ''
            )
            .join(''),
          `</div>`,
        ].join('')
      : '',
  ].join('');
}

function svBlock() {
  const w = S.set.svView == 'progress' ? 'progress' : 'actual';
  return [
    `<div class="svt ${w == 'progress' ? 'p' : ''}" role="tablist" aria-label="Savings view">`,
    `<i class="th">`,
    `</i>`,
    `<button role="tab" data-act="svView" data-v="actual" aria-selected="${w == 'actual'}">Actual Savings</button>`,
    `<button role="tab" data-act="svView" data-v="progress" aria-selected="${w == 'progress'}">Overall Progress</button>`,
    `</div>`,
    `<div class="svp" aria-live="polite">${svPanel(w)}</div>`,
  ].join('');
}

A.svView = d => {
  S.set.svView = d.v == 'progress' ? 'progress' : 'actual';
  save();
  const w = S.set.svView;
  const t = document.querySelector('.svt');
  if (!t) {
    rr();
    return;
  }
  t.classList.toggle('p', w == 'progress');
  t.querySelectorAll('button').forEach(b =>
    b.setAttribute('aria-selected', String(b.dataset.v == w))
  );
  t.nextElementSibling.innerHTML = svPanel(w);
};

document.addEventListener('keydown', e => {
  const b = e.target.closest && e.target.closest('.svt button');
  if (b && (e.key == 'ArrowLeft' || e.key == 'ArrowRight')) {
    const o = b.parentElement.querySelectorAll('button')[e.key == 'ArrowRight' ? 1 : 0];
    o.click();
    o.focus();
    e.preventDefault();
  }
});
