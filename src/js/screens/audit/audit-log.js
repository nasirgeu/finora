/**
 * Audit log
 *
 * Chronological list of changes.
 */

SC.audit = () => ({
  title: 'Audit history',
  sub: 'Every change Finora makes to your records',
  body: [
    `<div class="list">`,
    S.audit
      .slice(0, 150)
      .map(a =>
        li({ icon: ibx('history', '#8E8E93'), t1: esc(a.a), t2: esc(a.d) + ' · ' + esc(a.at) })
      )
      .join('') || empty('history', 'No changes yet'),
    `</div>`,
  ].join(''),
});
