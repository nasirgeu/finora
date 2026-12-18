/**
 * Number-field guard
 *
 * Blocks minus, exponent and more than two decimals in amount fields.
 */

/* Number-field guard: no minus/exponent, max 2 decimals, min 0 unless data-neg or id in NEGATIVE_OK_FIELD_IDS */
const NEGATIVE_OK_FIELD_IDS = ['ab', 'eab'];

const allowsNegative = (e) => e.dataset.neg != null || NEGATIVE_OK_FIELD_IDS.includes(e.id);

function numInit(e) {
    if (!allowsNegative(e) && e.getAttribute('min') == null) e.min = '0';
    e.inputMode = e.inputMode || 'decimal';
}

function numKey(event) {
    const e = event.target;
    if (!e || e.type !== 'number' || event.ctrlKey || event.metaKey) return;
    if (['e', 'E', '+'].includes(event.key) || (event.key === '-' && !allowsNegative(e)))
        event.preventDefault();
}

function numIn(event) {
    const e = event.target;
    if (!e || e.type !== 'number') return;
    const v = e.value;
    if (v !== '') delete e.dataset.bad;
    if (v === '') return;
    if (!allowsNegative(e) && +v < 0) {
        e.value = '';
        e.dataset.bad = 'neg';
        return;
    }
    const m = v.match(/^(-?\d*)\.(\d+)$/);
    const st = e.getAttribute('step');
    const dec = st && st !== 'any' && /\./.test(st) ? st.split('.')[1].length : 2;
    if (m && m[2].length > dec) e.value = m[1] + '.' + m[2].slice(0, dec);
}

function numCheck(sheetBody) {
    for (const e of sheetBody.querySelectorAll('input[type=number]')) {
        const lab = (
            (e.closest('label') || {}).querySelector?.('span')?.textContent ||
            e.getAttribute('aria-label') ||
            'This field'
        ).trim();
        if (e.dataset.bad === 'neg') {
            return lab + ' can’t be negative.';
        }
        if (e.validity && e.validity.badInput) return lab + ' is not a valid number.';
        if (e.value !== '' && !allowsNegative(e) && +e.value < 0)
            return lab + ' can’t be negative.';
        if (e.value !== '' && !isFinite(+e.value)) return lab + ' is not a valid number.';
        if (e.value !== '' && /rate|%|inflation|return/i.test(lab) && +e.value > 100)
            return lab + ' must be between 0 and 100.';
    }
    return '';
}
