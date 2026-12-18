/**
 * Home sections: recent, upcoming, insights and health
 *
 * Recent transactions, upcoming bills and events, the insights list and the health score card.
 */

/** The five latest transactions. */
function homeRecentSection() {
    const rows =
        appState.txns
            .slice(0, 5)
            .map((t) => transactionRow(t))
            .join('') || emptyView('list', 'No transactions yet');
    return [
        `<div>`,
        `<div class="sh">`,
        `<span>Recent transactions</span>`,
        `<a data-act="goTab" data-t="txns" data-s="txns" data-p="{}">View all</a>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
        `</div>`,
    ].join('');
}

/** Bills, EMIs, SIPs and reminders due in the next 30 days (up to six). */
function homeUpcomingSection() {
    const ev = upcoming(TODAY_KEY, addDays(TODAY_KEY, 30))
        .filter((e) => !e.paid && (e.amt > 0 || e.kind === 'Reminder'))
        .slice(0, 6);
    const rows = ev.length
        ? ev.map(homeUpcomingRow).join('')
        : emptyView('calendar-check', 'Nothing due in 30 days');
    return [
        `<div>`,
        `<div class="sh">`,
        `<span>Upcoming</span>`,
        `<a ${navAttrs('reminders')}>Reminders</a>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
        `</div>`,
    ].join('');
}

/** Icon colour for an upcoming event: green for inflows, then a colour per kind. */
function homeEventColor(e) {
    return e.inflow
        ? 'var(--pos)'
        : e.kind === 'EMI'
          ? '#8C6A3B'
          : e.kind === 'SIP'
            ? '#635BFF'
            : e.kind === 'Reminder'
              ? '#D97706'
              : '#5F6BD8';
}

/** One upcoming event row; tapping it opens the event sheet. */
function homeUpcomingRow(e) {
    return listItem({
        icon: dataChip(e.ic, homeEventColor(e)),
        t1: escapeHtml(e.name),
        t2: e.kind + ' · ' + relativeDayLabel(e.d),
        rt: e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${formatMoney(e.amt)}</span>` : '',
        act: 'evt',
        ds: `data-e="${escapeHtml(JSON.stringify(e))}"`,
    });
}

/** The Finora AI insights list (top five). */
function homeInsightsSection() {
    return [
        `<div class="span">`,
        `<div class="sh">`,
        `<span>Finora AI insights</span>`,
        `<a ${navAttrs('cfo')}>Ask Finora AI</a>`,
        `</div>`,
        `<div class="list">${insightList(5)}</div>`,
        `</div>`,
    ].join('');
}

/** The health score card with the weakest area. */
function homeHealthSection() {
    const hs = healthReport();
    const weakest = hs.comp
        .slice()
        .sort((a, b) => a.s - b.s)[0]
        .k.toLowerCase();
    const verdict = hs.score >= 70 ? 'Good shape' : 'Room to improve';
    return [
        [
            `<div class="card tap flex" style="gap:14px" ${navAttrs('health')}>`,
            progressRing(hs.score, 64, healthScoreColor(hs.score), 7, hs.score),
        ].join(''),
        [
            `<div class="grow">`,
            `<div style="font-weight:600">Financial health score</div>`,
            `<div class="small sub">`,
            `${verdict} · weakest area: ${weakest}`,
            `</div>`,
            `</div>`,
            iconSvg('chevron-right', 'chev'),
            `</div>`,
        ].join(''),
    ].join('');
}
