/**
 * Files and CSV
 *
 * Save / share files, lazy-load SheetJS, show text when downloads are unavailable, CSV
 * helpers.
 */

// ── Saving files ──

/**
 * Saves a file the owner asked for (export, backup, report).
 *
 * Top-level page (installed app / normal tab): iOS share sheet when files can be shared,
 * otherwise a normal browser download.
 * Embedded or unsupported: shows text on screen so it can be copied; binary data (Excel)
 * cannot be shown, so the owner is pointed to CSV instead.
 *
 * Resolves true when the file was saved or shown, false when the owner cancelled or it is unavailable.
 */
async function saveFile(filename, data, mime) {
    if (window.top === window) {
        const outcome = await shareOrDownload(filename, data, mime);
        if (outcome === 'saved') return true;
        if (outcome === 'cancelled') return false;
    }
    if (typeof data !== 'string') {
        confirmDialog(
            'Download not available here',
            'Excel files can only be downloaded where this page has download permission. Use CSV export instead — it opens in Excel too.',
            'OK',
            false,
            '',
        );
        return false;
    }
    showText(filename, data);
    return true;
}

/**
 * Tries the native share sheet, then a plain download.
 * Resolves 'saved', 'cancelled' (the owner dismissed the share sheet) or 'unavailable'
 * (the caller should fall back to showing the text).
 */
async function shareOrDownload(filename, data, mime) {
    try {
        const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain' });
        const file = new File([blob], filename, { type: blob.type });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file] });
            return 'saved';
        }
        downloadBlob(blob, filename);
        toast('Saved ' + filename);
        return 'saved';
    } catch (error) {
        if (error && error.name === 'AbortError') return 'cancelled';
        return 'unavailable';
    }
}

/** Triggers a browser download of a Blob through a temporary link. */
function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}

let sheetJsPromise = null;

function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (sheetJsPromise) return sheetJsPromise;
    sheetJsPromise = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'vendor/xlsx.mini.min.js';
        s.onload = () => res(window.XLSX);
        s.onerror = () => {
            sheetJsPromise = null;
            rej(new Error('load'));
        };
        document.head.appendChild(s);
    });
    return sheetJsPromise;
}

/** Sheet body shown when a download is not possible: a note, a copy button and the file as text. */
function showTextBody(title, data) {
    const hint = noteBox(
        'Downloads aren’t available in this view, so the file is shown here. Copy it and save it as ' +
            escapeHtml(title) +
            '.',
        'file-text',
    );
    return [
        hint,
        [
            `<button class="btn sec" data-x="copy" style="margin-bottom:10px">`,
            `${iconSvg('copy')} Copy to clipboard</button>`,
        ].join(''),
        [
            `<textarea class="inp box" style="height:340px;font:12px/1.4 ui-monospace,monospace;text-align:left;padding:10px" readonly>${escapeHtml(data)}</textarea>`,
        ].join(''),
    ].join('');
}

function showText(title, data) {
    sheet({
        title,
        body: showTextBody(title, data),
        mount(sheetBody) {
            sheetBody.querySelector('[data-x=copy]').onclick = async () => {
                try {
                    await navigator.clipboard.writeText(data);
                    toast('Copied');
                } catch (error) {
                    sheetBody.querySelector('textarea').select();
                    toast('Select all and copy', null, 'info');
                }
            };
        },
    });
}

const csvCell = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\n');
