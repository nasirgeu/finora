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

actions.customize = () => {
    sheet({
        title: 'Customize Home',
        ok: 'Done',
        body: '',
        mount(sheetBody) {
            customizeDraw(sheetBody);
            sheetBody.addEventListener('click', (event) => customizeClick(sheetBody, event));
        },
    });
};

/** Fills the sheet with a row per section (name, move up, move down, show switch). Tapping a row toggles it. */
function customizeDraw(sheetBody) {
    const rows = appState.set.dash.order.map(customizeRow).join('');
    sheetBody.innerHTML = [
        `<p class="hint"`,
        ` style="margin:0 0 10px;padding:0 4px">Turn sections on or off and change their order.</p>`,
        `<div class="list cz">${rows}</div>`,
    ].join('');
}

/** One section row: its name, the up and down buttons (disabled at the ends) and the show switch. */
function customizeRow(k, i) {
    const name = HOME_SECTION_NAMES[k];
    const last = appState.set.dash.order.length - 1;
    return [
        `<div class="li noic" data-key="${k}"><div class="mid"><div class="t1">${name}</div></div>`,
        [
            `<button class="mv" data-mv="${i}" data-d="-1" aria-label="Move ${name} up" ${i == 0 ? 'disabled' : ''}>`,
            iconSvg('arrow-up'),
            `</button>`,
        ].join(''),
        [
            `<button class="mv" data-mv="${i}" data-d="1" aria-label="Move ${name} down" ${i == last ? 'disabled' : ''}>`,
            iconSvg('arrow-down'),
            `</button>`,
        ].join(''),
        [
            `<span class="tg">`,
            `<input type="checkbox" data-sw="${k}" ${appState.set.dash.off.includes(k) ? '' : 'checked'} aria-label="Show ${name}">`,
            `<i>`,
            `</i>`,
            `</span>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/**
 * A tap in the sheet. A move button swaps two sections. A tap anywhere else on a row (its name, the
 * space around the switch, or the switch itself) shows or hides that section.
 */
function customizeClick(sheetBody, event) {
    const moveButton = event.target.closest('[data-mv]');
    if (moveButton) {
        customizeMove(sheetBody, moveButton);
        return;
    }
    if (event.target.closest('button')) return;
    const row = event.target.closest('[data-key]');
    if (!row) return;
    const showSwitch = row.querySelector('[data-sw]');
    // The checkbox has already flipped itself when the tap landed on it; for any other tap, flip it here.
    if (event.target !== showSwitch) showSwitch.checked = !showSwitch.checked;
    customizeToggle(showSwitch);
}

/** Moves a section one place up or down, redraws the list and slides the rows to their new places. */
function customizeMove(sheetBody, m) {
    const i = +m.dataset.mv;
    const j = i + +m.dataset.d;
    const o = appState.set.dash.order;
    if (j < 0 || j >= o.length) return;
    const tops = customizeRowTops(sheetBody);
    [o[i], o[j]] = [o[j], o[i]];
    saveState();
    customizeDraw(sheetBody);
    refreshHomeSoon();
    customizeSlideRows(sheetBody, tops);
}

/** The vertical position of every section row, by section key. */
function customizeRowTops(sheetBody) {
    const tops = {};
    sheetBody
        .querySelectorAll('[data-key]')
        .forEach((r) => (tops[r.dataset.key] = r.getBoundingClientRect().top));
    return tops;
}

/** Animates each row from where it was to where it is now. */
function customizeSlideRows(sheetBody, tops) {
    sheetBody.querySelectorAll('[data-key]').forEach((r) => {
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
    appState.set.dash.off = w.checked
        ? appState.set.dash.off.filter((x) => x != k)
        : [...appState.set.dash.off, k];
    saveState();
    refreshHomeSoon();
}

const HOME_REFRESH_DELAY_MS = 350;
let homeRefreshTimer = 0;

/**
 * Redraws the Home screen behind the sheet once the owner pauses. Redrawing on every tap would block
 * the phone for a moment each time and make quick taps on the switches feel dropped.
 */
function refreshHomeSoon() {
    clearTimeout(homeRefreshTimer);
    homeRefreshTimer = setTimeout(rerender, HOME_REFRESH_DELAY_MS);
}
