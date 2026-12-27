/**
 * Icon chips
 *
 * Soft-tint icon chips: category, data-identity and navigation variants.
 */

function categoryIcon(c) {
	return CATS[mainCategoryOf(c)] || CATS[c] || ['circle', 'var(--c-slate)'];
}

// Icon chips — one style everywhere: soft tint + coloured glyph.
// categoryChip(cat) = category identity colour · dataChip(icon,colour) = data identity colour (asset class, fund, event kind) · actionChip(icon,colour) = navigation/action chip: brand indigo (or the semantic red/green/amber tokens)
function categoryChip(cat, soft) {
	const [n, c] = categoryIcon(cat);
	return `<span class="ib" style="--c:${soft ? 'var(--acc)' : c}">${iconSvg(n)}</span>`;
}

function dataChip(n, c) {
	return `<span class="ib" style="--c:${c || 'var(--acc)'}">${iconSvg(n)}</span>`;
}

function actionChip(n, c) {
	const k = /^var\(--(pos|neg|warn|info)\)$/.test(c || '') ? c : 'var(--acc)';
	return `<span class="ib" style="--c:${k}">${iconSvg(n)}</span>`;
}
