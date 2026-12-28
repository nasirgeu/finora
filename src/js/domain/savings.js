/**
 * Savings views
 *
 * Actual savings, investment savings, debt reduction and how a period's "saved" figure splits.
 */

/* Two savings views. Actual savings = what you hold now (all assets, not family money or repaid loans). Overall progress = actual savings + family savings + loan principal repaid (a tracking number, never part of net worth). */
function savingsInfo() {
	const N = netWorth();
	const cash = sumBy(
		N.parts.filter((p) => p.k === 'acct'),
		(p) => p.val,
	);
	const inv = sumBy(
		N.parts.filter(
			(p) => p.grp === 'Investments' || p.grp === 'Retirement' || (p.k === 'oa' && p.inv),
		),
		(p) => p.val,
	);
	const oth = sumBy(
		N.parts.filter((p) => p.k === 'oa' && !p.inv),
		(p) => p.val,
	);
	const fam = sumBy(
		(appState.given || []).filter(
			(givenEntry) => givenEntry.kind !== 'expense' && givenEntry.date <= TODAY_KEY,
		),
		(g) => g.amt,
	);
	const debt = debtRepaidSavingsIn('0000-01-01', TODAY_KEY);
	const actual = N.A;
	return { cash, inv, oth, actual, fam, debt, progress: actual + fam + debt, net: N.net };
}

/* Saving = money you put aside: transfers into SIP/mutual funds, gold, FDs, PPF/EPF/NPS, stocks, plus Family 'saving' entries. Not income minus spending, never negative. */
function isSavingTransaction(t) {
	return t.type === 'transfer' && /^(mf:|gold:|fd:|ppf|epf|nps|stock|etf)/.test(t.to || '');
}

/* Money borrowed is not your saving: loan money received is a pool that the next investments use up first (oldest first); only the rest counts as saved from your own money. */
function ownSavingsByTransaction() {
	const ev = appState.txns
		.filter(
			(transaction) =>
				transaction.type === 'transfer' &&
				(((transaction.acct || '').startsWith('loan:') &&
					!(transaction.to || '').startsWith('loan:')) ||
					isSavingTransaction(transaction)),
		)
		.sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
	let pool = 0;
	const m = new Map();
	for (const t of ev) {
		if (isSavingTransaction(t)) {
			const b = Math.min(pool, t.amt);
			pool -= b;
			m.set(t, t.amt - b);
		} else pool += t.amt;
	}
	return m;
}

function investedSavingsIn(from, to) {
	const own = ownSavingsByTransaction();
	return (
		sumBy(
			appState.txns.filter(
				(transaction) =>
					transaction.date >= from && transaction.date <= to && own.has(transaction),
			),
			(t) => own.get(t),
		) +
		sumBy(
			(appState.given || []).filter(
				(givenEntry) =>
					givenEntry.kind !== 'expense' &&
					!givenEntry.nodate &&
					givenEntry.date >= from &&
					givenEntry.date <= to,
			),
			(g) => g.amt,
		)
	);
}

/* Debt reduction saving = principal part of loan repayments (interest, fees and GST are neither spending nor saving) */
function debtRepaidSavingsIn(from, to) {
	let a = 0;
	for (const loan of appState.loans || [])
		for (const h of loanInfo(loan, to).hist) if (h.date >= from && h.date <= to) a += h.prin;
	return Math.round(a);
}

/* The "Debt" part of a month's or a range's Saved: everything paid into loans, so each EMI in full (interest included) and any prepayment. The owner counts the whole EMI as saving; Overall progress above counts principal only. */
function loanPaidSavingsIn(from, to) {
	let a = 0;
	for (const loan of appState.loans || [])
		for (const t of loanPays(loan, to)) if (t.type === 'transfer' && t.date >= from) a += t.amt;
	return a;
}

/* Saved = income − spending (never below 0): money you kept in the bank counts, and so does money you put into FDs, funds, gold, loan EMIs or family. Those are only the places it went.
   You can't save more in a month than you earned and didn't spend. Money moved from older savings into an FD or fund is a change of form, not new saving, so it doesn't raise the month's "saved".
   Put aside (`inv`) and Debt are shown in full, and what is left (`kept`) stayed in the bank. When they come to more than was saved, `kept` is negative: that much came from older savings. */
function splitSaved(inv, debt, inc, exp) {
	const sav = Math.max(0, inc - exp);
	return { inv, debt, sav, kept: sav - inv - debt };
}
