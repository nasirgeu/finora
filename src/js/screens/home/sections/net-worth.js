/**
 * Home sections: net worth and overview
 *
 * The net worth card (the figure, this month's change and the parts that add up to it) with the
 * Overall progress row under it, and the overview with totals and rates.
 */

/** The net worth card and, under it, the Overall progress row. */
function homeNetWorthSection(ctx) {
	const savings = savingsInfo();
	return [
		`<div class="span">`,
		homeNetWorthHead(ctx.N),
		homeNetWorthChange(ctx.chg, ctx.prev),
		homeNetWorthParts(ctx.N, savings),
		`</div>`,
		homeProgressRow(savings),
		`</div>`,
	].join('');
}

/** Opens the card: the hide-amounts eye and the net worth figure. */
function homeNetWorthHead(N) {
	const hidden = appState.set.hide;
	return [
		`<div class="card tap nwcard" ${navAttrs('networth')}>`,
		`<button class="eye" data-act="hide" aria-label="${hidden ? 'Show' : 'Hide'} amounts">`,
		iconSvg(hidden ? 'eye-off' : 'eye'),
		`</button>`,
		`<div class="nwlabel">Net worth</div><div class="nwfig num">${formatMoney(N.net)}</div>`,
	].join('');
}

/** The "▲ ₹x (y%) this month" line, hidden together with the amounts. */
function homeNetWorthChange(chg, prev) {
	if (appState.set.hide) return '';
	const pct = prev
		? '(' + formatPercentSigned(Math.abs((chg / Math.abs(prev)) * 100)) + ') '
		: '';
	return [
		[
			`<div class="nwchg ${chg >= 0 ? 'pos' : 'neg'}">`,
			`<span>${chg >= 0 ? '▲' : '▼'}</span>`,
			`<b>${formatMoneyShort(Math.abs(chg))}</b>`,
		].join(''),
		`<span class="sub">${pct}this month</span></div>`,
	].join('');
}

/** What the figure is made of, side by side: each asset and what is owed. */
function homeNetWorthParts(N, savings) {
	const invTab = 'data-act="goTab" data-t="inv" data-s="inv" data-p="{}"';
	const parts = [
		['Bank & Cash', formatMoneyShort(savings.cash), 'var(--c-blue)', navAttrs('accounts')],
		['Investments', formatMoneyShort(savings.inv), 'var(--c-teal)', invTab],
	];
	if (savings.oth)
		parts.push([
			'Other assets',
			formatMoneyShort(savings.oth),
			'var(--c-amber)',
			navAttrs('networth'),
		]);
	if (N.L > 0)
		parts.push([
			'Loans and dues',
			'−' + formatMoneyShort(N.L),
			'var(--neg)',
			navAttrs(homeDebtScreen(N)),
		]);
	// four parts make two rows of two; otherwise they share one row
	const columns = parts.length === 4 ? 2 : parts.length;
	const cells = parts.map((part) => homeNetWorthCell(...part)).join('');
	return `<div class="nwrows" style="--cols:${columns}">${cells}</div>`;
}

/** One tappable part of the card: colour dot and label over the amount. */
function homeNetWorthCell(label, amount, colour, link) {
	return [
		`<button type="button" class="nwrow" ${link}>`,
		`<small><i style="background:${colour}"></i><span>${label}</span></small>`,
		`<b class="num">${amount}</b>`,
		`</button>`,
	].join('');
}

/** Where "Loans and dues" leads: Loans or Credit cards when that is all that is owed. */
function homeDebtScreen(N) {
	const kinds = new Set(N.lp.filter((part) => part.val > 0).map((part) => part.k));
	if (kinds.size === 1 && kinds.has('loan')) return 'loans';
	if (kinds.size === 1 && kinds.has('card')) return 'cards';
	return 'networth';
}

/** The row under the card that opens the Overall progress sheet. */
function homeProgressRow(savings) {
	return [
		`<button type="button" class="card tap progrow" data-act="progDet">`,
		`<span>Overall progress</span>`,
		`<b class="num">${formatMoneyShort(savings.progress)}</b>`,
		iconSvg('chevron-right'),
		`</button>`,
	].join('');
}

/** Overview for the chosen period: income, expenses, savings, the spending bar and a few rates. */
function homeOverviewSection(ctx) {
	const { hl, hn, ps } = ctx;
	const bud =
		homePeriod === 'cur'
			? sumBy(appState.budgets, (b) => Math.max(0, budgetInfo(b).left))
			: null;
	const spendBar = progressBar(
		ps.inc ? (ps.exp / ps.inc) * 100 : 0,
		ps.exp > ps.inc ? 'var(--neg)' : 'var(--acc)',
	);
	// The parts are joined with a newline and two spaces, exactly as the old single template did.
	return [
		homeOverviewHead(hl),
		homeOverviewTotals(ps),
		`<div style="margin:10px 0 6px">${spendBar}</div>`,
		homeOverviewRates(ps, hn, bud),
	].join('\n  ');
}

/** Opens the Overview section: heading, the period switch and the start of the card. */
function homeOverviewHead(hl) {
	return [
		`<div class="span">`,
		`<div class="sh">`,
		`<span>Overview · ${escapeHtml(hl)}`,
		`</span>`,
		`<a ${navAttrs('an')}>Analytics</a>`,
		`</div>`,
		segmentedControl('hp', HOME_PERIODS, homePeriod),
		`<div class="card">`,
	].join('');
}

/** Income, expenses and savings (with where the savings went) for the period. */
function homeOverviewTotals(ps) {
	return [
		[
			`<div class="g3">`,
			`<div>`,
			`<div class="tiny sub">Income</div>`,
			`<div class="num pos" style="font-weight:600">${formatMoneyShort(ps.inc)}</div>`,
			`</div>`,
		].join(''),
		[
			`<div>`,
			`<div class="tiny sub">Expenses</div>`,
			`<div class="num" style="font-weight:600">${formatMoneyShort(ps.exp)}</div>`,
			`</div>`,
		].join(''),
		[
			`<div>`,
			`<div class="tiny sub">Savings</div>`,
			`<div class="num" style="font-weight:600">${formatMoneyShort(ps.sav)}</div>`,
		].join(''),
		[
			`<div class="tiny sub">Put aside ${formatMoneyShort(ps.inv || 0)} · Debt ${formatMoneyShort(ps.debt || 0)} · ${keptLabel(ps.kept || 0)} ${formatMoneyShort(ps.kept || 0)}`,
			`</div>`,
			`</div>`,
			`</div>`,
		].join(''),
	].join('');
}

/** Savings rate, average monthly expenses and budget left; closes the section. */
function homeOverviewRates(ps, hn, bud) {
	const tone = !ps.inc ? '' : ps.rate >= 20 ? 'pos' : ps.rate < 0 ? 'neg' : '';
	const avg =
		hn > 1 ? `<span>Avg expenses <b>${formatMoneyShort(ps.exp / hn)}</b>/mo</span>` : '';
	const left = bud != null ? `<span>Budget left <b>${formatMoneyShort(bud)}</b></span>` : '';
	return [
		[
			`<div class="flex small sub" style="justify-content:space-between;flex-wrap:wrap;gap:4px">`,
			`<span>Savings rate <b class="${tone}">`,
			ps.inc ? formatPercent(ps.rate, 0) : '—',
			`</b>`,
			`</span>`,
		].join(''),
		`${avg}${left}</div></div></div>`,
	].join('');
}
