/**
 * Audit trail
 *
 * Records every change to a record in S.audit.
 */

function audit(a, d) {
  S.audit.unshift({ at: TD + ' ' + new Date().toTimeString().slice(0, 5), a, d: d || '' });
  if (S.audit.length > 300) S.audit.length = 300;
}
