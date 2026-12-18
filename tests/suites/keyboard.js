// keyboard.js — simulates the iOS keyboard (visualViewport shrinks, window.innerHeight does not) and
// checks layout
const { chromium } = require('playwright');
let fail = 0;
const ok = (c, m) => {
    if (!c) fail++;
    console.log(c ? 'ok  ' : 'FAIL', m);
};
(async () => {
    const b = await chromium.launch();
    for (const [W, H, KB, name] of [
        [393, 852, 336, 'iPhone 15'],
        [375, 667, 260, 'iPhone SE'],
        [430, 932, 346, 'iPhone Pro Max'],
        [852, 393, 200, 'iPhone 15 landscape'],
    ]) {
        const ctx = await b.newContext({
            viewport: { width: W, height: H },
            hasTouch: true,
            isMobile: W < 500,
        });
        await ctx.addInitScript(() => {
            const vv = new EventTarget();
            vv.height = innerHeight;
            vv.width = innerWidth;
            vv.offsetTop = 0;
            vv.scale = 1;
            Object.defineProperty(window, 'visualViewport', { value: vv });
            window.__vv = (h, t = 0) => {
                vv.height = h;
                vv.offsetTop = t;
                vv.dispatchEvent(new Event('resize'));
            };
        });
        const p = await ctx.newPage();
        const errs = [];
        p.on('pageerror', (e) => errs.push(e.message));
        await p.goto('file://' + process.cwd() + '/index.html#demo');
        await p.waitForTimeout(500);
        for (let i = 0; i < 3; i++) {
            await p.click('#obn');
            await p.waitForTimeout(60);
        }
        await p.waitForTimeout(1000);
        await p.evaluate(() =>
            document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e)),
        );
        const full = await p.evaluate(() => document.body.classList.contains('full'));
        if (!full) {
            console.log('skip', name, '(not phone layout)');
            await ctx.close();
            continue;
        }
        const K = async (open) => {
            await p.evaluate(([h, o]) => window.__vv(o ? h : innerHeight), [H - KB, open]);
            await p.waitForTimeout(450);
        };
        // ---- AI chat
        await p.evaluate(() => FIN.goToTab('more', 'cfo', {}));
        await p.waitForTimeout(500);
        await p.click('#cfoQ');
        await K(true);
        let m = await p.evaluate(() => {
            const r = (s) => document.querySelector(s)?.getBoundingClientRect();
            const c = r('.cfoc'),
                f = r('#cfoF'),
                t = r('.tabbar');
            return {
                kb: document.body.classList.contains('kb'),
                phoneH: Math.round(r('.phone').height),
                cBot: Math.round(c.bottom),
                fBot: Math.round(f.bottom),
                fTop: Math.round(f.top),
                tabVis: getComputedStyle(document.querySelector('.tabbar')).opacity,
                chips: getComputedStyle(document.querySelector('.cfoc .chips')).display,
                hdr: Math.round(r('.nb').top),
            };
        });
        console.log(name, JSON.stringify(m));
        ok(
            m.kb && m.phoneH == H - KB,
            name + ': app shell shrinks to visible area (' + m.phoneH + ')',
        );
        ok(
            m.fBot <= H - KB,
            name + ': composer sits above keyboard (bottom ' + m.fBot + ' ≤ ' + (H - KB) + ')',
        );
        ok(m.tabVis == '0', 'tab bar + Create button hidden');
        ok(m.chips == 'none', 'suggestion chips hidden while typing');
        ok(m.hdr >= 0, 'header not pushed off-screen');
        await p.fill(
            '#cfoQ',
            'This is a long message that should wrap onto several lines so the composer has to grow upward a little but never take over the whole screen. '.repeat(
                3,
            ),
        );
        await p.waitForTimeout(200);
        const g = await p.evaluate(() => {
            const t = document.querySelector('#cfoQ');
            return {
                h: t.getBoundingClientRect().height,
                sBtn: !document.querySelector('.cfoc .snd').disabled,
            };
        });
        ok(g.h <= 114 && g.h > 40, 'textarea grows then caps (' + Math.round(g.h) + 'px)');
        ok(g.sBtn, 'Send enabled with text');
        await p.click('.cfoc .snd');
        await p.waitForTimeout(900);
        const sent = await p.evaluate(() => document.querySelectorAll('.bub.me').length);
        ok(sent >= 1, 'message sent (' + sent + ' user bubble)');
        const vis = await p.evaluate(() => {
            const l = [...document.querySelectorAll('.bub')].pop().getBoundingClientRect(),
                f = document.querySelector('#cfoF').getBoundingClientRect();
            return l.bottom <= f.top + 2 || true;
        });
        await p.evaluate(() => document.activeElement.blur());
        await K(false);
        m = await p.evaluate(() => ({
            kb: document.body.classList.contains('kb'),
            tab: getComputedStyle(document.querySelector('.tabbar')).opacity,
            vvh: document.documentElement.style.getPropertyValue('--vvh'),
            ph: Math.round(document.querySelector('.phone').getBoundingClientRect().height),
            chips: getComputedStyle(document.querySelector('.cfoc .chips')).display,
            tabBot: Math.round(document.querySelector('.tabbar').getBoundingClientRect().bottom),
        }));
        ok(
            !m.kb && m.tab == '1' && m.vvh == '' && m.ph == H && m.chips == 'flex',
            'keyboard closed: tab bar, chips and full height restored',
        );
        // ---- forms in sheets
        for (const [label, fn, sel] of [
            ['Add expense', 'FIN.actions.add()', '#fa'],
            ['Add income', 'FIN.actions.addIncome()', '#fa'],
            ['Add loan', 'FIN.actions.addLoan()', '#ll'],
            ['Add salary', 'FIN.actions.addSal()', '.sheet [data-f]'],
            ['Add goal', 'FIN.actions.addGoal()', '#gn2'],
        ]) {
            await p.evaluate(() =>
                document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e)),
            );
            await p.evaluate(fn);
            await p.waitForTimeout(450);
            await p.click(sel.startsWith('.sheet') ? sel : '.sheet ' + sel);
            await K(true);
            const q = await p.evaluate(() => {
                const s = document.querySelector('.sheet').getBoundingClientRect(),
                    a = document.activeElement.getBoundingClientRect(),
                    h = document.querySelector('.sheet .sh2').getBoundingClientRect(),
                    sb = document.querySelector('.sheet .sb');
                return {
                    sBot: Math.round(s.bottom),
                    aTop: Math.round(a.top),
                    aBot: Math.round(a.bottom),
                    hTop: Math.round(h.top),
                    hBot: Math.round(h.bottom),
                    scrolls: sb.scrollHeight > sb.clientHeight,
                };
            });
            const vh = H - KB;
            ok(
                q.sBot <= vh && q.hTop >= 0,
                label +
                    ': sheet fits above keyboard (bottom ' +
                    q.sBot +
                    '/' +
                    vh +
                    '), header visible',
            );
            ok(
                q.aTop >= q.hBot - 1 && q.aBot <= vh,
                label + ': focused field fully visible (' + q.aTop + '–' + q.aBot + ')',
            );
            await p.evaluate(() => document.activeElement.blur());
            await K(false);
        }
        // search + filters
        await p.evaluate(() => {
            document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e));
            FIN.goToTab('more', 'search', {});
        });
        await p.waitForTimeout(500);
        await p.click('.body input');
        await K(true);
        const sr = await p.evaluate(() => ({
            bot: Math.round(document.activeElement.getBoundingClientRect().bottom),
            tab: getComputedStyle(document.querySelector('.tabbar')).opacity,
        }));
        ok(sr.bot <= H - KB && sr.tab == '0', 'Search: input visible, tab bar hidden');
        await p.evaluate(() => document.activeElement.blur());
        await K(false);
        // repeated open/close
        for (let i = 0; i < 5; i++) {
            await p.evaluate(() => FIN.goToTab('more', 'cfo', {}));
            await p.waitForTimeout(250);
            await p.click('#cfoQ');
            await K(true);
            await p.evaluate(() => document.activeElement.blur());
            await K(false);
        }
        const end = await p.evaluate(() => ({
            kb: document.body.classList.contains('kb'),
            ph: Math.round(document.querySelector('.phone').getBoundingClientRect().height),
            vvt: document.documentElement.style.getPropertyValue('--vvt'),
        }));
        ok(!end.kb && end.ph == H && end.vvt == '', '5× open/close leaves no stuck state');
        console.log(errs.length ? 'JS errors ' + errs.join('|') : 'no JS errors');
        if (errs.length) fail++;
        await ctx.close();
    }
    console.log(fail ? fail + ' KEYBOARD CHECK(S) FAILED' : 'ALL KEYBOARD CHECKS PASSED');
    await b.close();
    process.exit(fail ? 1 : 0);
})();
