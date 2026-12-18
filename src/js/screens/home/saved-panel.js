/**
 * Saved panel
 *
 * Actual savings vs. overall progress panel and its tab keyboard navigation.
 */

/** The Saved tile on Home: the saved amount split into put aside, debt and in bank. */
function savedTile(b) {
    if (b.exp > b.inc) return savedTileOverspent(b);
    const parts = [
        ['Put aside', b.inv, '#635BFF'],
        ['Debt', b.debt, '#0FA3B1'],
        ['In bank', b.kept, '#9AA3B2'],
    ];
    const legend = parts.map(savedTileLegendRow).join('');
    // The parts are joined with a newline and a space, exactly as the old single template did.
    return [
        savedTileHead(formatMoney(b.sav)),
        [
            `<div style="display:flex;height:5px;border-radius:3px;overflow:hidden;gap:2px;background:var(--line)">${savedSegments(parts)}</div>`,
        ].join(''),
        `<div style="margin-top:8px;display:grid;gap:3px">${legend}</div></div>`,
    ].join('\n ');
}

/** The Saved tile when spending is ahead of income: zero saved and a warning. */
function savedTileOverspent(b) {
    const warning = [
        `<div class="tiny" style="color:var(--neg);line-height:1.35">Spending is ${formatMoneyShort(b.exp - b.inc)} ahead of income this month</div>`,
        `</div>`,
    ].join('');
    return savedTileHead(formatMoney(0)) + warning;
}

/** Opens the Saved tile: chevron, label and the amount. */
function savedTileHead(amount) {
    return [
        [
            `<div class="card tap" data-act="savDet" style="margin:0;padding:12px 14px;position:relative">`,
            `<span class="exp">${iconSvg('chevron-right')}</span>`,
        ].join(''),
        [
            `<div class="tiny sub">Saved</div>`,
            `<div class="num" style="font-size:18px;font-weight:600;margin:2px 0 8px">${amount}</div>`,
        ].join(''),
    ].join('');
}

/** One legend line of the Saved tile: colour dot, label and amount. */
function savedTileLegendRow(s) {
    return [
        [
            `<div class="flex tiny sub" style="justify-content:space-between">`,
            `<span class="flex" style="gap:5px;align-items:center">`,
        ].join(''),
        `<b style="width:7px;height:7px;border-radius:50%;background:${s[2]};flex:none"></b>${s[0]}</span>`,
        `<span class="num">${formatMoneyShort(s[1])}</span></div>`,
    ].join('');
}

/** The coloured segments of a bar: one per [label, amount, colour] with a positive amount, sized by amount. */
function savedSegments(parts) {
    return parts
        .map((p) => (p[1] > 0 ? `<span style="flex-grow:${p[1]};background:${p[2]}"></span>` : ''))
        .join('');
}

function trackLine() {
    const f = appState.set.trackFrom || '2027-01';
    const c = monthlyAggregates();
    if (CURRENT_MONTH_KEY < f)
        return `<div class="cap" style="margin-top:8px">Progress tracking starts ${monthLabelLong(f)}</div>`;
    const saved = sumBy(
        c.keys.filter((k) => k >= f),
        (k) => c.by[k].sav,
    );
    return [
        `<div class="cap" style="margin-top:8px">Since ${monthLabelLong(f)} · saved <b style="color:#fff">${formatMoneyShort(saved)}</b>`,
        `</div>`,
    ].join('');
}

/** The three figures under the headline: Bank & Cash / Investments / Other assets, or the progress parts. */
function savedParts(w, v) {
    return w === 'actual'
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
}

/** One figure under the headline: colour dot, label and amount. */
function savedColumn(label, amount, color) {
    return [
        `<div>`,
        `<div class="k">`,
        `<i style="background:${color}">`,
        `</i>`,
        `${label}`,
        `</div>`,
        `<b class="num">${formatMoneyShort(amount)}</b>`,
        `</div>`,
    ].join('');
}

function savedPanel(w) {
    const v = savingsInfo();
    const parts = savedParts(w, v);
    const tot = sumBy(parts, (p) => Math.max(0, p[1]));
    const headline = formatMoney(w === 'actual' ? v.actual : v.progress);
    const caption =
        w === 'actual' ? 'Assets you hold today' : 'Tracking progress, not money you hold';
    const columns = parts.map((p) => savedColumn(p[0], p[1], p[2])).join('');
    const bars =
        tot > 0 ? `<div class="sbar" aria-hidden="true">${savedSegments(parts)}</div>` : '';
    return [
        `<div class="amt num">${headline}</div>`,
        `<div class="cap">${caption}</div>`,
        `<div class="cols">${columns}</div>`,
        `${w === 'progress' ? trackLine() : ''}${bars}`,
    ].join('');
}

function savedBlock() {
    const w = appState.set.svView === 'progress' ? 'progress' : 'actual';
    const tabs = [
        [
            `<div class="svt ${w === 'progress' ? 'p' : ''}" role="tablist" aria-label="Savings view">`,
            `<i class="th">`,
            `</i>`,
        ].join(''),
        [
            `<button role="tab" data-act="svView" data-v="actual" aria-selected="${w === 'actual'}">Actual Savings</button>`,
        ].join(''),
        [
            `<button role="tab" data-act="svView" data-v="progress" aria-selected="${w === 'progress'}">Overall Progress</button>`,
            `</div>`,
        ].join(''),
    ].join('');
    return `${tabs}<div class="svp" aria-live="polite">${savedPanel(w)}</div>`;
}

actions.svView = (dataset) => {
    appState.set.svView = dataset.v === 'progress' ? 'progress' : 'actual';
    saveState();
    const w = appState.set.svView;
    const t = document.querySelector('.svt');
    if (!t) {
        rerender();
        return;
    }
    t.classList.toggle('p', w === 'progress');
    t.querySelectorAll('button').forEach((b) =>
        b.setAttribute('aria-selected', String(b.dataset.v == w)),
    );
    t.nextElementSibling.innerHTML = savedPanel(w);
};

document.addEventListener('keydown', (event) => {
    const b = event.target.closest && event.target.closest('.svt button');
    if (b && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const o = b.parentElement.querySelectorAll('button')[event.key === 'ArrowRight' ? 1 : 0];
        o.click();
        o.focus();
        event.preventDefault();
    }
});
