/**
 * Budget period and safe to spend
 *
 * Budget period boundaries, last salary, safe-to-spend and budget thresholds (75/90/100%).
 */

function budgetPeriod() {
	const b = appState.set.budDay || 1;
	let s = dateInMonth(CURRENT_MONTH_KEY, b);
	if (TODAY_KEY < s) s = dateInMonth(addMonths(CURRENT_MONTH_KEY, -1), b);
	const e = addDays(dateInMonth(addMonths(monthKeyOf(s), 1), b), -1);
	return { s, e, days: daysBetween(s, e) + 1, left: daysBetween(TODAY_KEY, e) + 1 };
}

function isSalaryTransaction(t) {
	return (
		t.type === 'income' && (t.cat === 'Salary' || !!t.sal || /\bsalary\b/i.test(t.mer || ''))
	);
}

function lastSalaryNet() {
	const s = appState.sal[appState.sal.length - 1];
	if (s) return salaryNet(s);
	const transaction = appState.txns.find(isSalaryTransaction);
	return transaction ? transaction.amt : 0;
}

function safeToSpend() {
	const p = budgetPeriod();
	const tx = transactionsBetween(p.s, p.e);
	const inc =
		sumBy(
			tx.filter((t) => t.type === 'income' && t.cat === 'Salary'),
			(t) => t.amt,
		) || lastSalaryNet();
	const spent = sumBy(
		tx.filter((t) => t.type === 'expense'),
		(t) => t.amt,
	);
	const today = sumBy(
		tx.filter((t) => t.type === 'expense' && t.date == TODAY_KEY),
		(t) => t.amt,
	);
	const up = upcoming(TODAY_KEY, p.e).filter(
		(e) =>
			!e.paid &&
			!e.inflow &&
			e.d >= TODAY_KEY &&
			['Bill', 'EMI', 'Insurance'].includes(e.kind),
	);
	const sip = upcoming(TODAY_KEY, p.e).filter((e) => e.kind === 'SIP' && !e.paid);
	const commit = sumBy(up, (e) => e.amt);
	const sips = sumBy(sip, (e) => e.amt);
	const saveT = Math.round((inc * (appState.set.saveRate || 0)) / 100);
	const sipsDone = sumBy(
		tx.filter((t) => t.cat === 'Investment' && t.to && t.to.startsWith('mf:')),
		(t) => t.amt,
	);
	const remaining = inc - spent - commit - sips - Math.max(0, saveT - sipsDone - sips);
	const daily = Math.max(0, remaining) / p.left;
	const budLeft = sumBy(appState.budgets, (b) => Math.max(0, budgetInfo(b).left));
	return {
		p,
		inc,
		spent,
		today,
		commit,
		sips,
		saveT,
		remaining,
		daily,
		safeToday: Math.max(0, daily - today),
		up,
		budLeft,
	};
}

function budgetInfo(b, pp) {
	const p = pp || budgetPeriod();
	const spent = sumBy(
		transactionsBetween(
			p.s,
			p.e,
			(t) => t.type === 'expense' && mainCategoryOf(t.cat) == b.cat,
		),
		(t) => t.amt,
	);
	let carry = 0;
	if (b.cf) {
		const ps = dateInMonth(addMonths(monthKeyOf(p.s), -1), appState.set.budDay || 1);
		const pe = addDays(p.s, -1);
		carry = Math.max(
			0,
			b.limit -
				sumBy(
					transactionsBetween(ps, pe, (t) => t.type === 'expense' && t.cat == b.cat),
					(t) => t.amt,
				),
		);
	}
	const lim = b.limit + carry;
	const pct = lim ? (spent / lim) * 100 : 0;
	return {
		spent,
		carry,
		lim,
		left: lim - spent,
		pct,
		lvl: pct > 100 ? 3 : pct >= 90 ? 2 : pct >= 75 ? 1 : 0,
	};
}

/**
 * The budget for the whole period: the overall amount the owner set (against all spending), or else the
 * category budgets added together (against spending in those categories). Null when there is neither.
 * `pct` is how much is used and `pace` how much of the period has gone, both 0 to 100 and beyond.
 */
function overallBudget() {
	const period = budgetPeriod();
	const own = appState.set.monthBudget || 0;
	let limit = own;
	let spent = 0;
	if (own) {
		const expenses = transactionsBetween(period.s, period.e, (t) => t.type === 'expense');
		spent = sumBy(expenses, (t) => t.amt);
	} else {
		appState.budgets.forEach((budget) => {
			const info = budgetInfo(budget, period);
			limit += info.lim;
			spent += info.spent;
		});
	}
	if (!limit) return null;
	const elapsed = period.days - period.left + 1;
	return {
		period,
		limit,
		spent,
		left: limit - spent,
		pct: (spent / limit) * 100,
		pace: (elapsed / period.days) * 100,
		own: !!own,
	};
}
