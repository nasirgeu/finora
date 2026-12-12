/**
 * Salary
 *
 * Net and gross pay from a payslip.
 */

function salNet(s) {
  return s.basic + s.hra + s.special + s.other - s.pf - s.tds - s.pt - (s.od || 0);
}

function salGross(s) {
  return s.basic + s.hra + s.special + s.other;
}
