// finora-ai.js — Finora AI must answer every core question from app data, with no NaN/undefined, also on
// empty data
const { chromium } = require('playwright');
let fail = 0;
const qs = [
    'How much did I spend this month?',
    'Which category has the highest spending?',
    'How much did I save this year?',
    'What is my current net worth?',
    'How much money do I have across my accounts?',
    'What are my upcoming financial commitments?',
    'How much can I safely spend this month?',
    'What is my average monthly expense?',
    'How much have I invested?',
    'How much is my outstanding loan?',
    'Am I on track to reach my goal?',
    'Which expenses increased compared with last month?',
    'What is my projected cash flow?',
];
(async () => {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/index.html#demo');
    await p.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await p.click('#obn');
        await p.waitForTimeout(60);
    }
    await p.waitForTimeout(1000);
    const run = async (tag) => {
        for (const q of qs) {
            const a = await p.evaluate((q) => {
                try {
                    return String(FIN.askFinora(q));
                } catch (e) {
                    return 'ERR ' + e.message;
                }
            }, q);
            const bad =
                /^ERR|NaN|undefined|Infinity|\[object/.test(a) ||
                /I can answer questions using/.test(a);
            if (bad) {
                fail++;
                console.log('FAIL', tag, q, '→', a.slice(0, 160));
            } else console.log('ok  ', tag, q);
        }
    };
    await run('demo');
    await p.evaluate(() => {
        const S = FIN.state();
        Object.assign(S, {
            txns: [],
            loans: [],
            goals: [],
            fds: [],
            gold: [],
            sips: [],
            stocks: [],
            recurring: [],
            reminders: [],
            insurance: [],
            cards: [],
            budgets: [],
        });
        FIN.saveState();
    });
    await run('empty');
    console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
    if (errs.length) fail++;
    console.log(fail ? fail + ' AI CHECK(S) FAILED' : 'ALL AI CHECKS PASSED');
    await b.close();
    process.exit(fail ? 1 : 0);
})();
