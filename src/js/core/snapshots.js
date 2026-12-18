/**
 * Automatic snapshots
 *
 * Finora keeps a few full copies of the saved data inside this phone's IndexedDB (next to the safety
 * copy), so a bad change can be rolled back from Backup › Automatic snapshots:
 *   - "before an update": the data as it was just before the app last changed it on start-up
 *     (a data migration or a receipt-photo move);
 *   - one copy per day for the last five days the app was opened.
 * Snapshots are made from the saved text before anything changes it. They never leave the phone,
 * they are not demo data, and "Delete all data" erases them.
 */

const SNAPSHOT_PREFIX = 'snap:';
const SNAPSHOT_BEFORE_UPDATE_KEY = SNAPSHOT_PREFIX + 'before-update';
const SNAPSHOT_BEFORE_PHOTOS_KEY = SNAPSHOT_PREFIX + 'before-photos';
const DAILY_SNAPSHOT_PREFIX = SNAPSHOT_PREFIX + 'day-';
const DAILY_SNAPSHOTS_KEPT = 5;

/** Stores `json` (the saved data as text) under `key`, with the time and a label for the list. */
function saveSnapshot(key, label, json) {
    if (DEMO_URL) return Promise.resolve(false);
    return idbSetK(key, { at: Date.now(), label, json });
}

/** Keeps only the newest few daily snapshots. */
async function trimDailySnapshots() {
    const keys = (await idbListPrefixed(DAILY_SNAPSHOT_PREFIX)).map((entry) => entry.key).sort();
    for (const key of keys.slice(0, -DAILY_SNAPSHOTS_KEPT)) await idbDelK(key);
}

/**
 * Runs once when the app starts, with the data exactly as it was saved (before migrate() ran).
 * `changedByMigration` is true when migrate() then changed that data.
 */
async function takeStartupSnapshots(savedJson, changedByMigration) {
    if (!savedJson || DEMO_URL) return;
    if (changedByMigration) {
        await saveSnapshot(SNAPSHOT_BEFORE_UPDATE_KEY, 'Before the last update', savedJson);
    }
    const todayKey = DAILY_SNAPSHOT_PREFIX + TODAY_KEY;
    if (await idbGetK(todayKey)) return;
    await saveSnapshot(todayKey, 'Start of the day', savedJson);
    await trimDailySnapshots();
}

/** Every snapshot, newest first, as [{ key, at, label, json }]. */
async function listSnapshots() {
    const stored = await idbListPrefixed(SNAPSHOT_PREFIX);
    return stored
        .filter((entry) => entry.value && entry.value.json)
        .map((entry) => ({ key: entry.key, ...entry.value }))
        .sort((a, b) => b.at - a.at);
}
