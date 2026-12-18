/**
 * Demo mode
 *
 * Demo data exists only when the page URL is #demo. Also removes sample holdings that
 * older versions seeded.
 */

const DEMO_URL =
    location.hash ===
    '#demo'; /* sample data and sample tools exist only when the page is opened as #demo (tests); never in the installed app */

function isDemo() {
    return DEMO_URL && !!appState && !appState.empty;
}

/* Earlier versions seeded sample holdings into any non-empty saved state (including restored backups). Remove only the untouched sample records. */
function cleanSeed(S) {
    const gone = [];
    const SK = {
        k1: ['HDFC Bank Ltd', 20, 1510, '2022-11-02'],
        k2: ['Infosys', 15, 1420, '2023-03-10'],
        k3: ['Tata Motors', 25, 610, '2024-01-15'],
        k4: ['Nippon India Nifty BeES', 120, 212, '2023-08-01'],
    };
    S.stocks = (S.stocks || []).filter((holding) => {
        const q = SK[holding.id];
        if (
            q &&
            holding.name == q[0] &&
            holding.qty == q[1] &&
            holding.avg == q[2] &&
            holding.date == q[3]
        ) {
            gone.push(holding.name);
            return false;
        }
        return true;
    });
    S.otherAssets = (S.otherAssets || []).filter((o) => {
        if (
            o.id === 'nps' &&
            o.name === 'NPS Tier I' &&
            o.val == 186400 &&
            o.cost == 150000 &&
            o.date === '2023-04-01'
        ) {
            gone.push('NPS Tier I');
            return false;
        }
        return true;
    });
    S.reminders = (S.reminders || []).filter((r) => {
        if (
            (r.id === 'x1' && r.name === 'Car PUC renewal' && r.amt == 150) ||
            (r.id === 'x2' && r.name === 'Review monthly budget' && r.amt == 0)
        ) {
            gone.push(r.name);
            return false;
        }
        return true;
    });
    if (gone.length) {
        S.seedGone = gone;
        S.audit = S.audit || [];
        S.audit.unshift({
            at: TODAY_KEY + ' ' + new Date().toTimeString().slice(0, 5),
            a: 'Removed sample items',
            d: gone.join(', '),
        });
    }
}
