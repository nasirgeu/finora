/**
 * Home sections: net worth and overview
 *
 * The net worth card (the figure, this month's change and the rows that add up to it) with the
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
		`<div class="hero tap" ${navAttrs('networth')}>`,
		`<button class="eye" data-act="hide" aria-label="${hidden ? 'Show' : 'Hide'} amounts">`,
		iconSvg(hidden ? 'eye-off' : 'eye'),
		`</button>`,
		`<div class="l">Net worth</div><div class="big" style="margin:4px 0 2px">${formatMoney(N.net)}</div>`,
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
			`<div class="nwchg" style="color:${chg >= 0 ? 'var(--hero-pos)' : 'var(--hero-neg)'}">`,
			`<span>${chg >= 0 ? '▲' : '▼'}</span>`,
			`<b>${formatMoneyShort(Math.abs(chg))}</b>`,
		].join(''),
		`<span style="color:var(--hero-sub)">${pct}this month</span></div>`,
	].join('');
}

/** What the figure is made of: a bar of the assets, a row for each and one for what is owed. */
function homeNetWorthParts(N, savings) {
	const invTab = 'data-act="goTab" data-t="inv" data-s="inv" data-p="{}"';
	const assets = [
		['Bank & Cash', savings.cash, 'var(--hero-cash)', navAttrs('accounts')],
		['Investments', savings.inv, 'var(--hero-inv)', invTab],
	];
	if (savings.oth)
		assets.push(['Other assets', savings.oth, 'var(--hero-oth)', navAttrs('networth')]);
	const rows = assets.map(([label, amount, colour, link]) =>
		homeNetWorthRow(label, formatMoneyShort(amount), colour, link),
	);
	if (N.L > 0)
		rows.push(
			homeNetWorthRow(
				'Loans and dues',
				'−' + formatMoneyShort(N.L),
				'var(--hero-neg)',
				navAttrs(homeDebtScreen(N)),
				'owed',
			),
		);
	const bar = assets.some((part) => part[1] > 0)
		? `<div class="nwbar" aria-hidden="true">${savedSegments(assets)}</div>`
		: '';
	return `${bar}<div class="nwrows">${rows.join('')}</div>`;
}

/** One tappable line of the card: colour dot, label, amount and a chevron. */
function homeNetWorthRow(label, amount, colour, link, tone) {
	return [
		`<button type="button" class="nwrow" ${link}>`,
		`<i style="background:${colour}"></i><span>${label}</span>`,
		`<b class="num${tone ? ' ' + tone : ''}">${amount}</b>`,
		iconSvg('chevron-right'),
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
			`<div class="tiny sub">Put aside ${formatMoneyShort(ps.inv || 0)} · Debt ${formatMoneyShort(ps.debt || 0)} · In bank ${formatMoneyShort(ps.kept || 0)}`,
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
