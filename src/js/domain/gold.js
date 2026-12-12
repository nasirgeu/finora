/**
 * Gold
 *
 * Gold holdings valued at the owner-entered rate.
 */

function goldRate(karat) {
  return (S.goldRate.k24 * karat) / 24;
}

function goldAll() {
  const h = S.gold.map(g => {
    const rate = goldRate(g.karat);
    const val = g.g * rate;
    return { ...g, rate, val, gain: val - g.price, ret: ((val - g.price) / g.price) * 100 };
  });
  return { h, g: sum(h, x => x.g), inv: sum(h, x => x.price), val: sum(h, x => x.val) };
}
