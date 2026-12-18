/**
 * My categories
 *
 * Create, rename and delete user-made categories.
 */

// My categories: user-made expense categories (appState.catsX) shown in every category list
const CATICONS = [
    'tag',
    'gift',
    'heart',
    'plane',
    'gem',
    'car',
    'utensils',
    'shopping-bag',
    'graduation-cap',
    'dumbbell',
    'sparkles',
    'house',
    'smartphone',
    'bike',
    'camera',
    'briefcase',
    'umbrella',
    'hand-coins',
    'wallet',
    'piggy-bank',
];

const CATCOLS = [
    '#E0673A',
    '#2C8FBF',
    '#D9A100',
    '#6E5BD6',
    '#C2872B',
    '#D9443B',
    '#178A4A',
    '#0FA3B1',
    '#C2185B',
    '#5C6BC0',
];

const CAT_PROTECTED = [
    'Income',
    'Transfers',
    'Transfer',
    'Misc',
    'Miscellaneous',
    'Salary',
    'Bonus',
    'Variable pay',
    'Freelance',
    'Interest',
    'Dividends',
    'Rental income',
    'Cashback',
    'Refunds',
    'Other income',
    'Card payment',
    'Loan prepayment',
    'EMI',
    'Investment',
    'Rent',
    'Insurance',
];

/* names of the visible categories and of tags the engine relies on are taken; harmless detail tags (Groceries, Fuel, Travel…) can become your own category */
function catNameErr(n, except) {
    n = (n || '').trim();
    if (!n) return 'Give the category a name.';
    if (n.length > 20) return 'Keep the name to 20 letters or fewer.';
    const low = n.toLowerCase();
    const vis = [...MAINCATS].find((x) => x.toLowerCase() == low && x != except);
    if (vis) return '“' + vis + '” is already a category.';
    const pr = [...CAT_PROTECTED, ...Object.values(CANONICAL_MAIN_CATEGORY)].find(
        (x) => x.toLowerCase() == low,
    );
    return pr ? '“' + pr + '” is used by Finora itself. Try a different name.' : '';
}

/** One icon choice in the category form; the current icon starts selected. */
function catIconChip(n, c) {
    return [
        `<button type="button" class="chip ${n == c.icon ? 'on' : ''}" data-i="${n}" aria-label="${n}" style="padding:9px 11px">`,
        iconSvg(n),
        `</button>`,
    ].join('');
}

/** One colour choice (a round swatch) in the category form; the current colour starts selected. */
function catColourChip(x, c) {
    const border = x == c.color ? 'var(--ink)' : 'transparent';
    return [
        `<button type="button" class="chip ${x == c.color ? 'on' : ''}" data-c="${x}" aria-label="Colour" `,
        [
            `style="width:36px;height:36px;padding:0;border-radius:18px;background:${x};border:3px solid ${border}">`,
            `</button>`,
        ].join(''),
    ].join('');
}

/** Sheet body for adding or editing a category: name, icon chips, colour chips and (when editing) a delete button. */
function catFormBody(c, isNew) {
    const remove = isNew
        ? ''
        : '<button type="button" class="btn plain" data-x="del" style="color:var(--neg);margin-top:14px">Delete this category</button>';
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Name</span>`,
            `<input id="cn" maxlength="20" placeholder="Pets, Gifts, Trips" value="${escapeHtml(c.name)}">`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="sh">Icon</div>`,
            `<div class="chips" id="cic" style="flex-wrap:wrap;margin:0 0 6px">${CATICONS.map((n) => catIconChip(n, c)).join('')}</div>`,
        ].join(''),
        [
            `<div class="sh">Colour</div>`,
            `<div class="chips" id="cco" style="flex-wrap:wrap;margin:0">${CATCOLS.map((x) => catColourChip(x, c)).join('')}</div>`,
            `${remove}`,
        ].join(''),
    ].join('');
}

/** Makes the chips under `sel` single-choice: tapping one marks it (and outlines a colour swatch) and clears the rest. */
function catPickChips(sheetBody, sel, key) {
    sheetBody.querySelector(sel).addEventListener('click', (event) => {
        const b = event.target.closest('button[' + key + ']');
        if (!b) return;
        sheetBody.querySelectorAll(sel + ' button').forEach((x) => {
            x.classList.toggle('on', x == b);
            if (key === 'data-c') x.style.borderColor = x == b ? 'var(--ink)' : 'transparent';
        });
    });
}

/** Wires the "Delete this category" button: confirm, then delete and close the sheet. */
function catWireDelete(sheetBody, c, done) {
    const d = sheetBody.querySelector('[data-x=del]');
    if (d)
        d.onclick = async () => {
            const n = appState.txns.filter((transaction) => transaction.cat == c.name).length;
            if (
                await confirmDialog(
                    'Delete “' + c.name + '”?',
                    (n ? n + ' transaction' + (n > 1 ? 's' : '') + ' will move to Other. ' : '') +
                        'Budgets for it are removed. This can’t be undone.',
                    'Delete',
                    true,
                )
            ) {
                deleteCategory(c.name);
                closeSheet();
                done && done();
            }
        };
}

/** Moves everything that uses the category `from` (transactions, budgets, rules, recurring items, learned picks) to `to`. */
function catRenameEverywhere(from, to) {
    appState.txns.forEach((transaction) => {
        if (transaction.cat == from) transaction.cat = to;
    });
    (appState.budgets || []).forEach((budget) => {
        if (budget.cat == from) budget.cat = to;
    });
    (appState.rules || []).forEach((rule) => {
        if (rule.cat == from) rule.cat = to;
    });
    (appState.recurring || []).forEach((recurringItem) => {
        if (recurringItem.cat == from) recurringItem.cat = to;
    });
    Object.keys(appState.learn || {}).forEach((k) => {
        if (appState.learn[k] == from) appState.learn[k] = to;
    });
    delete CATS[from];
}

/** Saves the edits to an existing category (renaming it everywhere if the name changed). */
function catSaveEdit(c, name, icn, col) {
    const o = appState.catsX.find((x) => x.name == c.name);
    if (!o) return;
    if (name != c.name) catRenameEverywhere(c.name, name);
    o.name = name;
    o.icon = icn;
    o.color = col;
    logAudit('Edited category', name);
}

/** The chosen icon / colour in the form, or the category's current one if none is marked. */
function catPicked(sheetBody, sel, key, fallback) {
    return (sheetBody.querySelector(sel) || { dataset: { [key]: fallback } }).dataset[key];
}

function catForm(c, done) {
    const isNew = !c;
    c = c || { name: '', icon: CATICONS[0], color: CATCOLS[0] };
    sheet({
        title: isNew ? 'New category' : 'Edit category',
        ok: isNew ? 'Add category' : 'Save',
        body: catFormBody(c, isNew),
        mount(sheetBody) {
            catPickChips(sheetBody, '#cic', 'data-i');
            catPickChips(sheetBody, '#cco', 'data-c');
            catWireDelete(sheetBody, c, done);
        },
        onOk(sheetBody) {
            const name = fieldValue(sheetBody, '#cn').trim();
            const er = catNameErr(name, isNew ? '' : c.name);
            if (er) return showFormError(sheetBody, er);
            const icn = catPicked(sheetBody, '#cic .on', 'i', c.icon);
            const col = catPicked(sheetBody, '#cco .on', 'c', c.color);
            appState.catsX = appState.catsX || [];
            if (isNew) {
                appState.catsX.push({ name, icon: icn, color: col });
                logAudit('Added category', name);
            } else catSaveEdit(c, name, icn, col);
            syncCats();
            saveState();
            done && done(name);
        },
    });
}

function deleteCategory(name) {
    if (!MAINMAP[name])
        appState.txns.forEach((transaction) => {
            if (transaction.cat == name) transaction.cat = 'Miscellaneous';
        });
    appState.budgets = (appState.budgets || []).filter((budget) => budget.cat != name);
    (appState.rules || []).forEach((rule) => {
        if (rule.cat == name) rule.cat = 'Miscellaneous';
    });
    (appState.recurring || []).forEach((recurringItem) => {
        if (recurringItem.cat == name) recurringItem.cat = 'Miscellaneous';
    });
    Object.keys(appState.learn || {}).forEach((k) => {
        if (appState.learn[k] == name) delete appState.learn[k];
    });
    appState.catsX = (appState.catsX || []).filter((c) => c.name != name);
    delete CATS[name];
    logAudit('Deleted category', name);
    syncCats();
    saveState();
}

const newCatSheet = (cb) => catForm(null, cb);

/** One row of the categories list: icon, name, how many transactions use it; tapping edits it. */
function catRow(c) {
    return [
        [
            `<div class="li tap" data-act="catEdit" data-n="${escapeHtml(c.name)}">`,
            `<span class="ib" style="background:color-mix(in srgb,${c.color} 16%,transparent);color:${c.color}">`,
            iconSvg(c.icon),
            `</span>`,
        ].join(''),
        [
            `<div class="mid">`,
            `<div class="t1">${escapeHtml(c.name)}</div>`,
            `<div class="t2">`,
            `${appState.txns.filter((transaction) => transaction.cat == c.name).length} transactions</div>`,
            `</div>`,
            iconSvg('chevron-right', 'chev'),
            `</div>`,
        ].join(''),
    ].join('');
}

/** The list of the owner's categories (or an empty state) and the "New category" button. */
function catsBody() {
    const rows = (appState.catsX || []).map(catRow).join('');
    const none = emptyView(
        'tag',
        'No categories of your own yet',
        'Add one here, or choose “New category” when you add a transaction.',
    );
    return [
        `<div class="list">${rows || none}</div>`,
        `<button class="btn" data-act="catAdd" style="margin-top:14px">`,
        `${iconSvg('plus')} New category</button>`,
    ].join('');
}

screens.cats = () => ({
    title: 'My categories',
    sub: 'Your own spending categories. They appear everywhere: add transaction, filters, budgets and analytics.',
    body: catsBody(),
});

actions.catAdd = () => catForm(null, () => rerender());

actions.catEdit = (dataset) => {
    const c = (appState.catsX || []).find((x) => x.name == dataset.n);
    if (c) catForm(c, () => rerender());
};
