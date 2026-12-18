/**
 * Mutual funds screen
 *
 * The Mutual funds screen: value card, allocation, fund list, SIPs and the statement-source
 * note.
 */

/** Top of the value card: current value and the return ring. */
function mfValueHead(m) {
    return [
        [
            `<div class="card">`,
            `<div class="flex" style="justify-content:space-between">`,
            `<div>`,
            `<div class="tiny sub">Current value</div>`,
            `<div class="big num">${formatMoney(m.val)}</div>`,
            `</div>`,
        ].join(''),
        `${progressRing(clamp(m.ret, 0, 100), 58, 'var(--pos)', 6, formatPercentSigned(m.ret, 0))}</div>`,
    ].join('');
}

/** Three figures under the value: invested, gain and XIRR. */
function mfValueStats(m) {
    return [
        [
            `<div class="g3" style="margin-top:10px">`,
            `<div>`,
            `<div class="tiny sub">Invested</div>`,
            `<div class="num" style="font-weight:600">${formatMoneyShort(m.inv)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div>`,
            `<div class="tiny sub">Gain</div>`,
            `<div class="num pos" style="font-weight:600">${formatMoneyShort(m.gain, { plus: true })}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div>`,
            `<div class="tiny sub">XIRR</div>`,
            `<div class="num pos" style="font-weight:600">${formatPercent(m.xirr)}</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Says when the NAVs were last updated, or that they have not been entered yet. */
function mfNavStatus() {
    if (isDemo())
        return (
            'Valuation refreshed ' +
            escapeHtml(appState.mf.navAt) +
            ' · daily refresh simulated, not live'
        );
    if (appState.mf.navDate)
        return 'NAVs as of ' + dateLabel(appState.mf.navDate) + ' · entered by you';
    return 'NAVs not updated yet · tap the pencil to enter today’s NAVs';
}

/** Bottom of the value card: the NAV status line. Closes the card. */
function mfValueFoot() {
    return `<div class="tiny sub" style="margin-top:10px">${iconSvg('clock', '')} ${mfNavStatus()}</div></div>`;
}

/** The value card: value and ring, invested / gain / XIRR, NAV status. */
function mfValueCard(m) {
    return [mfValueHead(m), mfValueStats(m), mfValueFoot()].join('\n ');
}

/** Stacked bar of the holdings by fund type (nothing when there are no funds). */
function mfAllocationCard(items) {
    if (!items.length) return '';
    return [
        `<div class="card">`,
        `<div class="small" style="font-weight:600;margin-bottom:8px">Allocation by fund type</div>`,
        stackBar(items),
        `</div>`,
    ].join('');
}

/** One fund row: name, type and units, value and return. */
function mfFundRow(f) {
    return listItem({
        icon: dataChip('chart-line', f.col),
        t1: escapeHtml(f.name),
        t2: f.cat + ' · ' + f.units.toFixed(3) + ' units',
        rt: `<span class="num">${formatMoneyShort(f.val)}</span>`,
        rt2: `<span class="${f.gain >= 0 ? 'pos' : 'neg'}">${formatPercentSigned(f.ret)}</span>`,
        go: 'fund',
        p: { id: f.id },
    });
}

/** The "Your funds" heading and list. */
function mfFundsList(m) {
    return `<div class="sh">Your funds</div><div class="list">${m.fs.map(mfFundRow).join('')}</div>`;
}

/** The row that opens the form for adding a fund by hand. */
function mfAddFundRow() {
    const row = listItem({
        icon: actionChip('plus'),
        t1: 'Add your own fund',
        t2: 'Enter units, amount invested and today’s NAV from Groww',
        act: 'addFund',
        chev: 1,
    });
    return `<div class="list">${row}</div>`;
}

/** One SIP row: fund, schedule and amount; paused SIPs are greyed out. */
function mfSipRow(sip) {
    const f = findById(FUND_DEFINITIONS, sip.fund);
    const next = sip.on ? relativeDayLabel(nextDate(sip.day)) : 'paused';
    return listItem({
        icon: actionChip('calendar-clock', sip.on ? '#635BFF' : '#8E8E93'),
        t1: escapeHtml(f.name),
        t2: sip.freq + ' on ' + sip.day + ordinalSuffix(sip.day) + ' · next ' + next,
        rt: formatMoney(sip.amt),
        act: 'editSip',
        ds: `data-id="${sip.id}"`,
        chev: 1,
    });
}

/** The "SIPs" heading with its Add link, and the list of SIPs. */
function mfSipsList() {
    const head = `<div class="sh"><span>SIPs</span><a data-act="addSip">Add SIP</a></div>`;
    return `${head}<div class="list">${appState.sips.map(mfSipRow).join('')}</div>`;
}

/** The CAS import row (hidden outside demo mode). */
function mfCasRow() {
    const last =
        appState.mf.lastCas && appState.mf.lastCas !== '—'
            ? 'Last import ' + dateLabel(appState.mf.lastCas) + ' · units since then are estimates'
            : 'Not imported yet';
    const row = listItem({
        icon: actionChip('file-up', '#0FA3B1'),
        t1: 'Import CAS or Groww statement',
        t2: last,
        act: 'casImport',
        chev: 1,
    });
    return `<div class="list" ${isDemo() ? '' : 'style="display:none"'}>${row}</div>`;
}

/** Note explaining where holdings and NAVs come from. */
function mfSourceNote() {
    return noteBox(
        isDemo()
            ? 'Groww has no public API for your holdings. The iPhone app reads units from the CAMS/KFintech CAS PDF you request, and fetches daily NAVs from AMFI. Here NAVs are simulated.'
            : 'Groww has no public API for your holdings, and Finora never fetches prices, so nothing leaves your phone. Enter your units and today’s NAV from Groww, and update the NAVs whenever you want fresh values.',
        'info',
    );
}

screens.mf = () => {
    const m = mutualFundSummary();
    const items = m.fs.map((f) => ({ label: f.cat, val: f.val, col: f.col }));
    return {
        title: 'Mutual funds',
        sub: isDemo()
            ? 'Your funds · <span class="demo">NAV entered by you</span>'
            : 'Your funds · NAV entered by you',
        right: [
            `<button class="nbtn" data-act="${isDemo() ? 'navRefresh' : 'navUpdate'}" aria-label="Update NAVs">`,
            iconSvg(isDemo() ? 'refresh-cw' : 'pencil'),
            `</button>`,
        ].join(''),
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            mfValueCard(m),
            mfAllocationCard(items),
            mfFundsList(m),
            mfAddFundRow(),
            mfSipsList(),
            mfCasRow(),
            mfSourceNote(),
        ].join('\n '),
    };
};

const ordinalSuffix = (n) =>
    n % 10 === 1 && n != 11
        ? 'st'
        : n % 10 === 2 && n != 12
          ? 'nd'
          : n % 10 === 3 && n != 13
            ? 'rd'
            : 'th';
