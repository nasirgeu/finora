// tap-targets.js — things the owner taps must react to a normal finger tap, on a phone-sized touch screen:
//  - Customize Home: tapping anywhere on a section's row shows or hides it (not just the small switch),
//    the arrows still move sections, and a fast run of taps never loses one
//  - the "Finora has an update" toast: tapping anywhere on it applies the update; an Undo toast only
//    reacts to its own button, so a stray tap cannot undo something
//  - small text links ("Privacy", "Add") have a tap area of at least ~44 pt
//  - Transactions > select: the "N selected" bar stays just above the tab bar, clear of the Create button,
//    wherever the list is scrolled (it used to float mid-screen)
// Prints ALL TAP CHECKS PASSED
const { chromium, devices } = require('playwright');
let bad = 0;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};

async function openDemo(browser) {
    const context = await browser.newContext({
        ...devices['iPhone 15'],
        viewport: { width: 393, height: 852 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() == 'error' && errors.push(m.text()));
    await page.goto('file://' + process.cwd() + '/index.html#demo');
    await page.waitForTimeout(500);
    for (let i = 0; i < 3; i++) {
        await page.click('#obn').catch(() => {});
        await page.waitForTimeout(80);
    }
    return { page, errors };
}

const hiddenSections = (page) => page.evaluate(() => FIN.state().set.dash.off.slice());
const sectionOrder = (page) => page.evaluate(() => FIN.state().set.dash.order.slice());

/** Centre of the first element matching the selector inside the customize sheet, after scrolling to it. */
async function centreOf(page, selector) {
    return page.evaluate((sel) => {
        const element = document.querySelector(sel);
        element.scrollIntoView({ block: 'center' });
        const r = element.getBoundingClientRect();
        return {
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            left: r.left,
            top: r.top,
            width: r.width,
            height: r.height,
        };
    }, selector);
}

async function customizeChecks(page) {
    await page.evaluate(() => FIN.actions.customize({}));
    await page.waitForTimeout(450);
    const key = 'top';
    const row = `.cz [data-key="${key}"]`;
    const wasHidden = (await hiddenSections(page)).includes(key);

    // tap on the section name
    const name = await centreOf(page, `${row} .t1`);
    await page.touchscreen.tap(name.x, name.y);
    await page.waitForTimeout(200);
    ok(
        (await hiddenSections(page)).includes(key) != wasHidden,
        'tapping the section name toggles it',
    );
    ok(
        (await page.evaluate(
            (k) => document.querySelector(`.cz [data-key="${k}"] [data-sw]`).checked,
            key,
        )) == wasHidden,
        'the switch follows the row tap',
    );

    // tap on empty space between the name and the arrows
    const rowBox = await centreOf(page, row);
    await page.touchscreen.tap(rowBox.left + 150, rowBox.y);
    await page.waitForTimeout(200);
    ok(
        (await hiddenSections(page)).includes(key) == wasHidden,
        'tapping the empty part of the row toggles it back',
    );

    // tap on the switch itself
    const sw = await centreOf(page, `${row} .tg`);
    await page.touchscreen.tap(sw.x, sw.y);
    await page.waitForTimeout(200);
    ok(
        (await hiddenSections(page)).includes(key) != wasHidden,
        'tapping the switch toggles it once (not twice)',
    );
    await page.touchscreen.tap(sw.x, sw.y);
    await page.waitForTimeout(200);

    // the invisible checkbox reaches past the drawn switch
    const reach = await page.evaluate((k) => {
        const box = document.querySelector(`.cz [data-key="${k}"] .tg`).getBoundingClientRect();
        const input = document
            .querySelector(`.cz [data-key="${k}"] [data-sw]`)
            .getBoundingClientRect();
        return {
            left: box.left - input.left,
            right: input.right - box.right,
            top: box.top - input.top,
            bottom: input.bottom - box.bottom,
        };
    }, key);
    ok(
        reach.left >= 6 && reach.right >= 6 && reach.top >= 4 && reach.bottom >= 4,
        'the switch hit area is larger than the drawn switch ' + JSON.stringify(reach),
    );

    // a fast run of taps on the row: every tap counts, and Home behind is redrawn once, not per tap
    await page.waitForTimeout(500);
    await page.evaluate(() => {
        window.__homeRedraws = 0;
        new MutationObserver((list) =>
            list.forEach((m) =>
                m.addedNodes.forEach(
                    (n) => n.classList && n.classList.contains('scr') && window.__homeRedraws++,
                ),
            ),
        ).observe(document.getElementById('stage'), { childList: true });
    });
    for (let i = 0; i < 7; i++) {
        const p = await centreOf(page, `${row} .t1`);
        await page.touchscreen.tap(p.x, p.y);
        await page.waitForTimeout(40);
    }
    await page.waitForTimeout(800);
    ok(
        (await hiddenSections(page)).includes(key) != wasHidden,
        '7 fast taps leave the section flipped (none lost)',
    );
    ok(
        (await page.evaluate(() => window.__homeRedraws)) == 1,
        'Home behind the sheet is redrawn once for the whole run of taps',
    );
    const p2 = await centreOf(page, `${row} .t1`);
    await page.touchscreen.tap(p2.x, p2.y);
    await page.waitForTimeout(200);
    ok((await hiddenSections(page)).includes(key) == wasHidden, 'and one more tap flips it back');

    // the arrows still move sections and do not toggle
    const before = await sectionOrder(page);
    const hiddenBefore = await hiddenSections(page);
    const down = await centreOf(page, `${row} [data-d="1"]`);
    await page.touchscreen.tap(down.x, down.y);
    await page.waitForTimeout(450);
    const after = await sectionOrder(page);
    ok(after.indexOf(key) == before.indexOf(key) + 1, 'the down arrow moves the section one place');
    ok(
        JSON.stringify(await hiddenSections(page)) == JSON.stringify(hiddenBefore),
        'an arrow tap does not show or hide it',
    );

    // the disabled "up" arrow of the first row does nothing
    const first = after[0];
    const up = await centreOf(page, `.cz [data-key="${first}"] [data-d="-1"]`);
    await page.touchscreen.tap(up.x, up.y);
    await page.waitForTimeout(250);
    ok(
        JSON.stringify(await hiddenSections(page)) == JSON.stringify(hiddenBefore),
        'the disabled arrow does not toggle the row',
    );
    ok(
        JSON.stringify(await sectionOrder(page)) == JSON.stringify(after),
        'and does not move anything',
    );

    // buttons are big enough
    const arrow = await centreOf(page, `${row} [data-d="1"]`);
    ok(arrow.width >= 34 && arrow.height >= 34, 'arrow buttons are at least 34 px');
    const rowHeight = (await centreOf(page, row)).height;
    ok(rowHeight >= 50, 'rows are at least 50 px tall');

    // the Home screen behind follows: hidden sections are not drawn
    await page.evaluate(
        () => FIN.actions.customize && document.querySelector('.ov [data-x=cancel]').click(),
    );
    await page.waitForTimeout(400);
}

async function toastChecks(page) {
    await page.evaluate(() => {
        window.__updated = 0;
        FIN.toast('Finora has an update', () => window.__updated++, 'refresh-cw', 'Update now');
    });
    await page.waitForTimeout(400);
    const message = await centreOf(page, '.toast span');
    await page.touchscreen.tap(message.x, message.y);
    await page.waitForTimeout(250);
    ok(
        (await page.evaluate(() => window.__updated)) == 1,
        'tapping the text of the update toast applies the update',
    );
    ok(await page.evaluate(() => !document.querySelector('.toast')), 'and the toast goes away');

    await page.evaluate(() =>
        FIN.toast('Finora has an update', () => window.__updated++, 'refresh-cw', 'Update now'),
    );
    await page.waitForTimeout(400);
    const button = await centreOf(page, '.toast button');
    ok(button.height >= 34, 'the update button is at least 34 px tall');
    await page.touchscreen.tap(button.x, button.y);
    await page.waitForTimeout(250);
    ok(
        (await page.evaluate(() => window.__updated)) == 2,
        'tapping the update button once runs the update once',
    );

    // the update offer stays long enough to be seen
    await page.evaluate(() =>
        FIN.toast('Finora has an update', () => {}, 'refresh-cw', 'Update now'),
    );
    await page.waitForTimeout(6000);
    ok(
        await page.evaluate(() => !!document.querySelector('.toast')),
        'the update offer is still on screen after 6 s',
    );
    await page.evaluate(() => document.querySelector('.toast').remove());

    // an Undo toast: a tap on its text does nothing, its button undoes
    await page.evaluate(() => {
        window.__undone = 0;
        FIN.toast('Transaction deleted', () => window.__undone++);
    });
    await page.waitForTimeout(400);
    const text = await centreOf(page, '.toast span');
    await page.touchscreen.tap(text.x, text.y);
    await page.waitForTimeout(200);
    ok(
        (await page.evaluate(() => window.__undone)) == 0,
        'tapping the text of an Undo toast does not undo',
    );
    const undo = await centreOf(page, '.toast button');
    await page.touchscreen.tap(undo.x, undo.y);
    await page.waitForTimeout(200);
    ok((await page.evaluate(() => window.__undone)) == 1, 'the Undo button undoes once');
}

async function updateButtonChecks(page) {
    await page.evaluate(() => FIN.goToTab('more', 'settings'));
    await page.waitForTimeout(300);
    const row = await page.evaluate(() => {
        const element = document.querySelector('[data-act=checkForUpdate]');
        if (!element) return null;
        element.scrollIntoView({ block: 'center' });
        const r = element.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    ok(!!row, 'Settings has a "Check for updates" row');
    if (!row) return;
    await page.touchscreen.tap(row.x, row.y);
    await page.waitForTimeout(400);
    const message = await page.evaluate(
        () => (document.querySelector('.toast') || {}).textContent || '',
    );
    ok(
        /installed app/.test(message),
        'outside the installed app it says so instead of doing nothing (' + message + ')',
    );
}

/** Each Home section is listed once, in a fresh install and after a damaged layout is loaded. */
async function layoutChecks(page, browser) {
    const unique = (list) => new Set(list).size == list.length;
    const demo = await page.evaluate(() => FIN.state().set.dash);
    ok(
        unique(demo.order) && demo.order.length == 15,
        'demo layout lists each of the 15 sections once',
    );

    const fresh = await browser.newContext({
        ...devices['iPhone 15'],
        viewport: { width: 393, height: 852 },
    });
    const freshPage = await fresh.newPage();
    await freshPage.goto('file://' + process.cwd() + '/index.html');
    await freshPage.waitForTimeout(700);
    const layout = await freshPage.evaluate(() => FIN.state().set.dash);
    ok(
        unique(layout.order) && layout.order.length == 15,
        'a first launch lists each of the 15 sections once',
    );
    ok(unique(layout.off), 'and the hidden list has no repeats');
    await fresh.close();

    const repaired = await page.evaluate(() => {
        const state = FIN.state();
        state.set.dash = {
            order: ['spent', 'recent', 'recent', 'bogus', 'nw'],
            off: ['recent', 'recent', 'bogus'],
        };
        FIN.migrate(state);
        return state.set.dash;
    });
    ok(
        unique(repaired.order) && repaired.order.length == 15,
        'a damaged layout is repaired to 15 sections once each',
    );
    ok(
        !repaired.order.includes('bogus') && !repaired.off.includes('bogus'),
        'unknown sections are dropped',
    );
    ok(
        repaired.order.slice(0, 3).join() == 'spent,recent,nw' && repaired.off.includes('recent'),
        'the owner’s order and choices are kept, missing sections are added switched off',
    );
}

/** Every on/off switch in the app is drawn at full size and its tap area is not tiny. */
async function switchSizeChecks(page) {
    for (const [tab, screen] of [
        ['more', 'privacy'],
        ['more', 'settings'],
        ['more', 'reminders'],
        ['more', 'rules'],
    ]) {
        await page.evaluate(([t, s]) => FIN.goToTab(t, s), [tab, screen]);
        await page.waitForTimeout(350);
        const sizes = await page.evaluate(() =>
            [...document.querySelectorAll('.scr:last-child .tg')].map((el) => {
                const box = el.getBoundingClientRect();
                const input = el.querySelector('input').getBoundingClientRect();
                return {
                    w: Math.round(box.width),
                    h: Math.round(box.height),
                    iw: Math.round(input.width),
                    ih: Math.round(input.height),
                };
            }),
        );
        ok(sizes.length > 0, screen + ' has switches');
        ok(
            sizes.every((x) => x.w >= 51 && x.h >= 31 && x.iw >= 51 && x.ih >= 40),
            screen +
                ': every switch is drawn at 51x31 with a tap area of at least 51x40 ' +
                JSON.stringify(sizes[0]),
        );
    }
}

/** The switches that used to collapse to nothing really switch when tapped. */
async function switchTapChecks(page) {
    const centre = async (selector) =>
        page.evaluate((sel) => {
            const element = document.querySelector(sel);
            element.scrollIntoView({ block: 'center' });
            const r = element.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }, selector);

    await page.evaluate(() => FIN.goToTab('more', 'privacy'));
    await page.waitForTimeout(350);
    const hideBefore = await page.evaluate(() => !!FIN.state().set.hide);
    const hideSwitch = await centre('.scr:last-child .tg');
    await page.touchscreen.tap(hideSwitch.x, hideSwitch.y);
    await page.waitForTimeout(250);
    ok(
        (await page.evaluate(() => !!FIN.state().set.hide)) != hideBefore,
        'Privacy: tapping the Hide balances switch flips it',
    );
    await page.touchscreen.tap(hideSwitch.x, hideSwitch.y);
    await page.waitForTimeout(250);
    ok(
        (await page.evaluate(() => !!FIN.state().set.hide)) == hideBefore,
        'and tapping again flips it back',
    );

    await page.evaluate(() => FIN.goToTab('more', 'reminders'));
    await page.waitForTimeout(350);
    const remindersBefore = await page.evaluate(() =>
        JSON.stringify(FIN.state().reminders.map((r) => r.on)),
    );
    const remSwitch = await centre('.scr:last-child .tg');
    await page.touchscreen.tap(remSwitch.x, remSwitch.y);
    await page.waitForTimeout(250);
    ok(
        (await page.evaluate(() => JSON.stringify(FIN.state().reminders.map((r) => r.on)))) !=
            remindersBefore,
        'Reminders: tapping a reminder’s switch turns it on or off',
    );
}

async function linkChecks(page) {
    await page.evaluate(() => FIN.goToTab('home', 'home'));
    await page.waitForTimeout(300);
    const link = await page.evaluate(() => {
        const a = [...document.querySelectorAll('a.lnk')].find((x) =>
            /Privacy/.test(x.textContent),
        );
        if (!a) return null;
        a.scrollIntoView({ block: 'center' });
        const r = a.getBoundingClientRect();
        const below = document.elementFromPoint(r.left + r.width / 2, r.bottom + 9);
        const above = document.elementFromPoint(r.left + r.width / 2, r.top - 9);
        return { reachableBelow: below === a, reachableAbove: above === a };
    });
    ok(!!link, 'the Privacy link is on Home');
    ok(
        link && link.reachableBelow && link.reachableAbove,
        'a tap 9 px above or below the Privacy text still reaches the link',
    );
}

/**
 * Transactions › select: the "N selected" bar stays just above the tab bar (clear of the Create
 * button) wherever the list is scrolled, never floating mid-screen over the rows, and the last row
 * is not hidden behind it. (It used to float 216 px up: the sticky offset was added to .body's padding.)
 */
async function selectionBarChecks(browser) {
    const setups = [
        ['iPhone 15', { ...devices['iPhone 15'], viewport: { width: 393, height: 852 } }],
        [
            'iPhone 15 with a short window',
            { ...devices['iPhone 15'], viewport: { width: 393, height: 793 } },
        ],
        ['small phone', { ...devices['iPhone 15'], viewport: { width: 375, height: 667 } }],
        ['framed on a desktop', { viewport: { width: 1280, height: 900 } }],
        ['sidebar layout', { viewport: { width: 1280, height: 800 }, sidebar: true }],
    ];
    for (const [label, options] of setups) {
        const { sidebar, ...contextOptions } = options;
        const context = await browser.newContext(contextOptions);
        const page = await context.newPage();
        await page.goto('file://' + process.cwd() + '/index.html#demo');
        await page.waitForTimeout(500);
        for (let i = 0; i < 3; i++) {
            await page.click('#obn').catch(() => {});
            await page.waitForTimeout(60);
        }
        if (sidebar) {
            await page.evaluate(() => {
                FIN.state().set.view = 'auto';
                window.dispatchEvent(new Event('resize'));
            });
            await page.waitForTimeout(300);
        }
        await page.evaluate(() => FIN.switchTab('txns'));
        await page.waitForTimeout(400);
        await page.evaluate(() => FIN.actions.selMode());
        await page.waitForTimeout(250);
        // The list is redrawn after each tap, so pick the rows one at a time.
        for (const index of [0, 1]) {
            await page.evaluate(
                (index) => document.querySelectorAll('[data-act="txSel"]')[index].click(),
                index,
            );
            await page.waitForTimeout(250);
        }

        for (const where of ['top', 'middle', 'bottom']) {
            const m = await page.evaluate((where) => {
                const bar = document.getElementById('bulk');
                const body = bar.closest('.body');
                body.scrollTop =
                    where == 'top'
                        ? 0
                        : where == 'middle'
                          ? body.scrollHeight / 2
                          : body.scrollHeight;
                const rect = (element) => (element ? element.getBoundingClientRect() : null);
                const list = document.getElementById('txl');
                const lastRow = list.lastElementChild;
                return new Promise((resolve) =>
                    setTimeout(
                        () =>
                            resolve({
                                bar: rect(bar),
                                body: rect(body),
                                tabbar: document.body.classList.contains('desk')
                                    ? null
                                    : rect(document.querySelector('.tabbar')),
                                fab: document.body.classList.contains('desk')
                                    ? null
                                    : rect(document.querySelector('.fab')),
                                lastRow: rect(lastRow),
                                selected: bar.textContent.trim().slice(0, 10),
                            }),
                        150,
                    ),
                );
            }, where);
            const at = `${label}, list at the ${where}`;
            ok(/2 selected/.test(m.selected), `${at}: two rows are selected`);
            if (m.tabbar) {
                const gap = m.tabbar.top - m.bar.bottom;
                ok(
                    gap >= 36 && gap <= 44,
                    `${at}: the bar sits ${Math.round(gap)} px above the tab bar (not mid-screen)`,
                );
                ok(m.bar.bottom <= m.fab.top, `${at}: the bar is clear of the Create button`);
            } else {
                const gap = m.body.bottom - m.bar.bottom;
                ok(
                    gap >= 12 && gap <= 20,
                    `${at}: the bar sits ${Math.round(gap)} px above the bottom edge`,
                );
            }
            ok(m.bar.top >= m.body.top, `${at}: the bar is fully on screen`);
            if (where == 'bottom') {
                ok(
                    m.lastRow.bottom <= m.bar.top + 1,
                    `${at}: the last row is not hidden behind the bar`,
                );
            }
        }
        await context.close();
    }
}

(async () => {
    const browser = await chromium.launch();
    const { page, errors } = await openDemo(browser);
    await customizeChecks(page);
    await toastChecks(page);
    await layoutChecks(page, browser);
    await switchSizeChecks(page);
    await linkChecks(page);
    await switchTapChecks(page);
    await updateButtonChecks(page);
    await selectionBarChecks(browser);
    ok(errors.length == 0, 'no JS errors ' + errors.join('|'));
    await browser.close();
    console.log(bad ? 'TAP CHECKS FAILED' : 'ALL TAP CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
