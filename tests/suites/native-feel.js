// native-feel.js — native-feel features: launch images + boot screen, edge-swipe back, pull to refresh,
// #add quick entry. Prints ALL NATIVE CHECKS PASSED
const { chromium } = require('playwright');
const fs = require('fs');
let bad = 0;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};
(async () => {
    const h = fs.readFileSync('index.html', 'utf8');
    const links = [...h.matchAll(/rel="apple-touch-startup-image"\s+href="([^"]+)"/g)].map(
        (x) => x[1],
    );
    ok(links.length >= 10, 'launch images linked (' + links.length + ')');
    ok(
        links.every((f) => fs.existsSync(f)),
        'every launch image file exists',
    );
    const man = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
    ok(
        man.display == 'standalone' && man.shortcuts && man.shortcuts[0].url.includes('#add'),
        'manifest is standalone with an Add shortcut',
    );
    const b = await chromium.launch();
    const ctx = await b.newContext({
        viewport: { width: 393, height: 852 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
    });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('file://' + process.cwd() + '/index.html#demo');
    await p.waitForTimeout(900);
    ok(
        await p.evaluate(() => !document.getElementById('boot')),
        'boot screen is gone once the app has drawn',
    );
    for (let i = 0; i < 3; i++) {
        await p.click('#obn').catch(() => {});
        await p.waitForTimeout(80);
    }
    const touch = async (type, x, y) =>
        p.evaluate(
            ([type, x, y]) => {
                const t = new Touch({
                    identifier: 1,
                    target: document.elementFromPoint(x, y) || document.body,
                    clientX: x,
                    clientY: y,
                });
                const el = document.elementFromPoint(Math.max(1, x), y) || document.body;
                el.dispatchEvent(
                    new TouchEvent(type, {
                        bubbles: true,
                        cancelable: true,
                        touches: type == 'touchend' ? [] : [t],
                        changedTouches: [t],
                    }),
                );
            },
            [type, x, y],
        );
    // edge swipe back
    await p.evaluate(() => FIN.navigate('networth', {}));
    await p.waitForTimeout(500);
    const d0 = await p.evaluate(() => document.querySelectorAll('.scr .bk').length);
    ok(d0 == 1, 'pushed screen shows a back button');
    await touch('touchstart', 6, 300);
    for (const x of [30, 80, 140, 220, 300]) await touch('touchmove', x, 305);
    const mid = await p.evaluate(() => {
        const e = document.getElementById('stage').lastElementChild;
        return e.style.transform;
    });
    ok(/translateX\(/.test(mid), 'screen follows the finger (' + mid + ')');
    await touch('touchend', 300, 305);
    await p.waitForTimeout(600);
    ok(
        (await p.evaluate(() => document.querySelectorAll('.scr .bk').length)) == 0,
        'long swipe from the edge goes back',
    );
    await p.evaluate(() => FIN.navigate('networth', {}));
    await p.waitForTimeout(500);
    await touch('touchstart', 6, 300);
    await touch('touchmove', 40, 302);
    await touch('touchmove', 60, 302);
    await p.waitForTimeout(450);
    await touch('touchend', 60, 302);
    await p.waitForTimeout(600);
    ok(
        (await p.evaluate(() => document.querySelectorAll('.scr .bk').length)) == 1,
        'short drag snaps back and stays',
    );
    await p.evaluate(() => FIN.goToTab('home'));
    await p.waitForTimeout(400);
    // swipe from the middle must not go back
    await p.evaluate(() => FIN.navigate('networth', {}));
    await p.waitForTimeout(500);
    await touch('touchstart', 200, 400);
    await touch('touchmove', 320, 402);
    await touch('touchend', 320, 402);
    await p.waitForTimeout(400);
    ok(
        (await p.evaluate(() => document.querySelectorAll('.scr .bk').length)) == 1,
        'swipe from the middle does not go back',
    );
    await p.evaluate(() => FIN.goToTab('home'));
    await p.waitForTimeout(400);
    // pull to refresh
    await p.evaluate(() => {
        window.__rr = 0;
        const A = FIN.actions;
    });
    const before = await p.evaluate(
        () => (document.querySelector('.scr').dataset.id = String(Math.random())),
    );
    await touch('touchstart', 200, 200);
    for (const y of [215, 240, 270, 300, 330]) await touch('touchmove', 200, y);
    ok(
        await p.evaluate(() => !!document.getElementById('ptr')),
        'pull shows the refresh indicator',
    );
    await touch('touchend', 200, 330);
    await p.waitForTimeout(900);
    ok(await p.evaluate(() => !document.getElementById('ptr')), 'indicator removed after refresh');
    ok(
        await p.evaluate((id) => !document.querySelector('.scr[data-id="' + id + '"]'), before),
        'screen was re-rendered',
    );
    // #add
    const c2 = await b.newContext({ viewport: { width: 393, height: 852 } });
    const q = await c2.newPage();
    await q.goto('file://' + process.cwd() + '/index.html#demo');
    await q.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await q.click('#obn').catch(() => {});
        await q.waitForTimeout(80);
    }
    await q.evaluate(() => {
        FIN.state().set.onboarded = true;
        FIN.saveState();
    });
    await q.goto('about:blank');
    await q.goto('file://' + process.cwd() + '/index.html#add');
    await q.waitForTimeout(1500);
    ok(
        await q.evaluate(() => !!document.querySelector('.sheet')),
        '#add opens the Add transaction sheet',
    );
    ok(!errs.length, 'no JS errors ' + errs.join('|'));
    await b.close();
    console.log(bad ? 'NATIVE CHECKS FAILED' : 'ALL NATIVE CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
