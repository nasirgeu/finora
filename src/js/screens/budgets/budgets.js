/**
 * Budgets
 *
 * Per-category budgets, suggestions and alerts.
 */

const BUDGET_LEVEL_LABELS = ['', 'Warning · 75%', 'Alert · 90%', 'Exceeded'];
const BUDGET_LEVEL_COLORS = ['var(--acc)', '#D9A100', '#E0673A', 'var(--neg)'];

SC.budgets = () => {
  const p = period();
  const B = S.budgets.map(b => ({ ...b, ...budInfo(b) }));
  const tl = sum(B, b => b.lim);
  const ts = sum(B, b => b.spent);
  return {
    title: 'Budgets',
    sub: `${dshort(p.s)} – ${dshort(p.e)} · ${p.left} days left`,
    right: `<button class="nbtn" data-act="addBud" aria-label="Add budget">${ic('plus')}</button>`,
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [
      B.length && tl > 0 ? budgetSummaryCard(p, tl, ts) : '',
      budgetCategories(B),
      B.length ? budgetComparison(B, tl) : '',
      budgetHint(),
    ].join('\n '),
  };
};

/** Ring and totals for all budgets together: spent so far, what is left, and how far into the period we are. */
function budgetSummaryCard(p, tl, ts) {
  const ringColor = ts > tl ? 'var(--neg)' : 'var(--acc)';
  const spentPct = Math.round((ts / tl) * 100);
  const periodPct = Math.round(((p.days - p.left + 1) / p.days) * 100);
  return [
    [
      `<div class="card flex" style="gap:16px">`,
      ring(clamp((ts / tl) * 100, 0, 100), 86, ringColor, 9, spentPct + '%'),
    ].join(''),
    [
      `<div class="grow">`,
      `<div class="tiny sub">Spent of total budget</div>`,
      `<div class="mid2 num">${M(ts)}</div>`,
    ].join(''),
    `<div class="small sub">of ${M(tl)} · ${M(Math.max(0, tl - ts))} left</div>`,
    `<div class="small sub">Pace: ${periodPct}% of the period has passed</div></div></div>`,
  ].join('');
}

/** The "Categories" heading with one row per budget, or the empty state when there are none. */
function budgetCategories(B) {
  if (!B.length) return budgetEmptyState();
  return '<div class="sh">Categories</div>' + B.map(budgetRow).join('');
}

function budgetEmptyState() {
  const action = budSuggest().length
    ? [
        `<button class="btn" data-act="budSuggest">`,
        `${ic('wand-sparkles')} Suggest from my spending</button>`,
      ].join('')
    : `<button class="btn" data-act="addBud">${ic('plus')} Add a budget</button>`;
  return (
    empty(
      'gauge',
      'No budgets yet',
      'Set a monthly limit for a category and Finora will track it.'
    ) + action
  );
}

/** One budget: category, spent of limit, what is left (or over) and a progress bar. */
function budgetRow(b) {
  const carried = b.carry ? ` · incl. ${M(b.carry)} carried over` : '';
  const leftText = b.left < 0 ? M(-b.left) + ' over' : M(b.left) + ' left';
  const levelPill = b.lvl
    ? `<div><span class="pill ${b.lvl >= 2 ? 'r' : 'y'}">${BUDGET_LEVEL_LABELS[b.lvl]}</span></div>`
    : '';
  return [
    `<div class="card tap" data-act="editBud" data-id="${b.id}"><div class="flex">${ib(b.cat)}`,
    [
      `<div class="grow">`,
      `<b>${b.cat}</b>`,
      `<div class="small sub">`,
      `${M(b.spent)} of ${M(b.lim)}${carried}`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<div style="text-align:right">`,
      `<b class="num ${b.left < 0 ? 'neg' : ''}">`,
      `${leftText}`,
      `</b>`,
      `${levelPill}`,
      `</div>`,
      `</div>`,
    ].join(''),
    `<div style="margin-top:10px">${bar(b.pct, BUDGET_LEVEL_COLORS[b.lvl])}</div></div>`,
  ].join('');
}

/** Chart and table comparing the last few months with the total budget. */
function budgetComparison(B, tl) {
  return [
    `<div class="sh">Monthly comparison</div><div class="card">${budgetComparisonChart(B, tl)}`,
    `${budgetComparisonTable(B)}<div class="tiny sub">Red = over that month’s limit.</div></div>`,
  ].join('\n ');
}

/** Spending in budgeted categories for each of the last six months against the total budget. */
function budgetComparisonChart(B, tl) {
  const ks = agg().keys.slice(-6);
  const sp = ks.map(k =>
    sum(
      S.txns.filter(
        t => t.type == 'expense' && mkOf(t.date) == k && B.some(b => b.cat == mainOfTx(t))
      ),
      t => t.amt
    )
  );
  return cBars({
    labels: ks.map(k => MN[+k.slice(5) - 1]),
    series: [
      {
        name: 'Spent in budgeted categories',
        col: 'var(--acc)',
        vals: sp,
        cols: sp.map(v => (v > tl ? 'var(--neg)' : 'var(--acc)')),
      },
      { name: 'Total budget', col: 'var(--fill)', vals: ks.map(() => tl) },
    ],
    h: 130,
  });
}

/** Per-category spend for the three months before this one, plus the current period. */
function budgetComparisonTable(B) {
  const pastMonths = agg().keys.slice(-4, -1);
  const head = pastMonths.map(k => `<th>${MN[+k.slice(5) - 1]}</th>`).join('');
  const rows = B.map(b => budgetComparisonRow(b, pastMonths)).join('');
  return [
    `<table class="tb" style="margin-top:8px">`,
    `<thead>`,
    `<tr>`,
    `<th>Category</th>`,
    `${head}`,
    `<th>Now</th>`,
    `</tr>`,
    `</thead>`,
    `<tbody>${rows}</tbody>`,
    `</table>`,
  ].join('');
}

function budgetComparisonRow(b, pastMonths) {
  const cells = pastMonths
    .map(k => {
      const v = sum(
        S.txns.filter(t => t.type == 'expense' && mainOfTx(t) == b.cat && mkOf(t.date) == k),
        t => t.amt
      );
      return `<td class="${v > b.limit ? 'neg' : ''}">${MS(v)}</td>`;
    })
    .join('');
  return [
    `<tr>`,
    `<td>${b.cat}</td>`,
    `${cells}`,
    `<td class="${b.spent > b.lim ? 'neg' : ''}">`,
    `<b>${MS(b.spent)}</b>`,
    `</td>`,
    `</tr>`,
  ].join('');
}

function budgetHint() {
  return [
    `<p class="hint">Warning at 75%, alert at 90%, and an alert when a budget is exceeded. Unused budget carries forward where you turn it on. The budget period starts on day ${S.set.budDay} of each month (change it in Settings).</p>`,
  ].join('');
}

function budSuggest() {
  const c = agg();
  const ks = c.keys.slice(-4, -1).filter(k => c.by[k] && c.by[k].exp > 0);
  if (!ks.length) return [];
  const o = {};
  ks.forEach(k => Object.entries(c.by[k].cats).forEach(([m, v]) => (o[m] = (o[m] || 0) + v)));
  return Object.entries(o)
    .filter(([m]) => MAINCATS.includes(m) && !S.budgets.some(b => b.cat == m))
    .map(([m, v]) => [m, Math.max(500, Math.round(v / ks.length / 500) * 500)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
}

A.budSuggest = () => {
  const L = budSuggest();
  if (!L.length) {
    toast('Not enough spending history yet');
    return;
  }
  sheet({
    title: 'Suggested budgets',
    ok: 'Create budgets',
    body: budSuggestBody(L),
    onOk(sb) {
      const pick = [...sb.querySelectorAll('[data-bs]')]
        .filter(x => x.checked)
        .map(x => L[+x.dataset.bs]);
      if (!pick.length) return ferr(sb, 'Pick at least one category.');
      pick.forEach(([m, v]) => S.budgets.push({ id: uid('b'), cat: m, limit: v, cf: false }));
      audit('Added budgets', pick.length + ' from spending');
      save();
      rr();
      toast(pick.length + ' budget' + (pick.length == 1 ? '' : 's') + ' created');
    },
  });
};

/** Sheet body listing the suggested budgets, each with a tick box. */
function budSuggestBody(L) {
  const intro = [
    `<p class="hint"`,
    ` style="margin-top:0">Based on your average spending in recent full months, rounded to the nearest ₹500. Untick any you don't want; you can change every limit later.</p>`,
  ].join('');
  return `${intro}<div class="list">${L.map(budSuggestRow).join('')}</div>`;
}

function budSuggestRow([m, v], i) {
  return [
    `<label class="li"><span class="grow"><b>${esc(m)}</b>`,
    `<span class="tiny sub" style="display:block">about ${M(v)} a month</span></span>`,
    `<span class="tg"><input type="checkbox" data-bs="${i}" checked><i></i></span></label>`,
  ].join('');
}

/** Sheet body for adding or editing one budget: category, limit, roll-over switch and average spend. */
function budFormBody(b, isNew, avg) {
  const categories = MAINCATS.filter(c => c == b.cat || !S.budgets.some(x => x.cat == c))
    .map(c => `<option ${c == b.cat ? 'selected' : ''}>${c}</option>`)
    .join('');
  const remove = isNew
    ? ''
    : `<button class="btn danger" data-act="delBud" data-id="${b.id}">Delete budget</button>`;
  return [
    `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
    [
      `<label>`,
      `<span>Category</span>`,
      `<select id="bc" ${isNew ? '' : 'disabled'}>`,
      `${categories}`,
      `</select>`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Monthly limit ₹</span>`,
      `<input id="bl" type="number" inputmode="numeric" value="${b.limit}" autofocus>`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Roll over unused</span>`,
      `<span class="grow">`,
      `</span>`,
      `<span class="tg">`,
      `<input type="checkbox" id="bcf" ${b.cf ? 'checked' : ''}>`,
      `<i>`,
      `</i>`,
      `</span>`,
      `</label>`,
    ].join(''),
    [
      `</div>`,
      `</div>`,
      `<p class="hint" id="bavg">Your average over the last 3 months: ${M(avg, { show: true })}`,
      `</p>`,
      `${remove}`,
    ].join(''),
  ].join('');
}

function budForm(b) {
  const isNew = !b;
  b = b || { cat: MAINCATS.find(c => !S.budgets.some(x => x.cat == c)), limit: '', cf: false };
  const avg = sum(agg().keys.slice(-4, -1), k => agg().by[k].cats[b.cat] || 0) / 3;
  sheet({
    title: isNew ? 'New budget' : b.cat + ' budget',
    ok: 'Save',
    body: budFormBody(b, isNew, avg),
    mount(sb) {
      const s = sb.querySelector('#bc');
      s &&
        s.addEventListener('change', () => {
          const a = sum(agg().keys.slice(-4, -1), k => agg().by[k].cats[s.value] || 0) / 3;
          sb.querySelector('#bavg').textContent =
            'Your average over the last 3 months: ' + M(a, { show: true });
        });
    },
    onOk(sb) {
      const l = +fv(sb, '#bl');
      if (!(l > 0)) return ferr(sb, 'Enter a monthly limit.');
      const o = {
        cat: isNew ? fv(sb, '#bc') : b.cat,
        limit: l,
        cf: sb.querySelector('#bcf').checked,
      };
      if (isNew) S.budgets.push({ id: uid('b'), ...o });
      else Object.assign(byId(S.budgets, b.id), o);
      audit(isNew ? 'Added budget' : 'Edited budget', o.cat + ' ' + l);
      save();
      rr();
      toast(o.cat + ' budget saved');
    },
  });
}

A.addBud = () => budForm();

A.editBud = d => budForm(byId(S.budgets, d.id));

A.delBud = async d => {
  const b = byId(S.budgets, d.id);
  if (!(await ask('Delete budget?', b.cat + ' will no longer have a limit.', 'Delete', true)))
    return;
  S.budgets = S.budgets.filter(x => x != b);
  save();
  closeSheet();
  rr();
  toast('Budget deleted', () => {
    S.budgets.push(b);
    save();
    rr();
  });
};
