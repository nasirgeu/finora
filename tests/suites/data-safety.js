// data-safety.js — the protections around the owner's saved data:
//  - the error log: an error nothing else handled is logged on the device and offered in a notice
//  - automatic snapshots: made before anything changes the data and once a day (5 kept), listed
//    under Backup, restorable, and erased by "Delete all data"
//  - receipt photos: kept in IndexedDB instead of the main data, still shown, still in backups,
//    older inline photos moved across, shared photos only deleted with their last owner
//  - a failed save: a notice that stays up and opens Backup
// Prints ALL DATA-SAFETY CHECKS PASSED
const { chromium, devices } = require('playwright');
let bad = 0;
const ok = (c, m) => {
    console.log((c ? 'ok   ' : 'FAIL ') + m);
    if (!c) bad++;
};

const PHONE = { ...devices['iPhone 15'], viewport: { width: 393, height: 852 } };
const APP_URL = 'file://' + process.cwd() + '/index.html';

async function openPage(browser, hash) {
    const context = await browser.newContext(PHONE);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() == 'error' && errors.push(m.text()));
    await page.goto(APP_URL + (hash || ''));
    await page.waitForTimeout(600);
    for (let i = 0; i < 3; i++) {
        await page.click('#obn').catch(() => {});
        await page.waitForTimeout(80);
    }
    return { page, errors };
}

const idbKeys = (page) =>
    page.evaluate(
        () =>
            new Promise((resolve) => {
                const open = indexedDB.open('finora', 1);
                open.onsuccess = () => {
                    const request = open.result.transaction('kv').objectStore('kv').getAllKeys();
                    request.onsuccess = () => resolve(request.result);
                };
            }),
    );

const idbValue = (page, key) =>
    page.evaluate(
        (key) =>
            new Promise((resolve) => {
                const open = indexedDB.open('finora', 1);
                open.onsuccess = () => {
                    const request = open.result.transaction('kv').objectStore('kv').get(key);
                    request.onsuccess = () =>
                        resolve(request.result === undefined ? null : request.result);
                };
            }),
        key,
    );

const idbPutValue = (page, key, value) =>
    page.evaluate(
        ([key, value]) =>
            new Promise((resolve) => {
                const open = indexedDB.open('finora', 1);
                open.onsuccess = () => {
                    const tx = open.result.transaction('kv', 'readwrite');
                    tx.objectStore('kv').put(value, key);
                    tx.oncomplete = () => resolve(true);
                };
            }),
        [key, value],
    );

const idbDeleteKey = (page, key) =>
    page.evaluate(
        (key) =>
            new Promise((resolve) => {
                const open = indexedDB.open('finora', 1);
                open.onsuccess = () => {
                    const tx = open.result.transaction('kv', 'readwrite');
                    tx.objectStore('kv').delete(key);
                    tx.oncomplete = () => resolve(true);
                };
            }),
        key,
    );

const toastText = (page) =>
    page.evaluate(() => {
        const toast = document.querySelector('.toast');
        return toast ? toast.textContent.trim() : '';
    });

const confirmDialog = async (page) => {
    await page.click('.dlg [data-r="1"]');
    await page.waitForTimeout(250);
};

async function errorLogChecks(page) {
    await page.evaluate(() =>
        window.dispatchEvent(
            new ErrorEvent('error', { message: 'Test failure A', lineno: 12, colno: 3 }),
        ),
    );
    await page.waitForTimeout(150);
    ok(/Something didn’t work/.test(await toastText(page)), 'an unhandled error shows a notice');
    ok(
        await page.evaluate(() => !!document.querySelector('.toast.offer')),
        'the notice is an offer that stays up and is tappable as a whole',
    );
    ok(
        (await page.evaluate(() => FIN.readErrorLog().map((e) => e.message))).join() ==
            'Test failure A',
        'the error is written to the log',
    );

    await page.click('.toast');
    await page.waitForTimeout(450);
    const sheetText = await page.evaluate(
        () => (document.querySelector('.sheet') || {}).textContent || '',
    );
    ok(
        /Error log/.test(sheetText) && /Test failure A/.test(sheetText),
        'tapping the notice opens the log',
    );
    ok(/Kept only on this phone/.test(sheetText), 'the log says it never leaves the phone');

    await page.evaluate(() => {
        window.dispatchEvent(
            new PromiseRejectionEvent('unhandledrejection', {
                promise: Promise.resolve(),
                reason: new Error('Rejected B'),
            }),
        );
        window.dispatchEvent(
            new ErrorEvent('error', {
                message: 'ResizeObserver loop completed with undelivered notifications.',
            }),
        );
    });
    await page.waitForTimeout(150);
    const messages = await page.evaluate(() => FIN.readErrorLog().map((e) => e.message));
    ok(
        messages.join('|') == 'Test failure A|Rejected B',
        'a rejected promise is logged, browser noise is not',
    );

    await page.click('[data-act="clearErrorLog"]');
    await page.waitForTimeout(450);
    ok((await page.evaluate(() => FIN.readErrorLog().length)) == 0, 'Clear the log empties it');

    await page.evaluate(() => {
        FIN.navigate('settings');
    });
    await page.waitForTimeout(350);
    const hasRow = await page.evaluate(() => !!document.querySelector('[data-act="openErrorLog"]'));
    ok(hasRow, 'Settings has an Error log row');
    await page.evaluate(() => document.querySelector('[data-act="openErrorLog"]').click());
    await page.waitForTimeout(450);
    ok(
        /No errors/.test(await page.evaluate(() => document.querySelector('.sheet').textContent)),
        'an empty log says so',
    );
    await page.evaluate(() => document.querySelector('.sheet [data-x="cancel"]').click());
    await page.waitForTimeout(350);
}

async function snapshotChecks(browser, demoJson) {
    const { page, errors } = await openPage(browser, '');
    // A saved state whose Home layout is damaged, so the start-up migration has something to change.
    await page.evaluate((json) => {
        const state = JSON.parse(json);
        state.set.onboarded = true;
        state.set.lock = false;
        state.set.dash.order.push('recent');
        const saved = JSON.stringify(state);
        localStorage.setItem('finora.v1', saved);
        // The app saves its own (empty) data as the page closes; write ours after it.
        addEventListener('pagehide', () => localStorage.setItem('finora.v1', saved));
    }, demoJson);
    await page.reload();
    await page.waitForTimeout(1600);

    let snapshots = await page.evaluate(() => FIN.listSnapshots());
    const before = snapshots.find((s) => s.key == 'snap:before-update');
    const days = snapshots.filter((s) => s.key.startsWith('snap:day-'));
    ok(!!before, 'a snapshot is taken before the start-up migration changes the data');
    ok(
        before && JSON.parse(before.json).set.dash.order.filter((k) => k == 'recent').length == 2,
        'it holds the data as it was saved, before the repair',
    );
    ok(days.length == 1, 'one daily snapshot is taken on the first launch of the day');
    const savedCount = JSON.parse(days[0].json).txns.length;

    await page.reload();
    await page.waitForTimeout(1200);
    snapshots = await page.evaluate(() => FIN.listSnapshots());
    const again = snapshots.find((s) => s.key == 'snap:before-update');
    ok(
        again && again.at == before.at,
        'opening the app again does not rewrite it when nothing changed',
    );
    ok(
        snapshots.filter((s) => s.key.startsWith('snap:day-')).length == 1,
        'and does not add a second snapshot for the same day',
    );

    // Rotation: only the newest five daily snapshots are kept.
    const todayKey = days[0].key;
    for (let day = 1; day <= 6; day++) {
        await idbPutValue(page, 'snap:day-2020-01-0' + day, { at: day, label: 'Old', json: '{}' });
    }
    await idbDeleteKey(page, todayKey);
    await page.reload();
    await page.waitForTimeout(1400);
    const kept = (await page.evaluate(() => FIN.listSnapshots()))
        .map((s) => s.key)
        .filter((k) => k.startsWith('snap:day-'));
    ok(kept.length == 5, 'five daily snapshots are kept (' + kept.length + ')');
    ok(
        kept.includes(todayKey) && !kept.includes('snap:day-2020-01-01'),
        'the oldest ones are dropped, today’s is kept',
    );

    // Restore from the Backup screen.
    const total = await page.evaluate(() => FIN.state().txns.length);
    await page.evaluate(() => {
        FIN.state().txns.splice(0, 3);
        FIN.saveState();
    });
    await page.evaluate(() => FIN.navigate('backup'));
    await page.waitForTimeout(350);
    await page.evaluate(() => document.querySelector('[data-act="openSnapshots"]').click());
    await page.waitForTimeout(500);
    const sheetText = await page.evaluate(() => document.querySelector('.sheet').textContent);
    ok(
        /Before the last update/.test(sheetText) && /Start of the day/.test(sheetText),
        'Backup lists the snapshots',
    );
    await page.evaluate(
        (key) => document.querySelector(`[data-act="restoreSnapshot"][data-key="${key}"]`).click(),
        todayKey,
    );
    await page.waitForTimeout(400);
    await confirmDialog(page);
    await page.waitForTimeout(500);
    const restored = await page.evaluate(() => FIN.state().txns.length);
    ok(
        total - 3 != restored && restored == savedCount,
        'Restore brings the snapshot’s transactions back (' + restored + ' of ' + savedCount + ')',
    );
    ok(
        await page.evaluate(() => !!localStorage.getItem('finora.prevAt')),
        'and keeps a copy of what was replaced, so it can be undone',
    );
    ok(/Snapshot restored/.test(await toastText(page)), 'the owner is told');

    // Delete all data erases the snapshots and the error log too.
    await page.evaluate(() => {
        window.dispatchEvent(
            new ErrorEvent('error', { message: 'Left over', lineno: 1, colno: 1 }),
        );
        FIN.actions.delAll();
    });
    await page.waitForTimeout(350);
    await confirmDialog(page);
    await page.waitForTimeout(250);
    await confirmDialog(page);
    await page.waitForTimeout(900);
    const keys = await idbKeys(page);
    ok(
        keys.every((k) => k == 'state'),
        'Delete all data erases the snapshots and the undo copy (left: ' + keys.join(',') + ')',
    );
    ok((await page.evaluate(() => FIN.readErrorLog().length)) == 0, 'and clears the error log');
    ok(errors.length == 0, 'no JS errors in the snapshot checks ' + errors.join('|'));
    await page.context().close();
}

/** A small PNG made in the page, as a Buffer. */
async function samplePhoto(page) {
    const dataUrl = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 80;
        canvas.height = 60;
        const context = canvas.getContext('2d');
        context.fillStyle = '#c33';
        context.fillRect(0, 0, 80, 60);
        return canvas.toDataURL('image/png');
    });
    return Buffer.from(dataUrl.split(',')[1], 'base64');
}

async function receiptChecks(page) {
    const [firstId, secondId, thirdId] = await page.evaluate(() =>
        FIN.state()
            .txns.slice(0, 3)
            .map((t) => t.id),
    );
    await page.evaluate((id) => FIN.navigate('txn', { id }), firstId);
    await page.waitForTimeout(400);
    await page.setInputFiles('input[data-ch="rcAtt"]', {
        name: 'receipt.png',
        mimeType: 'image/png',
        buffer: await samplePhoto(page),
    });
    await page.waitForTimeout(900);

    const key = await page.evaluate(
        (id) => FIN.state().txns.find((t) => t.id == id).receipt,
        firstId,
    );
    ok(
        /^rc:/.test(key),
        'an attached photo is saved as a storage key, not as the image (' + key + ')',
    );
    const stored = await idbValue(page, key);
    ok(
        typeof stored == 'string' && stored.startsWith('data:image/jpeg'),
        'the photo itself is in IndexedDB',
    );
    ok(
        await page.evaluate(() => !JSON.stringify(FIN.state()).includes('data:image')),
        'the main saved data holds no image',
    );
    await page.waitForFunction(() => {
        const image = document.querySelector('img[alt="Receipt"]');
        return image && image.src.startsWith('data:image/jpeg');
    });
    ok(true, 'the detail screen shows the photo');

    const inBackup = await page.evaluate(async (id) => {
        const copy = await FIN.stateWithReceiptPhotos();
        return {
            backup: copy.txns.find((t) => t.id == id).receipt.slice(0, 15),
            live: FIN.state()
                .txns.find((t) => t.id == id)
                .receipt.slice(0, 3),
        };
    }, firstId);
    ok(inBackup.backup == 'data:image/jpeg', 'a backup carries the photo inline');
    ok(inBackup.live == 'rc:', 'without changing the live data');

    await page.reload();
    await page.waitForTimeout(700);
    for (let i = 0; i < 3; i++) await page.click('#obn').catch(() => {});
    await page.evaluate((id) => FIN.navigate('txn', { id }), firstId);
    await page.waitForFunction(() => {
        const image = document.querySelector('img[alt="Receipt"]');
        return image && image.src.startsWith('data:image/jpeg');
    });
    ok(true, 'the photo is still there after closing and reopening the app');

    // A photo saved the old way (inside the transaction) is moved across.
    const photo = stored;
    await page.evaluate(
        ([id, data]) => {
            FIN.state().txns.find((t) => t.id == id).receipt = data;
        },
        [secondId, photo],
    );
    await page.evaluate(() => FIN.moveReceiptsToStorage());
    const moved = await page.evaluate(
        (id) => FIN.state().txns.find((t) => t.id == id).receipt,
        secondId,
    );
    ok(/^rc:/.test(moved), 'an older inline photo is moved into storage');
    ok((await idbValue(page, moved)) == photo, 'with the identical picture');

    // A duplicated entry shares one photo; it is deleted with its last owner.
    const shared = await page.evaluate(
        ([a, b]) => {
            const key = FIN.state().txns.find((t) => t.id == a).receipt;
            FIN.state().txns.find((t) => t.id == b).receipt = key;
            return key;
        },
        [firstId, thirdId],
    );
    await page.evaluate((id) => {
        FIN.actions.rcDel({ id });
    }, firstId);
    await page.waitForTimeout(250);
    await confirmDialog(page);
    await page.waitForTimeout(300);
    ok(
        (await idbValue(page, shared)) == photo,
        'removing one owner’s receipt keeps a photo another entry uses',
    );
    await page.evaluate((id) => {
        FIN.actions.rcDel({ id });
    }, thirdId);
    await page.waitForTimeout(250);
    await confirmDialog(page);
    await page.waitForTimeout(300);
    ok(
        (await idbValue(page, shared)) === null,
        'removing the last owner’s receipt deletes the photo',
    );
}

async function failedSaveChecks(page) {
    await page.evaluate(() => {
        const original = Storage.prototype.setItem;
        window.__originalSetItem = original;
        Storage.prototype.setItem = function (key, value) {
            if (key == 'finora.v1') throw new DOMException('full', 'QuotaExceededError');
            return original.call(this, key, value);
        };
        FIN.saveState();
    });
    await page.waitForTimeout(700);
    ok(/Couldn’t save/.test(await toastText(page)), 'a failed save shows a notice');
    ok(
        await page.evaluate(() => !!document.querySelector('.toast.offer')),
        'it is an offer that stays up for 30 s',
    );
    await page.click('.toast');
    await page.waitForTimeout(500);
    ok(
        /Backup and restore/.test(await page.evaluate(() => document.body.innerText)),
        'tapping it opens Backup',
    );
    await page.evaluate(() => {
        document.querySelectorAll('.toast').forEach((t) => t.remove());
        FIN.saveState();
    });
    await page.waitForTimeout(700);
    ok((await toastText(page)) == '', 'the notice is not repeated within a minute');
    await page.evaluate(() => {
        Storage.prototype.setItem = window.__originalSetItem;
    });
}

(async () => {
    const browser = await chromium.launch();
    const { page, errors } = await openPage(browser, '#demo');
    const demoJson = await page.evaluate(() => JSON.stringify(FIN.state()));
    await errorLogChecks(page);
    await receiptChecks(page);
    await failedSaveChecks(page);
    ok(errors.length == 0, 'no JS errors ' + errors.join('|'));
    await snapshotChecks(browser, demoJson);
    await browser.close();
    console.log(bad ? 'DATA-SAFETY CHECKS FAILED' : 'ALL DATA-SAFETY CHECKS PASSED');
    process.exit(bad ? 1 : 0);
})();
