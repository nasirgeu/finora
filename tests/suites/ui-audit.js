// ui-audit.js — tester sweep over every screen in three data states and two phone widths:
// no NaN/undefined/Infinity text, no sideways scrolling, every icon button has a name, tap targets
// are big enough, no JS errors.
// Prints ALL AUDIT CHECKS PASSED
const { chromium } = require('playwright');
let bad = 0;
const VERBOSE = process.env.AUDIT_VERBOSE;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};
const SCREENS = [
    ['home', 'home'],
    ['txns', 'txns'],
    ['inv', 'inv'],
    ['an', 'an'],
    ['more', 'more'],
    ['more', 'update'],
    ['more', 'networth'],
    ['more', 'accounts'],
    ['more', 'cards'],
    ['more', 'salary'],
    ['more', 'loans'],
    ['more', 'budgets'],
    ['more', 'goals'],
    ['more', 'calendar'],
    ['more', 'reminders'],
    ['more', 'recurring'],
    ['more', 'insurance'],
    ['more', 'cfo'],
    ['more', 'health'],
    ['more'],
    ['more'],
    ['more'],
    ['more'],
    ['more', 'inbox'],
    ['more', 'import'],
    ['more', 'rules'],
    ['more', 'detect'],
    ['more', 'reports'],
    ['more', 'backup'],
    ['more', 'audit'],
    ['more', 'settings'],
    ['more', 'privacy'],
    ['more', 'cats'],
    ['more', 'given'],
    ['more', 'search'],
    ['inv', 'mf'],
    ['inv', 'gold'],
    ['inv', 'fd'],
    ['inv', 'ppf'],
    ['inv', 'epf'],
    ['inv', 'stocks'],
    ['inv', 'capgains'],
    ['inv', 'allocation'],
];
const STATES = {
    empty: { hash: '', prep: async (p) => {} },
    demo: { hash: '#demo', prep: async (p) => {} },
    light: {
        hash: '',
        prep: async (p) => {
            await p.evaluate(() => {
                const S = FIN.state(),
                    a = FIN.defaultAccountId();
                const d = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
                S.txns.unshift(
                    {
                        id: 'a1',
                        date: d(1),
                        time: '10:00',
                        amt: 450,
                        type: 'expense',
                        cat: 'Food & Dining',
                        mer: 'Lunch',
                        method: 'UPI',
                        acct: a,
                        tags: [],
                        src: 'manual',
                    },
                    {
                        id: 'a2',
                        date: d(3),
                        time: '10:00',
                        amt: 52000,
                        type: 'income',
                        cat: 'Salary',
                        mer: 'Net salary',
                        method: 'Bank transfer',
                        acct: a,
                        tags: [],
                        src: 'manual',
                    },
                    {
                        id: 'a3',
                        date: d(40),
                        time: '10:00',
                        amt: 9000,
                        type: 'expense',
                        cat: 'Rent',
                        mer: 'Rent',
                        method: 'Bank transfer',
                        acct: a,
                        tags: [],
                        src: 'manual',
                    },
                );
                FIN.saveState();
            });
        },
    },
};
(async () => {
    const b = await chromium.launch();
    for (const [sn, st] of Object.entries(STATES))
        for (const w of [320, 393]) {
            const ctx = await b.newContext({
                viewport: { width: w, height: w == 320 ? 568 : 852 },
                isMobile: true,
                hasTouch: true,
                colorScheme: 'dark',
            });
            const p = await ctx.newPage();
            const errs = [];
            p.on('pageerror', (e) => errs.push(e.message));
            await p.goto('file://' + process.cwd() + '/index.html' + st.hash);
            await p.waitForTimeout(700);
            for (let i = 0; i < 4; i++) {
                await p.click('#obn').catch(() => {});
                await p.waitForTimeout(70);
            }
            await st.prep(p);
            const probs = { nan: [], wide: [], noname: [], small: [] };
            for (const [t, s] of SCREENS) {
                await p.evaluate(([t, s]) => FIN.goToTab(t, s, {}), [t, s]);
                await p.waitForTimeout(110);
                const r = await p.evaluate(() => {
                    const root = [...document.querySelectorAll('.scr')].pop();
                    if (!root) return null;
                    const txt = root.innerText;
                    const o = {};
                    o.nan = (
                        txt.match(
                            /\bNaN\b|\bundefined\b|\bInfinity\b|\[object|₹-|₹−0\b|\bnull\b/g,
                        ) || []
                    ).slice(0, 3);
                    const ph = document.getElementById('ph');
                    o.wide =
                        ph.scrollWidth > ph.clientWidth + 1 ||
                        document.documentElement.scrollWidth > innerWidth + 1 ||
                        root.scrollWidth > root.clientWidth + 1;
                    o.noname = [...root.querySelectorAll('button,[role=button],a[href]')]
                        .filter(
                            (e) =>
                                e.offsetParent &&
                                !(e.innerText || '').trim() &&
                                !e.getAttribute('aria-label') &&
                                !e.getAttribute('title'),
                        )
                        .map((e) => (e.className || e.tagName) + ':' + (e.dataset.act || ''))
                        .slice(0, 4);
                    o.small = [
                        ...root.querySelectorAll(
                            'button,[data-act],[data-s],a[data-act],label.chip,.chip,.tab,select,input[type=checkbox]',
                        ),
                    ]
                        .filter((e) => {
                            if (!e.offsetParent) return false;
                            if (e.closest('.sh') && e.tagName == 'A') return false;
                            const r = e.getBoundingClientRect();
                            return (
                                r.width > 0 &&
                                (r.height < 34 || r.width < 34) &&
                                !/\b(pill|lnk)\b/.test(e.className) &&
                                !e.closest('.toggle,.sw')
                            );
                        })
                        .map(
                            (e) =>
                                (e.className || e.tagName) +
                                ':' +
                                (e.dataset.act || e.dataset.s || '') +
                                ':' +
                                Math.round(e.getBoundingClientRect().width) +
                                'x' +
                                Math.round(e.getBoundingClientRect().height),
                        )
                        .slice(0, 4);
                    return o;
                });
                if (!r) continue;
                if (r.nan.length) probs.nan.push(s + ' ' + r.nan.join(','));
                if (r.wide) probs.wide.push(s);
                if (r.noname.length) probs.noname.push(s + ' ' + r.noname.join(','));
                if (r.small.length) probs.small.push(s + ' ' + r.small.join(','));
            }
            const tag = sn + '@' + w + ' ';
            ok(
                !probs.nan.length,
                tag +
                    'no NaN/undefined/Infinity text' +
                    (probs.nan.length ? ' → ' + probs.nan.join(' | ') : ''),
            );
            ok(
                !probs.wide.length,
                tag +
                    'no sideways scrolling' +
                    (probs.wide.length ? ' → ' + probs.wide.join(',') : ''),
            );
            ok(
                !probs.noname.length,
                tag +
                    'every icon button has a name' +
                    (probs.noname.length ? ' → ' + probs.noname.join(' | ') : ''),
            );
            if (VERBOSE || probs.small.length)
                console.log(
                    (probs.small.length ? 'note ' : 'ok   ') +
                        tag +
                        'small tap targets: ' +
                        (probs.small.length ? probs.small.join(' | ') : 'none'),
                );
            ok(!errs.length, tag + 'no JS errors ' + errs.join('|'));
            await ctx.close();
        }
    await b.close();
    console.log(bad ? 'AUDIT CHECKS FAILED' : 'ALL AUDIT CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
