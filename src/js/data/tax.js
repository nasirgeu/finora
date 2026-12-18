/**
 * Tax rules
 *
 * Versioned income-tax rules (FY April–March) and slab calculators. Used by the capital
 * gains page.
 */

// Tax (rules table, versioned)
const TAX_RULES = {
    fy: 2025,
    ver: 'FY 2025-26 (Union Budget 2025)',
    newStd: 75000,
    oldStd: 50000,
    newSlabs: [
        [400000, 0],
        [800000, 0.05],
        [1200000, 0.1],
        [1600000, 0.15],
        [2000000, 0.2],
        [2400000, 0.25],
        [Infinity, 0.3],
    ],
    newRebate: 1200000,
    oldSlabs: [
        [250000, 0],
        [500000, 0.05],
        [1000000, 0.2],
        [Infinity, 0.3],
    ],
    oldRebate: 500000,
    cess: 0.04,
    c80: 150000,
    d80: 25000,
    ltcgEx: 125000,
    ltcg: 0.125,
    stcg: 0.2,
};

function slabTax(x, slabs) {
    let t = 0;
    let prev = 0;
    for (const [l, r] of slabs) {
        if (x > prev) t += (Math.min(x, l) - prev) * r;
        prev = l;
    }
    return t;
}

function taxNew(gross) {
    const ti = Math.max(0, gross - TAX_RULES.newStd);
    if (ti <= TAX_RULES.newRebate) return 0;
    return Math.round(slabTax(ti, TAX_RULES.newSlabs) * (1 + TAX_RULES.cess));
}
