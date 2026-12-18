/**
 * Gold
 *
 * Gold holdings valued at the owner-entered rate.
 */

function goldRate(karat) {
    return (appState.goldRate.k24 * karat) / 24;
}

function goldSummary() {
    const h = appState.gold.map((goldHolding) => {
        const rate = goldRate(goldHolding.karat);
        const val = goldHolding.g * rate;
        return {
            ...goldHolding,
            rate,
            val,
            gain: val - goldHolding.price,
            ret: ((val - goldHolding.price) / goldHolding.price) * 100,
        };
    });
    return {
        h,
        g: sumBy(h, (x) => x.g),
        inv: sumBy(h, (x) => x.price),
        val: sumBy(h, (x) => x.val),
    };
}
