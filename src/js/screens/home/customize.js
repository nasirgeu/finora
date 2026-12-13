/**
 * Customize Home
 *
 * Reorder and hide Home sections.
 */

/** The name shown for each Home section key. */
const HOME_SECTION_NAMES = {
  spent: 'Spending this month',
  top: 'Where it went',
  nw: 'Net worth',
  month: 'Overview',
  safe: 'Safe to spend',
  kpi: 'At a glance',
  ive: 'Income vs expenses',
  savings: 'Savings trend',
  cats: 'Expense categories',
  alloc: 'Investment allocation',
  goals: 'Goals',
  recent: 'Recent transactions',
  upcoming: 'Upcoming',
  insights: 'Finora AI insights',
  health: 'Health score',
};

A.customize = () => {
  sheet({
    title: 'Customize Home',
    ok: 'Done',
    body: '',
    mount(sb) {
      customizeDraw(sb);
      sb.addEventListener('click', e => customizeClick(sb, e));
    },
  });
};

/** Fills the sheet with a row per section (move up, move down, on/off switch). */
function customizeDraw(sb) {
  const rows = S.set.dash.order.map(customizeRow).join('');
  sb.innerHTML = [
    `<p class="hint"`,
    ` style="margin:0 0 10px;padding:0 4px">Turn sections on or off and change their order.</p>`,
    `<div class="list cz">${rows}</div>`,
  ].join('');
  icons();
}

/** One section row: its name, the up and down buttons (disabled at the ends) and the show switch. */
function customizeRow(k, i) {
  const name = HOME_SECTION_NAMES[k];
  const last = S.set.dash.order.length - 1;
  return [
    `<div class="li noic" data-key="${k}"><div class="mid"><div class="t1">${name}</div></div>`,
    [
      `<button class="mv" data-mv="${i}" data-d="-1" aria-label="Move ${name} up" ${i == 0 ? 'disabled' : ''}>`,
      ic('arrow-up'),
      `</button>`,
    ].join(''),
    [
      `<button class="mv" data-mv="${i}" data-d="1" aria-label="Move ${name} down" ${i == last ? 'disabled' : ''}>`,
      ic('arrow-down'),
      `</button>`,
    ].join(''),
    [
      `<span class="tg">`,
      `<input type="checkbox" data-sw="${k}" ${S.set.dash.off.includes(k) ? '' : 'checked'} aria-label="Show ${name}">`,
      `<i>`,
      `</i>`,
      `</span>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** A tap in the sheet: a move button swaps two sections, a switch shows or hides one. */
function customizeClick(sb, e) {
  const m = e.target.closest('[data-mv]');
  if (m) {
    customizeMove(sb, m);
    return;
  }
  const w = e.target.closest('[data-sw]');
  if (w) customizeToggle(w);
}

/** Moves a section one place up or down, redraws the list and slides the rows to their new places. */
function customizeMove(sb, m) {
  const i = +m.dataset.mv;
  const j = i + +m.dataset.d;
  const o = S.set.dash.order;
  if (j < 0 || j >= o.length) return;
  const tops = customizeRowTops(sb);
  [o[i], o[j]] = [o[j], o[i]];
  save();
  customizeDraw(sb);
  rr();
  customizeSlideRows(sb, tops);
}

/** The vertical position of every section row, by section key. */
function customizeRowTops(sb) {
  const tops = {};
  sb.querySelectorAll('[data-key]').forEach(
    r => (tops[r.dataset.key] = r.getBoundingClientRect().top)
  );
  return tops;
}

/** Animates each row from where it was to where it is now. */
function customizeSlideRows(sb, tops) {
  sb.querySelectorAll('[data-key]').forEach(r => {
    const d = tops[r.dataset.key] - r.getBoundingClientRect().top;
    if (d) {
      r.style.transition = 'none';
      r.style.transform = `translateY(${d}px)`;
      r.getBoundingClientRect();
      r.style.transition = 'transform .26s cubic-bezier(.2,.8,.2,1)';
      r.style.transform = '';
    }
  });
}

/** Shows or hides the section whose switch was tapped. */
function customizeToggle(w) {
  const k = w.dataset.sw;
  S.set.dash.off = w.checked ? S.set.dash.off.filter(x => x != k) : [...S.set.dash.off, k];
  save();
  rr();
}
