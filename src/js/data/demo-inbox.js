/**
 * Demo data: SMS inbox and audit log
 *
 * Sample bank SMS messages for the inbox and a short audit trail. Only used by the #demo data.
 */

// Sample bank SMS messages (simulated; shown only in demo mode).
function addDemoSmsInbox(S, T) {
    // SMS inbox (simulated)
    const hd = T.find(
        (t) => t.acct === 'hdfc' && t.method === 'UPI' && t.ref && t.type === 'expense',
    );
    const y1 = addDays(TODAY_KEY, -1);
    const y2 = addDays(TODAY_KEY, -2);
    const f = (s) => {
        const d = parseDateKey(s);
        return (
            padTwoDigits(d.getDate()) +
            '/' +
            padTwoDigits(d.getMonth() + 1) +
            '/' +
            String(d.getFullYear()).slice(2)
        );
    };
    const f2 = (s) => {
        const d = parseDateKey(s);
        return (
            padTwoDigits(d.getDate()) +
            MONTH_SHORT_NAMES[d.getMonth()] +
            String(d.getFullYear()).slice(2)
        );
    };
    const f3 = (s) => {
        const d = parseDateKey(s);
        return (
            padTwoDigits(d.getDate()) +
            '-' +
            MONTH_SHORT_NAMES[d.getMonth()] +
            '-' +
            String(d.getFullYear()).slice(2)
        );
    };
    S.inbox = [
        {
            id: 'm1',
            from: 'HDFCBK',
            at: TODAY_KEY + ' 13:42',
            text: `Sent Rs.486.00 From HDFC Bank A/C *4821 To SWIGGY On ${f(TODAY_KEY)} Ref 634512987654 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808`,
            st: 'new',
        },
        {
            id: 'm2',
            from: 'SBIUPI',
            at: y1 + ' 19:05',
            text: `Dear UPI user A/C X1093 debited by 1240.0 on date ${f2(y1)} trf to BIGBASKET Refno 634498712345. If not u? call 1800111109. -SBI`,
            st: 'new',
        },
        {
            id: 'm3',
            from: 'ICICIB',
            at: y1 + ' 21:17',
            text: `INR 2,499.00 spent using ICICI Bank Card XX0934 on ${f3(y1)} on AMAZON PAY IN. Avl Limit: INR 1,12,340.00. If not you, call 1800 2662/SMS BLOCK 0934 to 9215676766`,
            st: 'new',
        },
        {
            id: 'm4',
            from: 'HDFCBK',
            at: y2 + ' 18:30',
            text: `Rs.1500.00 credited to HDFC Bank A/c XX4821 on ${f(y2).replace(/\//g, '-')} from VPA rahul.k@okaxis (UPI 634411223344)`,
            st: 'new',
        },
        {
            id: 'm5',
            from: 'PAYTM',
            at: y2 + ' 08:10',
            text: `Paid Rs.120 to Third Wave Coffee from Paytm UPI. UPI Ref: 634377889911`,
            st: 'new',
        },
    ];
    if (hd)
        S.inbox.push({
            id: 'm6',
            from: 'HDFCBK',
            at: hd.date + ' ' + hd.time,
            text: `Sent Rs.${hd.amt}.00 From HDFC Bank A/C *4821 To ${hd.mer.toUpperCase()} On ${f(hd.date)} Ref ${hd.ref} Not You? Call 18002586161`,
            st: 'new',
        });
}

function demoAuditLog(START, T) {
    return [
        {
            at: TODAY_KEY + ' 09:00',
            a: 'Demo data created',
            d:
                T.length +
                ' transactions across ' +
                (monthsBetween(START, CURRENT_MONTH_KEY) + 1) +
                ' months',
        },
    ];
}
