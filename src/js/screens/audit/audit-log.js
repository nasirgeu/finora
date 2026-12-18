/**
 * Audit log
 *
 * Chronological list of changes.
 */

screens.audit = () => ({
    title: 'Audit history',
    sub: 'Every change Finora makes to your records',
    body: [
        `<div class="list">`,
        appState.audit
            .slice(0, 150)
            .map((a) =>
                listItem({
                    icon: actionChip('history', '#8E8E93'),
                    t1: escapeHtml(a.a),
                    t2: escapeHtml(a.d) + ' · ' + escapeHtml(a.at),
                }),
            )
            .join('') || emptyView('history', 'No changes yet'),
        `</div>`,
    ].join(''),
});
