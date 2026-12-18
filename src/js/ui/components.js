/**
 * Small components
 *
 * Toggle, segmented control, progress bars, notes, empty states and the account picker options.
 */

function toggleSwitch(act, on, ds = '') {
    return [
        `<span class="tg">`,
        `<input type="checkbox" ${on ? 'checked' : ''} data-act="${act}" ${ds} aria-label="Toggle">`,
        `<i>`,
        `</i>`,
        `</span>`,
    ].join('');
}

function segmentedControl(act, opts, cur, ds = '') {
    return [
        `<div class="seg" role="tablist">`,
        opts
            .map(
                ([v, l]) =>
                    `<button class="${v == cur ? 'on' : ''}" data-act="${act}" data-v="${v}" ${ds}>${l}</button>`,
            )
            .join(''),
        `</div>`,
    ].join('');
}

function progressBar(pct, col) {
    return [
        `<div class="bar">`,
        `<i style="width:${clamp(pct, 0, 100)}%;${col ? 'background:' + col : ''}">`,
        `</i>`,
        `</div>`,
    ].join('');
}

function stackBar(items) {
    const t = sumBy(items, (i) => Math.max(0, i.val)) || 1;
    return [
        `<div class="stack">`,
        items
            .filter((i) => i.val > 0)
            .map((i) =>
                [
                    `<i style="width:${(i.val / t) * 100}%;background:${i.col}" data-tip="${escapeHtml(i.label)}: ${escapeHtml(formatMoneyShort(i.val))} · ${Math.round((i.val / t) * 100)}%">`,
                    `</i>`,
                ].join(''),
            )
            .join(''),
        `</div>`,
        `<div class="legend">`,
        items
            .filter((i) => i.val > 0)
            .map(
                (i) =>
                    `<span><b style="background:${i.col}"></b>${escapeHtml(i.label)} ${Math.round((i.val / t) * 100)}%</span>`,
            )
            .join(''),
        `</div>`,
    ].join('');
}

/** An info box: an icon and a line of (already escaped) HTML. */
function noteBox(html, icon = 'info') {
    return `<div class="note">${iconSvg(icon)}<div>${html}</div></div>`;
}

/** The centred placeholder shown when a list has nothing in it. */
function emptyView(icon, title, subtitle) {
    return [
        `<div class="empty">`,
        iconSvg(icon),
        `<div style="font-weight:600;color:var(--ink)">${title}</div>`,
        `<div class="small" style="margin-top:4px">${subtitle || ''}</div>`,
        `</div>`,
    ].join('');
}

/** The `<option>` list of an account picker, with the account `selectedId` pre-selected. */
function accountOptions(selectedId, accounts = appState.accounts) {
    return accounts
        .map(
            (account) =>
                `<option value="${account.id}" ${account.id == selectedId ? 'selected' : ''}>${escapeHtml(account.name)}</option>`,
        )
        .join('');
}

const CHART_PALETTE = [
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
