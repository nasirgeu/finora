/**
 * Restore and merge
 *
 * Replace (with undo) or merge a backup; corrupt files are rejected untouched.
 */

/** The state object inside a backup file, or null when the file is not a Finora backup. */
function backupState(o) {
    return o && o.finora === 'backup' ? o.state : null;
}

/** True when the backup has the version, lists and settings Finora needs, and every transaction has an id, date and amount. */
function isRestorableState(st) {
    return (
        st &&
        st.v == 1 &&
        Array.isArray(st.txns) &&
        Array.isArray(st.accounts) &&
        st.set &&
        st.txns.every((t) => t && t.id && t.date && isFinite(t.amt))
    );
}

/** Tells the owner why a backup cannot be restored (nothing is changed). Returns true when it was refused. */
function refuseBadBackup(st) {
    const ok = isRestorableState(st);
    const bad = ok ? st.txns.filter((t) => transactionError(t)).length : 0;
    if (ok && bad) {
        confirmDialog(
            'Can’t restore',
            'This backup has ' +
                bad +
                ' invalid transaction' +
                (bad > 1 ? 's' : '') +
                ' (zero, negative or oversized amounts, or bad dates). Nothing was changed.',
            'OK',
            false,
            '',
        );
        return true;
    }
    if (!ok) {
        confirmDialog(
            'Can’t restore',
            'This file is missing required data or is from an incompatible version. Nothing was changed.',
            'OK',
            false,
            '',
        );
        return true;
    }
    return false;
}

/** One radio option of the restore-mode sheet: a title, what it does and its value. */
function restoreModeOption(title, text, value, checked) {
    return [
        [
            `<label class="li">`,
            `<div class="mid">`,
            `<div class="t1">${title}</div>`,
            `<div class="t2">${text}</div>`,
            `</div>`,
        ].join(''),
        `<input type="radio" name="rmode" value="${value}"${checked}></label>`,
    ].join('');
}

/** Sheet body for choosing between merging and replacing: the backup's date and size, and the two options. */
function restoreModeBody(o, st) {
    const merge = restoreModeOption(
        'Merge (recommended)',
        'Keeps what you have and adds only what is missing. Duplicates are skipped.',
        'merge',
        ' checked',
    );
    const replace = restoreModeOption(
        'Replace everything',
        'Your current data is swapped for the backup. A copy of it is kept so you can undo.',
        'replace',
        '',
    );
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<p class="hint" style="margin:0 0 10px">Backup from ${escapeHtml(o.at)} · ${st.txns.length.toLocaleString('en-IN')} transactions.</p>`,
        ].join(''),
        `<div class="list">${merge}${replace}</div>`,
    ].join('');
}

/** Opens the "Restore backup" sheet. Resolves with 'merge' or 'replace', or null if the sheet is dismissed. */
function askRestoreMode(o, st) {
    return new Promise((res) => {
        let done = false;
        const fin = (v) => {
            if (!done) {
                done = true;
                res(v);
            }
        };
        const ov = sheet({
            title: 'Restore backup',
            ok: 'Continue',
            body: restoreModeBody(o, st),
            onOk(sheetBody) {
                fin(sheetBody.querySelector('input[name=rmode]:checked').value);
            },
        });
        const mo = new MutationObserver(() => {
            if (!document.body.contains(ov)) {
                mo.disconnect();
                fin(null);
            }
        });
        mo.observe(document.body, { childList: true, subtree: true });
    });
}

/** What a "replace" restore would do: the migrated backup becomes the data, plus the message to confirm. */
function planReplace(st) {
    return {
        next: keepSec(migrate(JSON.parse(JSON.stringify(st)))),
        msg: `Your current data (${appState.txns.length.toLocaleString('en-IN')} transactions) will be replaced by the backup (${st.txns.length.toLocaleString('en-IN')}). A copy of today's data is kept so you can undo.`,
        nothing: false,
    };
}

/** '' for one, 's' otherwise (for "1 record", "2 records"). */
const pluralS = (n) => (n == 1 ? '' : 's');

/** What a "merge" restore would do: the merged data, the message to confirm and whether there is nothing to add. */
function planMerge(st) {
    const r = mergeState(appState, st);
    return {
        next: r.state,
        msg: [
            `Will add ${r.added.txns} transaction${pluralS(r.added.txns)} and ${r.added.other} other record${pluralS(r.added.other)}. `,
            `Skipping ${r.skipped.txns} duplicate transaction${pluralS(r.skipped.txns)} and ${r.skipped.other} record${pluralS(r.skipped.other)} you already have. `,
            'Nothing you have now is removed.',
        ].join(''),
        nothing: !r.added.txns && !r.added.other,
    };
}

/** Makes `next` the live data and refreshes everything that depends on it, noting the change in the audit log. */
function adoptState(next, action, detail) {
    appState = next;
    aggregatesCache = null;
    applyTax();
    buildNav();
    logAudit(action, detail);
    saveState();
    applyTheme();
    goToTab('home');
    moveReceiptsToStorage();
}

async function restore(o) {
    const st = backupState(o);
    if (refuseBadBackup(st)) return;
    const mode = await askRestoreMode(o, st);
    if (!mode) return;
    const plan = mode === 'replace' ? planReplace(st) : planMerge(st);
    if (plan.nothing) {
        confirmDialog(
            'Nothing to merge',
            'Everything in this backup is already in Finora.',
            'OK',
            false,
            '',
        );
        return;
    }
    if (
        !(await confirmDialog(
            mode === 'replace' ? 'Replace all data?' : 'Merge backup?',
            plan.msg,
            mode === 'replace' ? 'Replace' : 'Merge',
            mode === 'replace',
        ))
    )
        return;
    const prev = JSON.stringify(appState);
    await idbSetK('prev', prev);
    localStorage.setItem('finora.prevAt', TODAY_KEY);
    adoptState(
        plan.next,
        mode === 'replace' ? 'Restored backup (replace)' : 'Restored backup (merge)',
        o.at,
    );
    toast(mode === 'replace' ? 'Backup restored' : 'Backup merged', () => undoRestore(prev));
}

function undoRestore(prev) {
    adoptState(keepSec(migrate(JSON.parse(prev))), 'Undid restore', '');
    toast('Previous data brought back');
}

actions.undoRestore = async () => {
    const prev = await idbGetK('prev');
    if (!prev) {
        toast('Nothing to undo', null, 'info');
        localStorage.removeItem('finora.prevAt');
        return;
    }
    if (
        !(await confirmDialog(
            'Undo last restore?',
            'Finora will go back to the data you had just before the last restore. Anything added since will be lost.',
            'Undo restore',
            true,
        ))
    )
        return;
    undoRestore(prev);
};

/* Merge a backup into the current data without removing or changing anything that exists. */
const MERGE_ARR = [
    'given',
    'cfunds',
    'accounts',
    'cards',
    'loans',
    'budgets',
    'goals',
    'sips',
    'fds',
    'gold',
    'stocks',
    'recurring',
    'reminders',
    'insurance',
    'rules',
    'otherAssets',
    'otherLiabs',
];

/** Identity of a record when merging: its id, or its whole contents when it has none. */
const mergeKeyOf = (o) => (o && o.id != null ? 'id:' + o.id : 'j:' + JSON.stringify(o));

/** Adds the backup's user-made categories whose names are not taken. */
function mergeCategories(out, B) {
    out.catsX = out.catsX || [];
    (B.catsX || []).forEach((c) => {
        if (!out.catsX.some((x) => x.name == c.name)) out.catsX.push(c);
    });
}

/** Adds the backup's records (accounts, cards, loans, budgets ...) that are not already there. Accounts and cards also match by name. */
function mergeRecordLists(out, B, add, skip) {
    MERGE_ARR.forEach((k) => {
        if (!Array.isArray(B[k])) return;
        out[k] = out[k] || [];
        const have = new Set(out[k].map(mergeKeyOf));
        const names =
            k === 'accounts' || k === 'cards'
                ? new Set(out[k].map((x) => normaliseMerchant(x.name)))
                : null;
        B[k].forEach((x) => {
            if (have.has(mergeKeyOf(x)) || (names && names.has(normaliseMerchant(x.name)))) {
                skip.other++;
                return;
            }
            out[k].push(x);
            have.add(mergeKeyOf(x));
            add.other++;
        });
    });
}

/** Adds payslips for months that have none, keeping the list in month order. */
function mergeSalary(out, B, add, skip) {
    if (!Array.isArray(B.sal)) return;
    const m = new Set(out.sal.map((s) => s.m));
    B.sal.forEach((s) => {
        if (m.has(s.m)) {
            skip.other++;
            return;
        }
        out.sal.push(s);
        add.other++;
    });
    out.sal.sort((a, b) => a.m.localeCompare(b.m));
}

/** Adds the backup's transactions that are not duplicates (same id, fingerprint, reference or look-alike), newest first. */
function mergeTransactions(out, B, add, skip) {
    const ids = new Set(out.txns.map((t) => t.id));
    const fps = new Set(out.txns.map((t) => t.fp).filter(Boolean));
    const refs = new Set(
        out.txns.map((t) => (t.ref && t.acct ? t.acct + '|' + t.ref : '')).filter(Boolean),
    );
    const loose = new Set(
        out.txns.map((transaction) =>
            [
                transaction.acct,
                transaction.date,
                transaction.amt,
                transaction.type,
                normaliseMerchant(transaction.mer),
            ].join('|'),
        ),
    );
    B.txns.forEach((transaction) => {
        const lk = [
            transaction.acct,
            transaction.date,
            transaction.amt,
            transaction.type,
            normaliseMerchant(transaction.mer),
        ].join('|');
        if (
            ids.has(transaction.id) ||
            (transaction.fp && fps.has(transaction.fp)) ||
            (transaction.ref && refs.has(transaction.acct + '|' + transaction.ref)) ||
            loose.has(lk)
        ) {
            skip.txns++;
            return;
        }
        out.txns.push(transaction);
        ids.add(transaction.id);
        if (transaction.fp) fps.add(transaction.fp);
        loose.add(lk);
        add.txns++;
    });
    out.txns.sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
}

/** Brings over any account a merged transaction points to (as account or transfer target) that is still missing. */
function mergeReferencedAccounts(out, B) {
    const have = new Set(out.accounts.map((a) => a.id));
    out.txns.forEach((t) => {
        [t.acct, t.to].forEach((id) => {
            if (id && !have.has(id) && B.accounts.some((a) => a.id == id)) {
                out.accounts.push(B.accounts.find((a) => a.id == id));
                have.add(id);
            }
        });
    });
}

/** Adds the backup's learned category corrections for merchants the current data has none for. */
function mergeLearned(out, B) {
    if (!B.learn) return;
    out.learn = out.learn || {};
    Object.keys(B.learn).forEach((k) => {
        if (!out.learn[k]) out.learn[k] = B.learn[k];
    });
}

function mergeState(cur, bk) {
    const out = JSON.parse(JSON.stringify(cur));
    const B = JSON.parse(JSON.stringify(migrate(JSON.parse(JSON.stringify(bk)))));
    mergeCategories(out, B);
    const add = { txns: 0, other: 0 };
    const skip = { txns: 0, other: 0 };
    mergeRecordLists(out, B, add, skip);
    mergeSalary(out, B, add, skip);
    mergeTransactions(out, B, add, skip);
    mergeReferencedAccounts(out, B);
    mergeLearned(out, B);
    out.empty = false;
    return { state: out, added: add, skipped: skip };
}
