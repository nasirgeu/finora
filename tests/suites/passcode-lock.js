// passcode-lock.js — "Midnight" passcode screen: layout, wrong/right code, fade-out, matching strip colour.
// Prints ALL LOCK CHECKS PASSED
const { chromium } = require('playwright');
let bad = 0;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};
const SHOTS = process.env.LOCK_SHOTS || '';
(async () => {
    const b = await chromium.launch();
    for (const [w, h, sat] of [
        [393, 852, 59],
        [393, 793, 59],
        [375, 667, 20],
    ]) {
        const ctx = await b.newContext({
            viewport: { width: w, height: h },
            deviceScaleFactor: 2,
            isMobile: true,
            hasTouch: true,
            colorScheme: 'light',
        });
        const p = await ctx.newPage();
        const errs = [];
        p.on('pageerror', (e) => errs.push(e.message));
        await p.goto('file://' + process.cwd() + '/index.html#demo');
        await p.waitForTimeout(700);
        for (let i = 0; i < 3; i++) {
            await p.click('#obn').catch(() => {});
            await p.waitForTimeout(80);
        }
        await p.evaluate(() => {
            const s = FIN.state();
            s.set.pin = '482916';
            s.set.pinLen = 6;
            s.set.pinSet = true;
            s.set.lock = true;
            FIN.saveState();
        });
        await p.waitForTimeout(500);
        await p.reload();
        await p.waitForTimeout(900);
        await p.evaluate((s) => document.documentElement.style.setProperty('--sat', s + 'px'), sat);
        await p.waitForTimeout(100);
        const t = w + 'x' + h + ' (inset ' + sat + ') ';
        ok(await p.evaluate(() => !!document.querySelector('#lock')), t + 'app opens locked');
        const txt = await p.evaluate(() => document.querySelector('#lock').innerText);
        ok(
            /Welcome back/.test(txt) &&
                /Enter your passcode/.test(txt) &&
                /Forgot passcode\?/.test(txt),
            t + 'title, subtitle and Forgot link',
        );
        ok(
            (await p.evaluate(() => document.querySelectorAll('#pkd i').length)) == 6,
            t + 'six dots',
        );
        ok(
            await p.evaluate(
                () =>
                    [...document.querySelectorAll('.keys button small')]
                        .map((x) => x.textContent)
                        .join('') == 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
            ),
            t + 'keys show the ABC letters',
        );
        const fit = await p.evaluate(() => {
            const l = document.querySelector('#lock').getBoundingClientRect(),
                f = document.querySelector('#lock .fg').getBoundingClientRect(),
                k = document.querySelector('#lock .keys').getBoundingClientRect(),
                n = document.querySelector('#lock .pkl').getBoundingClientRect();
            return {
                fb: Math.round(f.bottom),
                lb: Math.round(l.bottom),
                kb: Math.round(k.bottom),
                ft: Math.round(f.top),
                nt: Math.round(n.top),
            };
        });
        ok(
            fit.fb <= fit.lb && fit.ft >= fit.kb - 2,
            t + 'everything fits on screen: ' + JSON.stringify(fit),
        );
        ok(
            await p.evaluate(() =>
                /10, 15, 31|rgb\(10, 15, 31\)/.test(
                    getComputedStyle(document.documentElement).backgroundColor,
                ),
            ),
            t + 'strip under the app is the same navy while locked',
        );
        if (SHOTS) await p.screenshot({ path: SHOTS + '/lock_' + w + '.png' });
        // wrong code
        for (const d of '111111') await p.click('#lock [data-k="' + d + '"]');
        await p.waitForTimeout(250);
        ok(
            await p.evaluate(
                () =>
                    /Wrong passcode\. 4 tries left/.test(
                        document.querySelector('#pke').textContent,
                    ) && document.querySelector('#pkd').classList.contains('bad'),
            ),
            t + 'wrong code: red dots and "4 tries left" under them',
        );
        ok(
            await p.evaluate(() => !!document.querySelector('#lock')),
            t + 'still locked after a wrong code',
        );
        if (SHOTS) await p.screenshot({ path: SHOTS + '/lock_err_' + w + '.png' });
        await p.waitForTimeout(800);
        // delete key
        await p.click('#lock [data-k="4"]');
        await p.click('#lock [data-k="del"]');
        ok(
            (await p.evaluate(() => document.querySelectorAll('#pkd i.on').length)) == 0,
            t + 'delete key removes a digit',
        );
        // right code
        for (const d of '482916') await p.click('#lock [data-k="' + d + '"]');
        await p.waitForTimeout(150);
        ok(
            await p.evaluate(
                () => !document.querySelector('#lock') && !!document.querySelector('#lock-out'),
            ),
            t + 'right code starts the fade-out',
        );
        await p.waitForTimeout(450);
        ok(
            await p.evaluate(
                () =>
                    !document.querySelector('#lock') &&
                    !document.querySelector('#lock-out') &&
                    !!document.querySelector('.tabbar'),
            ),
            t + 'then the app is shown',
        );
        ok(
            await p.evaluate(
                () =>
                    !/10, 15, 31/.test(getComputedStyle(document.documentElement).backgroundColor),
            ),
            t + 'page colour returns to normal after unlock',
        );
        ok(!errs.length, t + 'no JS errors ' + errs.join('|'));
        await ctx.close();
    }
    // create-passcode flow still works
    {
        const ctx = await b.newContext({
            viewport: { width: 393, height: 852 },
            isMobile: true,
            hasTouch: true,
        });
        const p = await ctx.newPage();
        await p.goto('file://' + process.cwd() + '/index.html#demo');
        await p.waitForTimeout(700);
        for (let i = 0; i < 3; i++) {
            await p.click('#obn').catch(() => {});
            await p.waitForTimeout(80);
        }
        await p.evaluate(() => FIN.goToTab('more', 'settings', {}));
        await p.waitForTimeout(300);
        const clk = async (s) => {
            for (const d of s) await p.click('#lockv [data-k="' + d + '"]');
        };
        await p.evaluate(() => FIN.actions.chPin());
        await p.waitForTimeout(400);
        if (await p.evaluate(() => !!document.querySelector('#lockv'))) {
            await clk('111111');
            await p.waitForTimeout(150);
            ok(
                await p.evaluate(() => /too easy/.test(document.querySelector('#pke').textContent)),
                'create flow: easy passcode is refused under the dots',
            );
            await clk('482916');
            await p.waitForTimeout(150);
            ok(
                await p.evaluate(() => /Confirm/.test(document.querySelector('#pkt').textContent)),
                'create flow: asks to confirm',
            );
            await clk('482917');
            await p.waitForTimeout(200);
            ok(
                await p.evaluate(
                    () =>
                        /didn.t match/.test(document.querySelector('#pke').textContent) &&
                        /Create a Passcode/.test(document.querySelector('#pkt').textContent),
                ),
                'create flow: mismatch restarts with the message',
            );
            await clk('482916');
            await p.waitForTimeout(150);
            await clk('482916');
            await p.waitForTimeout(500);
            ok(
                await p.evaluate(
                    () => !document.querySelector('#lockv') && FIN.state().set.pinSet === true,
                ),
                'create flow: matching passcodes save it',
            );
        } else ok(false, 'could not open the passcode screen from Settings');
        await ctx.close();
    }
    // Face ID: no automatic system sheet; the key asks for the built-in (internal) passkey only
    {
        const http = require('http'),
            fs = require('fs');
        const srv = http.createServer((q, r) => {
            const f = q.url.split('?')[0].split('#')[0];
            if (f == '/' || f == '/index.html') {
                r.setHeader('content-type', 'text/html');
                r.end(fs.readFileSync('index.html'));
            } else {
                r.statusCode = 404;
                r.end();
            }
        });
        await new Promise((r) => srv.listen(0, '127.0.0.1', r));
        const base = 'http://localhost:' + srv.address().port + '/index.html';
        const ctx = await b.newContext({
            viewport: { width: 393, height: 852 },
            isMobile: true,
            hasTouch: true,
            serviceWorkers: 'block',
        });
        const p = await ctx.newPage();
        const errs = [];
        p.on('pageerror', (e) => errs.push(e.message));
        await p.addInitScript(() => {
            window.__calls = 0;
            if (navigator.credentials)
                navigator.credentials.get = async (o) => {
                    window.__calls++;
                    window.__got = JSON.parse(
                        JSON.stringify(o.publicKey, (k, v) =>
                            v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? '<bytes>' : v,
                        ),
                    );
                    return {};
                };
        });
        await p.goto(base + '#demo');
        await p.waitForTimeout(700);
        for (let i = 0; i < 3; i++) {
            await p.click('#obn').catch(() => {});
            await p.waitForTimeout(80);
        }
        await p.evaluate(() => {
            const s = FIN.state();
            s.set.pin = '482916';
            s.set.pinLen = 6;
            s.set.pinSet = true;
            s.set.lock = true;
            s.set.bio = 'AAAAAAAAAAAAAAAA';
            FIN.saveState();
        });
        await p.waitForTimeout(500);
        await p.reload();
        await p.waitForTimeout(1200);
        ok(
            await p.evaluate(() => !!document.querySelector('#lock [data-k=bio]')),
            'Face ID: the Face ID key is on the lock screen',
        );
        ok(
            await p.evaluate(() =>
                /Tap Face ID or enter your passcode/.test(
                    document.querySelector('#lock').innerText,
                ),
            ),
            'Face ID: the subtitle explains what to do',
        );
        if (SHOTS) await p.screenshot({ path: SHOTS + '/lock_bio.png' });
        ok(
            (await p.evaluate(() => window.__calls)) == 0,
            'Face ID: the Apple sheet is NOT opened by itself at launch',
        );
        await p.click('#lock [data-k=bio]');
        await p.waitForTimeout(500);
        const got = await p.evaluate(() => window.__got);
        ok(
            (await p.evaluate(() => window.__calls)) == 1 &&
                got &&
                got.userVerification == 'required',
            'Face ID: tapping the key asks for Face ID (user verification required)',
        );
        ok(
            !!got &&
                got.allowCredentials &&
                got.allowCredentials[0].transports &&
                got.allowCredentials[0].transports.join() == 'internal',
            'Face ID: asks only for the built-in passkey (no "More Options" devices)',
        );
        await p.waitForTimeout(400);
        ok(
            await p.evaluate(() => !document.querySelector('#lock')),
            'Face ID: a successful scan unlocks',
        );
        ok(!errs.length, 'Face ID: no JS errors ' + errs.join('|'));
        await ctx.close();
        srv.close();
    }
    await b.close();
    console.log(bad ? 'LOCK CHECKS FAILED' : 'ALL LOCK CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
