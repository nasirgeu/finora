/**
 * Saved tile
 *
 * The Saved tile on Home, and the coloured bar segments it shares with the net worth card.
 */

/** The Saved tile on Home: the saved amount split into put aside, debt and in bank. */
function savedTile(b) {
	if (b.exp > b.inc) return savedTileOverspent(b);
	const parts = [
		['Put aside', b.inv, 'var(--acc)'],
		['Debt', b.debt, 'var(--c-teal)'],
		[keptLabel(b.kept), b.kept, 'var(--c-slate)'],
	];
	const legend = parts.map(savedTileLegendRow).join('');
	// The parts are joined with a newline and a space, exactly as the old single template did.
	return [
		savedTileHead(formatMoney(b.sav)),
		[
			`<div style="display:flex;height:5px;border-radius:3px;overflow:hidden;gap:2px;background:var(--line)">${savedSegments(parts)}</div>`,
		].join(''),
		`<div style="margin-top:8px;display:grid;gap:3px">${legend}</div></div>`,
	].join('\n ');
}

/** Names what is left after Put aside and Debt; below zero, that much came from older savings. */
function keptLabel(kept) {
	return kept < 0 ? 'Old savings' : 'In bank';
}

/** The Saved tile when spending is ahead of income: zero saved and a warning. */
function savedTileOverspent(b) {
	const warning = [
		`<div class="tiny" style="color:var(--neg);line-height:1.35">Spending is ${formatMoneyShort(b.exp - b.inc)} ahead of income this month</div>`,
		`</div>`,
	].join('');
	return savedTileHead(formatMoney(0)) + warning;
}

/** Opens the Saved tile: chevron, label and the amount. */
function savedTileHead(amount) {
	return [
		[
			`<div class="card tap" data-act="savDet" style="margin:0;padding:12px 14px;position:relative">`,
			`<span class="exp">${iconSvg('chevron-right')}</span>`,
		].join(''),
		[
			`<div class="tiny sub">Saved</div>`,
			`<div class="num" style="font-size:18px;font-weight:600;margin:2px 0 8px">${amount}</div>`,
		].join(''),
	].join('');
}

/** One legend line of the Saved tile: colour dot, label and amount. */
function savedTileLegendRow(s) {
	return [
		[
			`<div class="flex tiny sub" style="justify-content:space-between">`,
			`<span class="flex" style="gap:5px;align-items:center">`,
		].join(''),
		`<b style="width:7px;height:7px;border-radius:50%;background:${s[2]};flex:none"></b>${s[0]}</span>`,
		`<span class="num">${formatMoneyShort(s[1])}</span></div>`,
	].join('');
}

/** The coloured segments of a bar: one per [label, amount, colour] with a positive amount, sized by amount. */
function savedSegments(parts) {
	return parts
		.map((p) => (p[1] > 0 ? `<span style="flex-grow:${p[1]};background:${p[2]}"></span>` : ''))
		.join('');
}
