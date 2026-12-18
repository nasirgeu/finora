/**
 * SMS parser
 *
 * Turns a pasted bank SMS into a draft transaction.
 */

function parseSms(text) {
    const s = text.replace(/\s+/g, ' ');
    const am =
        s.match(/(?:Rs\.?|INR)\s?([\d,]+(?:\.\d+)?)/i) ||
        s.match(/debited by\s?([\d,]+(?:\.\d+)?)/i);
    const amt = am ? Math.round(parseFloat(am[1].replace(/,/g, ''))) : 0;
    const type = /credited|received/i.test(s) ? 'income' : 'expense';
    const ref = (s.match(/(?:Ref(?:no)?|UPI Ref:?|UPI)\s?:?\s?(\d{12})/i) || [])[1] || '';
    let mer =
        (s.match(/ To ([A-Za-z0-9 &.'-]+?) On /i) ||
            s.match(/trf to ([A-Za-z0-9 &.]+?) Ref/i) ||
            s.match(/ on ([A-Z0-9 &.]+?)\. Avl/) ||
            s.match(/Paid Rs\.?[\d,.]+ to (.+?) from/i) ||
            s.match(/from VPA (\S+)/i) ||
            [])[1] || 'Unknown';
    mer = mer
        .trim()
        .replace(/\b\w+/g, (w) =>
            w.length > 3 && w == w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w,
        );
    const l4 = (s.match(/(?:A\/c|A\/C|Card)\s?\*?X*(\d{4})/i) || [])[1];
    let acct =
        appState.accounts.find((account) => account.last == l4)?.id ||
        appState.cards.find((card) => card.last == l4)?.id ||
        'hdfc';
    const method =
        /card/i.test(s) && appState.cards.some((card) => card.id == acct)
            ? 'Credit card'
            : /paytm/i.test(s)
              ? 'Paytm'
              : /UPI|VPA/i.test(s)
                ? 'UPI'
                : 'Other';
    let date = TODAY_KEY;
    const d1 = s.match(/(\d{2})[\/-](\d{2})[\/-](\d{2})\b/);
    const d2 = s.match(/(\d{2})([A-Za-z]{3})(\d{2})\b/);
    const d3 = s.match(/(\d{2})-([A-Za-z]{3})-(\d{2})/);
    if (d3)
        date =
            '20' +
            d3[3] +
            '-' +
            padTwoDigits(
                MONTH_SHORT_NAMES.indexOf(d3[2][0].toUpperCase() + d3[2].slice(1).toLowerCase()) +
                    1,
            ) +
            '-' +
            d3[1];
    else if (d1) date = '20' + d1[3] + '-' + d1[2] + '-' + d1[1];
    else if (d2)
        date =
            '20' +
            d2[3] +
            '-' +
            padTwoDigits(
                MONTH_SHORT_NAMES.indexOf(d2[2][0].toUpperCase() + d2[2].slice(1).toLowerCase()) +
                    1,
            ) +
            '-' +
            d2[1];
    const sg = suggestCategory(mer, type);
    return { amt, type, ref, mer, acct, method, date, cat: sg.cat, by: sg.by, ok: amt > 0 };
}
