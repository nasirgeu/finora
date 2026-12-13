/**
 * My categories
 *
 * Create, rename and delete user-made categories.
 */

// My categories: user-made expense categories (S.catsX) shown in every category list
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
  const vis = [...MAINCATS].find(x => x.toLowerCase() == low && x != except);
  if (vis) return '“' + vis + '” is already a category.';
  const pr = [...CAT_PROTECTED, ...Object.values(CANON)].find(x => x.toLowerCase() == low);
  return pr ? '“' + pr + '” is used by Finora itself. Try a different name.' : '';
}

/** One icon choice in the category form; the current icon starts selected. */
function catIconChip(n, c) {
  return [
    `<button type="button" class="chip ${n == c.icon ? 'on' : ''}" data-i="${n}" aria-label="${n}" style="padding:9px 11px">`,
    ic(n),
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
      `<input id="cn" maxlength="20" placeholder="Pets, Gifts, Trips" value="${esc(c.name)}">`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="sh">Icon</div>`,
      `<div class="chips" id="cic" style="flex-wrap:wrap;margin:0 0 6px">${CATICONS.map(n => catIconChip(n, c)).join('')}</div>`,
    ].join(''),
    [
      `<div class="sh">Colour</div>`,
      `<div class="chips" id="cco" style="flex-wrap:wrap;margin:0">${CATCOLS.map(x => catColourChip(x, c)).join('')}</div>`,
      `${remove}`,
    ].join(''),
  ].join('');
}

/** Makes the chips under `sel` single-choice: tapping one marks it (and outlines a colour swatch) and clears the rest. */
function catPickChips(sb, sel, key) {
  sb.querySelector(sel).addEventListener('click', e => {
    const b = e.target.closest('button[' + key + ']');
    if (!b) return;
    sb.querySelectorAll(sel + ' button').forEach(x => {
      x.classList.toggle('on', x == b);
      if (key == 'data-c') x.style.borderColor = x == b ? 'var(--ink)' : 'transparent';
    });
  });
}

/** Wires the "Delete this category" button: confirm, then delete and close the sheet. */
function catWireDelete(sb, c, done) {
  const d = sb.querySelector('[data-x=del]');
  if (d)
    d.onclick = async () => {
      const n = S.txns.filter(t => t.cat == c.name).length;
      if (
        await ask(
          'Delete “' + c.name + '”?',
          (n ? n + ' transaction' + (n > 1 ? 's' : '') + ' will move to Other. ' : '') +
            'Budgets for it are removed. This can’t be undone.',
          'Delete',
          true
        )
      ) {
        delCat(c.name);
        closeSheet();
        done && done();
      }
    };
}

/** Moves everything that uses the category `from` (transactions, budgets, rules, recurring items, learned picks) to `to`. */
function catRenameEverywhere(from, to) {
  S.txns.forEach(t => {
    if (t.cat == from) t.cat = to;
  });
  (S.budgets || []).forEach(b => {
    if (b.cat == from) b.cat = to;
  });
  (S.rules || []).forEach(r => {
    if (r.cat == from) r.cat = to;
  });
  (S.recurring || []).forEach(r => {
    if (r.cat == from) r.cat = to;
  });
  Object.keys(S.learn || {}).forEach(k => {
    if (S.learn[k] == from) S.learn[k] = to;
  });
  delete CATS[from];
}

/** Saves the edits to an existing category (renaming it everywhere if the name changed). */
function catSaveEdit(c, name, icn, col) {
  const o = S.catsX.find(x => x.name == c.name);
  if (!o) return;
  if (name != c.name) catRenameEverywhere(c.name, name);
  o.name = name;
  o.icon = icn;
  o.color = col;
  audit('Edited category', name);
}

/** The chosen icon / colour in the form, or the category's current one if none is marked. */
function catPicked(sb, sel, key, fallback) {
  return (sb.querySelector(sel) || { dataset: { [key]: fallback } }).dataset[key];
}

function catForm(c, done) {
  const isNew = !c;
  c = c || { name: '', icon: CATICONS[0], color: CATCOLS[0] };
  sheet({
    title: isNew ? 'New category' : 'Edit category',
    ok: isNew ? 'Add category' : 'Save',
    body: catFormBody(c, isNew),
    mount(sb) {
      catPickChips(sb, '#cic', 'data-i');
      catPickChips(sb, '#cco', 'data-c');
      catWireDelete(sb, c, done);
    },
    onOk(sb) {
      const name = fv(sb, '#cn').trim();
      const er = catNameErr(name, isNew ? '' : c.name);
      if (er) return ferr(sb, er);
      const icn = catPicked(sb, '#cic .on', 'i', c.icon);
      const col = catPicked(sb, '#cco .on', 'c', c.color);
      S.catsX = S.catsX || [];
      if (isNew) {
        S.catsX.push({ name, icon: icn, color: col });
        audit('Added category', name);
      } else catSaveEdit(c, name, icn, col);
      syncCats();
      save();
      done && done(name);
    },
  });
}

function delCat(name) {
  if (!MAINMAP[name])
    S.txns.forEach(t => {
      if (t.cat == name) t.cat = 'Miscellaneous';
    });
  S.budgets = (S.budgets || []).filter(b => b.cat != name);
  (S.rules || []).forEach(r => {
    if (r.cat == name) r.cat = 'Miscellaneous';
  });
  (S.recurring || []).forEach(r => {
    if (r.cat == name) r.cat = 'Miscellaneous';
  });
  Object.keys(S.learn || {}).forEach(k => {
    if (S.learn[k] == name) delete S.learn[k];
  });
  S.catsX = (S.catsX || []).filter(c => c.name != name);
  delete CATS[name];
  audit('Deleted category', name);
  syncCats();
  save();
}

const newCatSheet = cb => catForm(null, cb);

/** One row of the categories list: icon, name, how many transactions use it; tapping edits it. */
function catRow(c) {
  return [
    [
      `<div class="li tap" data-act="catEdit" data-n="${esc(c.name)}">`,
      `<span class="ib" style="background:color-mix(in srgb,${c.color} 16%,transparent);color:${c.color}">`,
      ic(c.icon),
      `</span>`,
    ].join(''),
    [
      `<div class="mid">`,
      `<div class="t1">${esc(c.name)}</div>`,
      `<div class="t2">`,
      `${S.txns.filter(t => t.cat == c.name).length} transactions</div>`,
      `</div>`,
      ic('chevron-right', 'chev'),
      `</div>`,
    ].join(''),
  ].join('');
}

/** The list of the owner's categories (or an empty state) and the "New category" button. */
function catsBody() {
  const rows = (S.catsX || []).map(catRow).join('');
  const none = empty(
    'tag',
    'No categories of your own yet',
    'Add one here, or choose “New category” when you add a transaction.'
  );
  return [
    `<div class="list">${rows || none}</div>`,
    `<button class="btn" data-act="catAdd" style="margin-top:14px">`,
    `${ic('plus')} New category</button>`,
  ].join('');
}

SC.cats = () => ({
  title: 'My categories',
  sub: 'Your own spending categories. They appear everywhere: add transaction, filters, budgets and analytics.',
  body: catsBody(),
});

A.catAdd = () => catForm(null, () => rr());

A.catEdit = d => {
  const c = (S.catsX || []).find(x => x.name == d.n);
  if (c) catForm(c, () => rr());
};
