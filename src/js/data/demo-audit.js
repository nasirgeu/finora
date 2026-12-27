/**
 * Demo data: audit log
 *
 * A short audit trail. Only used by the #demo data.
 */

function demoAuditLog(START, T) {
	return [
		{
			at: TODAY_KEY + ' 09:00',
			a: 'Demo data created',
			d:
				T.length +
				' transactions across ' +
				(monthsBetween(START, CURRENT_MONTH_KEY) + 1) +
				' months',
		},
	];
}
