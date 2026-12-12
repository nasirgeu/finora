/**
 * Fixed deposits
 *
 * FD value on any date, maturity and totals.
 */

function fdVal(f, date = TD) {
  if (date < f.start) return 0;
  const end = fdMat(f);
  const days = Math.min(ddiff(f.start, date), ddiff(f.start, end));
  return f.P * (1 + f.rate / 100 / f.comp) ** ((f.comp * days) / 365);
}

function fdMat(f) {
  return addM(mkOf(f.start), f.months) + f.start.slice(7);
}

function fdAll() {
  const h = S.fds.map(f => ({
    ...f,
    val: fdVal(f),
    mat: fdMat(f),
    matAmt: fdVal(f, fdMat(f)),
    left: ddiff(TD, fdMat(f)),
  }));
  return { h, inv: sum(h, x => x.P), val: sum(h, x => x.val) };
}
