/**
 * Icon chips
 *
 * Soft-tint icon chips: category, data-identity and navigation variants.
 */

function catIc(c) {
  return CATS[mainOf(c)] || CATS[c] || ['circle', '#8E8E93'];
}

// Icon chips — one style everywhere: soft tint + coloured glyph.
// ib(cat) = category identity colour · ibd(icon,colour) = data identity colour (asset class, fund, event kind) · ibx(icon,colour) = navigation/action chip: brand indigo (or the semantic red/green/amber tokens)
function ib(cat, soft) {
  const [n, c] = catIc(cat);
  return `<span class="ib" style="--c:${soft ? 'var(--acc)' : c}">${ic(n)}</span>`;
}

function ibd(n, c) {
  return `<span class="ib" style="--c:${c || 'var(--acc)'}">${ic(n)}</span>`;
}

function ibx(n, c) {
  const k = /^var\(--(pos|neg|warn|info)\)$/.test(c || '')
    ? c
    : /^#(c8352c|dc2626|e5484d)$/i.test(c || '')
      ? 'var(--neg)'
      : 'var(--acc)';
  return `<span class="ib" style="--c:${k}">${ic(n)}</span>`;
}
