/**
 * Receipt photo
 *
 * Attach a downscaled receipt photo to a transaction. The photo is kept in IndexedDB under the key
 * 'rc:<id>' and `transaction.receipt` holds that key, so photos never use up the small localStorage
 * space the rest of Finora needs. Older versions stored the photo itself ('data:' URL) in the
 * transaction: every reader accepts both, and moveReceiptsToStorage() moves the old ones across.
 * Backups carry the photos inline (stateWithReceiptPhotos), so a backup file is self-contained.
 */

const RECEIPT_KEY_PREFIX = 'rc:';

const isInlineReceipt = (value) => typeof value === 'string' && value.startsWith('data:');
const isStoredReceipt = (value) =>
    typeof value === 'string' && value.startsWith(RECEIPT_KEY_PREFIX);

// RECEIPT PHOTO (attach only)
function shrinkImage(dataUrl) {
    return new Promise((res) => {
        const im = new Image();
        im.onload = () => {
            const c = document.createElement('canvas');
            const s = Math.min(1, 320 / im.width);
            c.width = im.width * s;
            c.height = im.height * s;
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            res(c.toDataURL('image/jpeg', 0.7));
        };
        im.onerror = () => res('');
        im.src = dataUrl;
    });
}

/** The photo as a data URL, or '' when the transaction has none or it can no longer be read. */
async function receiptPhoto(transaction) {
    const receipt = transaction.receipt;
    if (isInlineReceipt(receipt)) return receipt;
    if (!isStoredReceipt(receipt)) return '';
    return (await idbGetK(receipt)) || '';
}

/** Shows the photo of a transaction whose receipt is kept in storage (it is read asynchronously). */
async function showStoredReceipt(root, transaction) {
    const image = root.querySelector('img[data-receipt]');
    if (!image) return;
    const photo = await receiptPhoto(transaction);
    if (photo) image.src = photo;
    else
        image.replaceWith(
            Object.assign(document.createElement('span'), {
                textContent: 'The photo can’t be found.',
                className: 'sub small',
            }),
        );
}

/** Deletes a stored photo once no transaction refers to it any more (a duplicated entry shares one). */
function releaseReceipt(key) {
    if (!isStoredReceipt(key)) return;
    if (appState.txns.some((transaction) => transaction.receipt === key)) return;
    idbDelK(key);
}

/**
 * Moves photos that older versions saved inside transactions into IndexedDB. A photo is only
 * replaced by its key once it has been written, so nothing is lost if storage is unavailable.
 * A snapshot of the data is taken first.
 */
let movingReceipts = false;

async function moveReceiptsToStorage() {
    if (movingReceipts) return;
    const inline = appState.txns.filter((transaction) => isInlineReceipt(transaction.receipt));
    if (!inline.length) return;
    movingReceipts = true;
    try {
        await saveSnapshot(
            SNAPSHOT_BEFORE_PHOTOS_KEY,
            'Before moving receipt photos',
            JSON.stringify(appState),
        );
        let moved = 0;
        for (const transaction of inline) {
            const photo = transaction.receipt;
            const key = generateId(RECEIPT_KEY_PREFIX);
            if (!(await idbSetK(key, photo))) continue;
            if (transaction.receipt === photo) {
                transaction.receipt = key;
                moved++;
            } else {
                idbDelK(key);
            }
        }
        if (moved) saveState();
    } finally {
        movingReceipts = false;
    }
}

/** A copy of the data with every stored photo written back into its transaction, for a backup file. */
async function stateWithReceiptPhotos() {
    const copy = JSON.parse(JSON.stringify(appState));
    const stored = copy.txns.filter((transaction) => isStoredReceipt(transaction.receipt));
    await Promise.all(
        stored.map(async (transaction) => {
            transaction.receipt = (await idbGetK(transaction.receipt)) || '';
        }),
    );
    return copy;
}

fieldHandlers.rcAtt = (element) => {
    const f = element.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = async () => {
        const th = await shrinkImage(String(rd.result));
        if (!th) {
            toast('Couldn’t read that image', null, 'x');
            return;
        }
        const transaction = findById(appState.txns, element.dataset.id);
        const previous = transaction.receipt;
        const key = generateId(RECEIPT_KEY_PREFIX);
        // If the phone's database is unavailable the photo stays inside the transaction, as before.
        transaction.receipt = (await idbSetK(key, th)) ? key : th;
        releaseReceipt(previous);
        logAudit('Attached receipt', transaction.mer);
        saveState();
        rerender();
        toast('Receipt attached');
    };
    rd.readAsDataURL(f);
};

actions.rcDel = async (dataset) => {
    if (!(await confirmDialog('Remove receipt?', '', 'Remove', true))) return;
    const transaction = findById(appState.txns, dataset.id);
    const key = transaction.receipt;
    delete transaction.receipt;
    releaseReceipt(key);
    saveState();
    rerender();
    toast('Receipt removed');
};
