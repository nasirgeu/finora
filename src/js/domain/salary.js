/**
 * Salary
 *
 * Net and gross pay from a payslip.
 */

function salaryNet(payslip) {
    return (
        payslip.basic +
        payslip.hra +
        payslip.special +
        payslip.other -
        payslip.pf -
        payslip.tds -
        payslip.pt -
        (payslip.od || 0)
    );
}

function salaryGross(payslip) {
    return payslip.basic + payslip.hra + payslip.special + payslip.other;
}
