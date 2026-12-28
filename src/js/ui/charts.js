/**
 * Charts
 *
 * SVG bar, line, donut, ring and horizontal bar charts with tooltips.
 */

// Charts (SVG)
let chartGradientCount = 0;

/** A path through the points that curves gently and never overshoots them (monotone cubic). */
function smoothPath(points) {
	const at = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1);
	if (points.length < 3) return 'M' + points.map(at).join('L');
	const slopes = points
		.slice(1)
		.map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0] || 1));
	const tangent = (i) => {
		const before = slopes[i - 1];
		const after = slopes[i];
		if (before === undefined) return after;
		if (after === undefined) return before;
		if (before * after <= 0) return 0;
		return (2 * before * after) / (before + after);
	};
	let path = 'M' + at(points[0]);
	for (let i = 1; i < points.length; i++) {
		const [x0, y0] = points[i - 1];
		const [x1, y1] = points[i];
		const third = (x1 - x0) / 3;
		path += `C${at([x0 + third, y0 + tangent(i - 1) * third])} ${at([x1 - third, y1 - tangent(i) * third])} ${at([x1, y1])}`;
	}
	return path;
}

/** A bar with rounded top corners (bottom corners for a negative value) and a flat base. */
function barPath(x, top, width, height, isNegative) {
	const r = Math.min(6, width / 2, height);
	const bottom = top + height;
	if (isNegative)
		return `M${x},${top}H${x + width}V${bottom - r}Q${x + width},${bottom} ${x + width - r},${bottom}H${x + r}Q${x},${bottom} ${x},${bottom - r}Z`;
	return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + width - r}Q${x + width},${top} ${x + width},${top + r}V${bottom}Z`;
}

/** How strongly a bar is drawn: other months fade when one is chosen, or when `focus` marks the current one. */
function barOpacity(o, i) {
	if (o.sel != null) return o.sel == i ? 1 : 0.3;
	if (o.focus != null) return o.focus === i ? 1 : 0.5;
	return 1;
}
function niceMax(v) {
	if (v <= 0) return 1;
	const p = 10 ** Math.floor(Math.log10(v));
	const n = v / p;
	return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function formatAxisValue(v, extra = 0) {
	const a = Math.abs(v);
	const g = v < 0 ? '−' : '';
	return a >= 1e7
		? g + (a / 1e7).toFixed(1 + extra) + 'Cr'
		: a >= 1e5
			? g + (a / 1e5).toFixed((a >= 1e6 ? 0 : 1) + extra) + 'L'
			: a >= 1e3
				? g + (a / 1e3).toFixed(extra) + 'K'
				: g + a.toFixed(extra);
}

/** Decimals the axis needs so that no two of its labels read the same. */
function axisDecimals(values) {
	let extra = 0;
	while (extra < 2 && new Set(values.map((v) => formatAxisValue(v, extra))).size < values.length)
		extra++;
	return extra;
}

const chartWidth = () => (document.body.classList.contains('desk') ? 560 : 340);

/** Colour key under a chart: one dot and name per series. */
function chartLegend(ser) {
	return [
		`<div class="legend">`,
		ser
			.map((s) => `<span><b style="background:${s.col}"></b>${escapeHtml(s.name)}</span>`)
			.join(''),
		`</div>`,
	].join('');
}

function barChart(o) {
	const W = chartWidth();
	const H = o.h || 160;
	const L = 34;
	const B = 18;
	const T = 8;
	const ser = o.series;
	const n = o.labels.length;
	const all = ser.flatMap((s) => s.vals);
	if (!all.some((v) => v)) return '<div class="chartnone">Nothing to chart yet</div>';
	const mx = niceMax(Math.max(...all, 0));
	const mn = Math.min(0, ...all) < 0 ? -niceMax(-Math.min(...all)) : 0;
	const y = (v) => T + ((mx - v) / (mx - mn)) * (H - T - B);
	const bw = (W - L) / n;
	const gw = bw * 0.7;
	const sw = gw / ser.length;
	let g = '';
	const ticks = [0, 1, 2, 3].map((i) => mn + ((mx - mn) * i) / 3);
	const decimals = axisDecimals(ticks);
	for (const v of ticks) {
		g += [
			`<line class="gl" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>`,
			`<text x="${L - 4}" y="${y(v) + 3}" text-anchor="end">`,
			`${appState.set.hide ? '' : formatAxisValue(v, decimals)}`,
			`</text>`,
		].join('');
	}
	const step = Math.ceil(n / (o.maxLabels || 8));
	o.labels.forEach((lb, i) => {
		const x0 = L + i * bw + (bw - gw) / 2;
		ser.forEach((s, j) => {
			const v = s.vals[i] || 0;
			const y0 = y(Math.max(0, v));
			const h = Math.abs(y(v) - y(0));
			const height = Math.max(v ? 1 : 0, h);
			g += [
				`<path d="${barPath(x0 + j * sw + 0.5, y0, Math.max(1, sw - 1), height, v < 0)}" fill="${s.cols ? s.cols[i] : s.col}" opacity="${barOpacity(o, i)}" data-tip="${escapeHtml(lb)} · ${escapeHtml(s.name || '')} ${escapeHtml(formatMoney(v))}" ${o.act ? `data-act="${o.act}" data-i="${i}"` : ''}/>`,
			].join('');
		});
		if (i % step === 0 || (i == n - 1 && n <= 14))
			g += `<text x="${L + i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${escapeHtml(lb)}</text>`;
	});
	return [
		`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(o.aria || 'Bar chart')}">`,
		`${g}`,
		`</svg>`,
		ser.length > 1 || o.legend ? chartLegend(ser) : '',
	].join('');
}

/** Month labels along the bottom of a line chart, skipping any that would overlap. */
function lineChartXLabels(o, n, W, H, x) {
	let g = '';
	const step = Math.ceil(n / (o.maxLabels || 5));
	let edge = -9;
	o.labels.forEach((lb, i) => {
		if (i % step) return;
		const w = String(lb).length * 5.6;
		const cx = x(i);
		const st = i == 0 ? cx : cx - w / 2;
		if (st < edge + 8 || cx + w / 2 > W + 2) return;
		edge = st + w;
		g += `<text x="${cx}" y="${H - 4}" text-anchor="${i == 0 ? 'start' : 'middle'}">${escapeHtml(lb)}</text>`;
	});
	return g;
}

function lineChart(o) {
	const W = chartWidth();
	const H = o.h || 150;
	const L = o.noAxis ? 4 : 34;
	const B = 18;
	const T = 10;
	const ser = o.series;
	const n = o.labels.length;
	const all = ser.flatMap((s) => s.vals.filter((v) => v != null && isFinite(v)));
	if (!all.length || n < 2)
		return (
			'<div class="chartnone">' +
			(n < 2 && all.length
				? 'History builds up as you keep using Finora'
				: 'Not enough data yet') +
			'</div>'
		);
	let mx = Math.max(...all);
	let mn = Math.min(...all);
	if (o.zero) mn = Math.min(0, mn);
	const pd0 = (mx - mn) * 0.08 || 1;
	mx += pd0;
	if (!o.zero) mn -= pd0;
	const x = (i) => L + (n <= 1 ? 0 : i / (n - 1)) * (W - L - 6);
	const y = (v) => T + ((mx - v) / (mx - mn)) * (H - T - B);
	let g = '';
	const ticks = [0, 1, 2, 3].map((i) => mn + ((mx - mn) * i) / 3);
	const decimals = axisDecimals(ticks);
	if (!o.noAxis)
		for (const v of ticks) {
			g += [
				`<line class="gl" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>`,
				`<text x="${L - 4}" y="${y(v) + 3}" text-anchor="end">`,
				`${appState.set.hide ? '' : formatAxisValue(v, decimals)}`,
				`</text>`,
			].join('');
		}
	if (o.zero && mn < 0)
		g += [
			`<line x1="${L}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--sub)" stroke-width=".8" stroke-dasharray="3 3"/>`,
		].join('');
	if (o.band && o.band[1] > mn) {
		const t0 = y(Math.min(o.band[1], mx));
		const b0 = y(Math.max(o.band[0], mn));
		g += [
			`<rect x="${L}" y="${t0}" width="${W - L}" height="${Math.max(0, b0 - t0)}" fill="var(--neg)" opacity=".1"/>`,
		].join('');
	}
	ser.forEach((s) => {
		const pts = s.vals.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
		if (!pts.length) return;
		const d = smoothPath(pts);
		if (s.area) {
			const id = 'cg' + ++chartGradientCount;
			const base = y(Math.max(mn, 0));
			g += [
				`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">`,
				`<stop offset="0" style="stop-color:${s.col};stop-opacity:.15"/>`,
				`<stop offset="1" style="stop-color:${s.col};stop-opacity:0"/></linearGradient>`,
				`<path d="${d}L${pts[pts.length - 1][0]},${base}L${pts[0][0]},${base}Z" fill="url(#${id})"/>`,
			].join('');
		}
		g += [
			`<path d="${d}" fill="none" stroke="${s.col}" stroke-width="${s.w || 2}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="5 4"' : ''}/>`,
		].join('');
		s.vals.forEach((v, i) => {
			if (v != null)
				g += [
					`<circle cx="${x(i)}" cy="${y(v)}" r="${n > 40 ? 6 : 9}" fill="transparent" data-tip="${escapeHtml(o.labels[i])} · ${escapeHtml(s.name || '')} ${escapeHtml(formatMoney(v))}"/>`,
				].join('');
		});
		const lp = pts[pts.length - 1];
		g += `<circle cx="${lp[0]}" cy="${lp[1]}" r="3" fill="${s.col}"/>`;
	});
	if (!o.noAxis) g += lineChartXLabels(o, n, W, H, x);
	return [
		`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(o.aria || 'Line chart')}">`,
		`${g}`,
		`</svg>`,
		ser.length > 1 ? chartLegend(ser) : '',
	].join('');
}

/** At most six slices plus one muted "Everything else", so small ones stay readable. */
function donutSlices(items) {
	if (items.length <= 7) return items;
	const bySize = [...items].sort((a, b) => b.val - a.val);
	const rest = sumBy(bySize.slice(6), (i) => i.val);
	const other = { label: 'Everything else', val: rest, col: 'var(--cat-neutral)', isRest: true };
	return [...bySize.slice(0, 6), other];
}

function donutChart(o) {
	const sz = o.size || 150;
	const r = sz / 2 - 12;
	const C = 2 * Math.PI * r;
	const t = sumBy(o.items, (i) => i.val) || 1;
	const slices = donutSlices(o.items);
	const chosen = o.sel == null || o.sel < 0 ? null : o.items[o.sel];
	// a chosen item that was folded into "Everything else" lights that slice up
	const isShown = chosen && slices.some((slice) => slice.label === chosen.label);
	let off = 0;
	let g = '';
	slices.forEach((it) => {
		const f = it.val / t;
		const isChosen = chosen && (isShown ? it.label === chosen.label : !!it.isRest);
		g += [
			`<circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="${it.col}" stroke-width="${isChosen ? 24 : 18}" opacity="${chosen && !isChosen ? 0.3 : 1}" stroke-dasharray="${Math.max(0, f * C - 2.5)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 ${sz / 2} ${sz / 2})" data-tip="${escapeHtml(it.label)} ${escapeHtml(formatMoney(it.val))} · ${(f * 100).toFixed(1)}%" `,
			o.act && !it.isRest ? `data-act="${o.act}" data-v="${escapeHtml(it.label)}"` : '',
			` style="cursor:pointer"/>`,
		].join('');
		off += f * C;
	});
	return [
		`<svg class="ch" viewBox="0 0 ${sz} ${sz}" style="width:${sz}px;height:${sz}px;flex:none">`,
		`${g}`,
		`<text x="${sz / 2}" y="${sz / 2 - 2}" text-anchor="middle" style="font-size:15px;font-weight:700;fill:var(--ink)">`,
		escapeHtml(o.c1 || ''),
		`</text>`,
		`<text x="${sz / 2}" y="${sz / 2 + 14}" text-anchor="middle" style="font-size:11px">`,
		escapeHtml(o.c2 || ''),
		`</text>`,
		`</svg>`,
	].join('');
}

function progressRing(pct, sz = 64, col = 'var(--acc)', w = 7, lab) {
	const r = sz / 2 - w / 2 - 1;
	const C = 2 * Math.PI * r;
	return [
		`<svg class="ring" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}">`,
		`<circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="var(--fill)" stroke-width="${w}"/>`,
		`<circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${(C * clamp(pct, 0, 100)) / 100} ${C}" transform="rotate(-90 ${sz / 2} ${sz / 2})"/>`,
		`<text x="50%" y="50%" dy="4" text-anchor="middle" style="font-size:${sz / 4.6}px;font-weight:700;fill:var(--ink);font-family:inherit">`,
		`${lab !== undefined ? lab : Math.round(pct) + '%'}`,
		`</text>`,
		`</svg>`,
	].join('');
}

function horizontalBars(items, o = {}) {
	const mx = Math.max(...items.map((i) => i.val), 1);
	return items
		.map((i) =>
			[
				`<div style="padding:7px 0" ${i.act || ''}>`,
				`<div class="flex" style="justify-content:space-between;font-size:13.5px;margin-bottom:5px">`,
				`<span class="flex" style="gap:6px">`,
				i.dot
					? `<b style="width:9px;height:9px;border-radius:3px;background:${i.col};display:inline-block"></b>`
					: '',
				escapeHtml(i.label),
				`</span>`,
				`<span class="num">`,
				`${o.fmt ? o.fmt(i) : formatMoney(i.val)}`,
				i.extra ? ` <span class="sub small">${i.extra}</span>` : '',
				`</span>`,
				`</div>`,
				progressBar((i.val / mx) * 100, i.col),
				`</div>`,
			].join(''),
		)
		.join('');
}
