/**
 * Number formatting
 *
 * Indian digit grouping: ₹1,25,000 / ₹1.25 L / ₹1.2 Cr, percentages, and the hide-balances
 * switch.
 */

function formatNumber(n) {
	n = Math.round(n);
	return Math.abs(n).toLocaleString(appState && appState.set.fmt === 'intl' ? 'en-US' : 'en-IN');
}

function formatMoney(n, o = {}) {
	if (appState && appState.set.hide && !o.show) return '₹ ••••';
	const s = (n < 0 ? '−' : o.plus && n > 0 ? '+' : '') + '₹' + formatNumber(n);
	return s;
}

function formatMoneyShort(n, o = {}) {
	if (appState && appState.set.hide && !o.show) return '₹ ••••';
	const a = Math.abs(n);
	const g = n < 0 ? '−' : o.plus && n > 0 ? '+' : '';
	if (appState.set.fmt === 'intl') {
		return a >= 1e6
			? g + '₹' + (a / 1e6).toFixed(2) + 'M'
			: a >= 1e4
				? g + '₹' + (a / 1e3).toFixed(1) + 'K'
				: g + '₹' + formatNumber(a);
	}
	return a >= 1e7
		? g + '₹' + (a / 1e7).toFixed(2) + ' Cr'
		: a >= 1e5
			? g + '₹' + (a / 1e5).toFixed(2) + ' L'
			: g + '₹' + formatNumber(a);
}

/** An amount short enough for a calendar cell, without the ₹ sign: 2,235 · 12.4K · 1.3L. */
function formatMoneyCell(n) {
	if (appState.set.hide) return '••';
	if (n < 10000) return formatNumber(n);
	const units =
		appState.set.fmt === 'intl'
			? [
					[1e6, 'M'],
					[1e3, 'K'],
				]
			: [
					[1e7, 'Cr'],
					[1e5, 'L'],
					[1e3, 'K'],
				];
	const [size, unit] = units.find(([from]) => n >= from);
	const value = n / size;
	return (value < 100 ? +value.toFixed(1) : Math.round(value)) + unit;
}

const formatPercent = (n, d = 1) =>
	(isFinite(n) ? (n >= 0 ? '' : '−') + Math.abs(n).toFixed(d) : '0') + '%';

const formatPercentSigned = (n, d = 1) => (n > 0 ? '+' : '') + formatPercent(n, d);
