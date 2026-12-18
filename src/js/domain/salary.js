/**
 * Salary
 *
 * Net and gross pay from a payslip.
 */

function salaryNet(payslip) {
	return (
		payslip.basic +
		payslip.hra +
		payslip.special +
		payslip.other -
		payslip.pf -
		payslip.tds -
		payslip.pt -
		(payslip.od || 0)
	);
}

/** The day of the month the salary usually arrives: the most common day in the last six credits (0 when there are none). */
function usualSalaryDay() {
	const credits = appState.txns.filter(isSalaryTransaction).slice(0, 6);
	const counts = {};
	credits.forEach((transaction) => {
		const day = +transaction.date.slice(8);
		counts[day] = (counts[day] || 0) + 1;
	});
	let best = 0;
	credits.forEach((transaction) => {
		const day = +transaction.date.slice(8);
		if (counts[day] > (counts[best] || 0)) best = day;
	});
	return best;
}

/**
 * The day of the month the salary reminder is shown on. The owner's choice (`set.salaryDay`, 0 = off)
 * wins; otherwise it follows the usual day of the recent credits, and there is no reminder until
 * there are credits to learn it from.
 */
function salaryExpectedDay() {
	const chosen = appState.set.salaryDay;
	if (chosen !== undefined && chosen !== null) return +chosen || 0;
	return usualSalaryDay();
}

function salaryGross(payslip) {
	return payslip.basic + payslip.hra + payslip.special + payslip.other;
}
