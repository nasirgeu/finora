/**
 * Small components
 *
 * Toggle, segmented control, progress bars, notes and empty states.
 */

function toggle(act, on, ds = '') {
  return [
    `<span class="tg">`,
    `<input type="checkbox" ${on ? 'checked' : ''} data-act="${act}" ${ds} aria-label="Toggle">`,
    `<i>`,
    `</i>`,
    `</span>`,
  ].join('');
}

function seg(act, opts, cur, ds = '') {
  return [
    `<div class="seg" role="tablist">`,
    opts
      .map(
        ([v, l]) =>
          `<button class="${v == cur ? 'on' : ''}" data-act="${act}" data-v="${v}" ${ds}>${l}</button>`
      )
      .join(''),
    `</div>`,
  ].join('');
}

function bar(pct, col) {
  return [
    `<div class="bar">`,
    `<i style="width:${clamp(pct, 0, 100)}%;${col ? 'background:' + col : ''}">`,
    `</i>`,
    `</div>`,
  ].join('');
}

function stackBar(items) {
  const t = sum(items, i => Math.max(0, i.val)) || 1;
  return [
    `<div class="stack">`,
    items
      .filter(i => i.val > 0)
      .map(i =>
        [
          `<i style="width:${(i.val / t) * 100}%;background:${i.col}" data-tip="${esc(i.label)}: ${esc(MS(i.val))} · ${Math.round((i.val / t) * 100)}%">`,
          `</i>`,
        ].join('')
      )
      .join(''),
    `</div>`,
    `<div class="legend">`,
    items
      .filter(i => i.val > 0)
      .map(
        i =>
          `<span><b style="background:${i.col}"></b>${esc(i.label)} ${Math.round((i.val / t) * 100)}%</span>`
      )
      .join(''),
    `</div>`,
  ].join('');
}

function note(t, n = 'info') {
  return `<div class="note">${ic(n)}<div>${t}</div></div>`;
}

function empty(n, t, s) {
  return [
    `<div class="empty">`,
    ic(n),
    `<div style="font-weight:600;color:var(--ink)">${t}</div>`,
    `<div class="small" style="margin-top:4px">${s || ''}</div>`,
    `</div>`,
  ].join('');
}

const PAL = [
  '#635BFF',
  '#E0673A',
  '#3A7BD5',
  '#D9A100',
  '#A25BD0',
  '#3E9B5B',
  '#D14D86',
  '#8C6A3B',
  '#2C8FBF',
  '#8E8E93',
];
