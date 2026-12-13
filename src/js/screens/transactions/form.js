/**
 * Add / edit transaction
 *
 * The single form used for every manual entry.
 */

A.add = () => txForm();

function acctOpts(sel, inclInv) {
  const o = [
    ...S.accounts.map(a => [a.id, a.name]),
    ...S.cards.map(c => [c.id, c.name + ' (card)']),
  ];
  if (inclInv) {
    fundsVis(String(sel || '').startsWith('mf:') ? sel.slice(3) : '').forEach(f =>
      o.push(['mf:' + f.id, f.name])
    );
    o.push(['ppf', 'PPF']);
    S.fds.forEach(f => o.push(['fd:' + f.id, f.bank + ' FD']));
    S.gold.forEach(g => o.push(['gold:' + g.id, 'Gold · ' + g.type]));
  }
  return o
    .map(([v, l]) => `<option value="${v}" ${v == sel ? 'selected' : ''}>${esc(l)}</option>`)
    .join('');
}

function catOpts(type, sel) {
  const l = type == 'income' ? INCCATS : type == 'transfer' ? TRCATS : EXPCATS;
  const cur = type == 'expense' ? mainOf(sel) : sel;
  return (
    l
      .map(
        c =>
          `<option ${c == cur || (type == 'income' && c == 'Income') ? 'selected' : ''}>${esc(c)}</option>`
      )
      .join('') + (type == 'expense' ? '<option value="__new">＋ New category…</option>' : '')
  );
}

function newTxDraft() {
  return {
    type: 'expense',
    amt: '',
    mer: '',
    cat: 'Food',
    acct: defAcct(),
    method: 'UPI',
    date: TD,
    time: new Date().toTimeString().slice(0, 5),
    tags: [],
    note: '',
    to: '',
  };
}

// Opens the add/edit sheet. `t` is the transaction being edited (or a prefilled draft); omit it to add.
// The sheet's state lives in `form`: the transaction, whether it is new, the chosen type, and
// whether the user picked the category by hand (so typing a title stops auto-suggesting one).
function txForm(t, label) {
  const isNew = !t || !t.id;
  const draft = t || newTxDraft();
  const form = { t: draft, isNew, type: draft.type, catTouched: !isNew };
  sheet({
    title: label || (isNew ? 'Add transaction' : 'Edit transaction'),
    ok: 'Save',
    full: true,
    body: txFormBody(form),
    mount: sb => mountTxForm(sb, form),
    onOk: sb => submitTxForm(sb, form),
  });
}

// ---- Layout ----

function txFormBody({ t, isNew, type }) {
  return [
    `<div class="seg" id="tt">`,
    [
      ['expense', 'Expense'],
      ['income', 'Income'],
      ['transfer', 'Transfer'],
    ]
      .map(
        ([v, l]) =>
          `<button type="button" data-tv="${v}" class="${v == type ? 'on' : ''}">${l}</button>`
      )
      .join(''),
    `</div>\n <div style="text-align:center;margin:6px 0 14px">`,
    `<input class="amtin num" id="fa" type="number" inputmode="decimal" min="0" step="0.01" placeholder="₹0" value="${t.amt || ''}" aria-label="Amount" autofocus>`,
    `</div>`,
    `<div class="err" style="display:none">`,
    `</div>\n <div class="form">`,
    `<div class="fl">`,
    `<label>`,
    `<span>Title</span>`,
    `<input id="fm" placeholder="Swiggy, Rent, Salary" value="${esc(t.mer)}" maxlength="60">`,
    `</label>`,
    `<label>`,
    `<span>Category</span>`,
    `<select id="fc">${catOpts(type, t.cat)}</select>`,
    `</label>`,
    `<div class="hint" id="fsug" style="margin:0;padding:0 14px 8px">`,
    `</div>`,
    `</div>\n <div class="fl">`,
    `<label>`,
    `<span id="fal">${type == 'transfer' ? 'From' : 'Account'}</span>`,
    `<select id="fac">${acctOpts(t.acct)}</select>`,
    `</label>`,
    `<label id="ftol" style="${type == 'transfer' ? '' : 'display:none'}">`,
    `<span>To</span>`,
    `<select id="fto">`,
    `<option value="">Choose</option>`,
    acctOpts(t.to, true),
    `</select>`,
    `</label>`,
    `<label>`,
    `<span>Paid with</span>`,
    `<select id="fme">`,
    METHODS.map(m => `<option ${m == t.method ? 'selected' : ''}>${m}</option>`).join(''),
    `</select>`,
    `</label>`,
    `</div>\n <div class="fl">`,
    `<label>`,
    `<span>Date</span>`,
    `<input id="fd" type="date" value="${t.date}" max="${addD(TD, 365)}">`,
    `</label>`,
    `<label>`,
    `<span>Time</span>`,
    `<input id="fti" type="time" value="${t.time}">`,
    `</label>`,
    `</div>\n `,
    isNew
      ? [
          `<div id="fotw">`,
          `<div class="fl">`,
          `<label>`,
          `<span>One-time purchase</span>`,
          `<span class="grow">`,
          `</span>`,
          `<span class="tg">`,
          `<input type="checkbox" id="fot">`,
          `<i>`,
          `</i>`,
          `</span>`,
          `</label>`,
          `</div>`,
          `<p class="hint"`,
          ` style="margin:6px 4px 0">Bike, phone… kept out of monthly spending and added as an asset.</p>`,
          `</div>`,
        ].join('')
      : '',
    isNew && !t.noRepeat
      ? [
          `<div class="fl">`,
          `<label>`,
          `<span>Repeats</span>`,
          `<select id="frp">`,
          ['Never', 'Monthly', 'Quarterly', 'Yearly'].map(x => `<option>${x}</option>`).join(''),
          `</select>`,
          `</label>`,
          `</div>`,
        ].join('')
      : '',
    `<div class="fl">`,
    `<label>`,
    `<span>Tags</span>`,
    `<input id="ftg" placeholder="family, trip" value="${esc((t.tags || []).join(', '))}">`,
    `</label>`,
    `<label style="align-items:flex-start">`,
    `<span style="padding-top:13px">Note</span>`,
    `<textarea id="fn" placeholder="Optional">${esc(t.note)}</textarea>`,
    `</label>`,
    `</div>`,
    `</div>\n `,
    t.receipt ? `<div class="note">${ic('paperclip')}<div>Receipt attached</div></div>` : '',
  ].join('');
}

// ---- Behaviour ----

function mountTxForm(sb, form) {
  bindTypeSwitch(sb, form);
  bindCategoryPicker(sb, form);
  bindTitleSuggestion(sb, form);
  bindAccountMethod(sb);
  sb.querySelector('#fa').addEventListener('input', () => ferr(sb, ''));
}

function bindTypeSwitch(sb, form) {
  const tt = sb.querySelector('#tt');
  tt.addEventListener('click', e => {
    const b = e.target.closest('[data-tv]');
    if (!b) return;
    const type = b.dataset.tv;
    form.type = type;
    tt.querySelectorAll('button').forEach(x => x.classList.toggle('on', x == b));
    sb.querySelector('#fc').innerHTML = catOpts(
      type,
      type == 'income' ? 'Income' : type == 'transfer' ? 'Transfer' : 'Food'
    );
    sb.querySelector('#ftol').style.display = type == 'transfer' ? '' : 'none';
    sb.querySelector('#fal').textContent = type == 'transfer' ? 'From' : 'Account';
    form.catTouched = false;
  });
}

function bindCategoryPicker(sb, form) {
  let lastCat = sb.querySelector('#fc').value;
  sb.querySelector('#fc').addEventListener('change', e => {
    const el = e.target;
    if (el.value == '__new') {
      el.value = lastCat;
      newCatSheet(name => {
        el.innerHTML = catOpts('expense', name);
        el.value = name;
        lastCat = name;
        form.catTouched = true;
        delete el.dataset.eng;
        sb.querySelector('#fsug').textContent = '';
      });
      return;
    }
    lastCat = el.value;
    form.catTouched = true;
    delete el.dataset.eng;
  });
}

// While typing a title, suggest a category until the user picks one themselves.
function bindTitleSuggestion(sb, form) {
  sb.querySelector('#fm').addEventListener('input', e => {
    const { type } = form;
    if (form.catTouched || type == 'transfer') return;
    const s = suggestCat(e.target.value, type);
    if (e.target.value.length > 2 && !s.review) {
      const sel = sb.querySelector('#fc');
      const sm = type == 'income' ? 'Income' : mainOf(s.cat);
      if ([...sel.options].some(o => o.value == sm)) {
        sel.value = sm;
        sel.dataset.eng = s.cat;
        sb.querySelector('#fsug').textContent = 'Suggested ' + sm + ' · ' + s.by;
      }
    } else sb.querySelector('#fsug').textContent = '';
  });
}

// Picking a card or cash account sets the matching payment method.
function bindAccountMethod(sb) {
  sb.querySelector('#fac').addEventListener('change', e => {
    const isCard = S.cards.some(x => x.id == e.target.value);
    if (isCard) sb.querySelector('#fme').value = 'Credit card';
    else if (e.target.value == 'cash') sb.querySelector('#fme').value = 'Cash';
  });
}

// ---- Saving ----

// Returns false to keep the sheet open (errors, and the add flow which closes it itself).
function submitTxForm(sb, form) {
  const entry = readTxForm(sb, form);
  if (entry.error) return ferr(sb, entry.error);
  rememberCategoryChoice(entry.o, form);
  if (form.isNew) {
    addTransaction(sb, form, entry);
    return false;
  }
  saveEditedTransaction(form.t, entry.o);
}

// Reads and validates the fields. Returns { error } or { o, amt, mer, date, acct }.
function readTxForm(sb, { t, type }) {
  const raw = fv(sb, '#fa');
  const ae = amtErr(raw, 'Amount');
  if (ae) return { error: ae };
  const amt = Math.round(parseFloat(raw));
  if (amt < 1) return { error: 'Amount must be at least ₹1.' };
  const mer = fv(sb, '#fm');
  const date = fv(sb, '#fd');
  if (!mer) return { error: 'Add a title, like the merchant name.' };
  if (!validDate(date)) return { error: 'Choose a valid date.' };
  const to = fv(sb, '#fto');
  const acct = fv(sb, '#fac');
  if (type == 'transfer' && (!to || to == acct))
    return { error: 'Choose a different account to transfer to.' };
  const pk = fv(sb, '#fc');
  if (pk == '__new') return { error: 'Choose a category.' };
  const eng = sb.querySelector('#fc').dataset.eng || t.cat;
  const o = {
    type,
    amt,
    mer,
    cat: catFromPick(type, pk, eng),
    sub: t.sub || '',
    acct,
    to: type == 'transfer' ? to : '',
    method: fv(sb, '#fme'),
    date,
    time: fv(sb, '#fti') || '12:00',
    tags: fv(sb, '#ftg')
      .split(',')
      .map(x => x.trim().replace(/^#/, ''))
      .filter(Boolean),
    note: fv(sb, '#fn'),
  };
  return { o, amt, mer, date, acct };
}

// A hand-picked category is remembered for this merchant next time (see suggestCat).
function rememberCategoryChoice(o, form) {
  if (form.catTouched && form.type != 'transfer') {
    S.learn = S.learn || {};
    S.learn[normMer(o.mer)] = { cat: o.cat, at: TD };
  }
}

// "One-time purchase" (a bike, a phone) is kept out of spending and added as an asset instead.
function convertToOneTimePurchase(sb, form, entry) {
  const { o, amt, mer, date } = entry;
  const asked = sb.querySelector('#fot') && sb.querySelector('#fot').checked;
  if (!(form.type == 'expense' && asked)) return;
  const id = uid('oa');
  S.otherAssets.push({ id, type: 'Other', name: mer, val: amt, cost: amt, inv: false, date });
  o.type = 'transfer';
  o.cat = 'Transfer';
  o.to = 'oa:' + id;
  o.sub = '';
  audit('Added one-time purchase', mer + ' ' + amt);
}

const DUPLICATE_SOURCE_LABELS = {
  import: 'a statement import',
  sms: 'a bank SMS',
  manual: 'a manual entry',
  recurring: 'a recurring payment',
  demo: 'your data',
};

const DUPLICATE_LEVEL_HINTS = {
  exact: 'It has the same reference number.',
  likely: 'Same account, date, amount and similar caption.',
  possible: 'Same amount within 2 days.',
};

function addTransaction(sb, form, entry) {
  const { t, type } = form;
  convertToOneTimePurchase(sb, form, entry);
  const { o, amt, mer, date, acct } = entry;
  const n = {
    id: uid('t'),
    ...o,
    ref: t.ref || '',
    src: t.src && t.src != 'demo' ? t.src : 'manual',
    receipt: t.receipt || '',
    loan: '',
    rec: t.rec || '',
    recId: t.recId || '',
  };
  n.fp = fpOf(n);
  const dupe =
    findDup({ type, amt, date, acct, to: o.to, mer, ref: t.ref || '' }) ||
    (S.txns.find(x => x.fp == n.fp) ? { lvl: 'likely', tx: S.txns.find(x => x.fp == n.fp) } : null);
  const repeat = fv(sb, '#frp');
  const commit = () => commitNewTransaction(n, form, entry, repeat);
  if (dupe) askBeforeSavingDuplicate(dupe).then(ok => ok && commit());
  else commit();
}

function askBeforeSavingDuplicate(dupe) {
  const x = dupe.tx;
  const source = DUPLICATE_SOURCE_LABELS[x.src] || 'your data';
  return ask(
    dupe.lvl == 'possible' ? 'Looks similar to an existing record' : 'Possible duplicate',
    `${esc(x.mer)} · ${M(x.amt, { show: true })} · ${dlab(x.date)} · ${esc(acctName(x.acct))} already exists (from ${source}). ${DUPLICATE_LEVEL_HINTS[dupe.lvl]} Save anyway?`,
    'Save anyway'
  );
}

function commitNewTransaction(n, form, entry, repeat) {
  const { t, type } = form;
  const { o, amt, mer } = entry;
  if (
    repeat &&
    repeat != 'Never' &&
    type != 'transfer' &&
    !S.recurring.some(r => normMer(r.name) == normMer(mer))
  ) {
    scheduleRecurring(o, entry, repeat, type);
  }
  S.txns.unshift(n);
  S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  audit('Added transaction', n.mer + ' ' + n.amt);
  save();
  closeSheet();
  rr();
  toast(
    (type == 'income' ? 'Income' : type == 'transfer' ? 'Transfer' : 'Expense') +
      ' saved · ' +
      M(amt, { show: true }),
    () => {
      S.txns = S.txns.filter(x => x != n);
      save();
      rr();
    }
  );
  budgetAlert(n);
  if (t.onSaved) t.onSaved(n);
}

// "Repeats" on a new entry also creates the recurring payment (or income) for it.
function scheduleRecurring(o, { amt, mer, date }, repeat, type) {
  S.recurring.push({
    id: uid('r'),
    name: mer,
    cat: o.cat,
    sub: o.sub,
    amt,
    day: +date.slice(8),
    method: o.method,
    acct: o.acct,
    freq: repeat,
    type,
    startM: mkOf(date),
    key: '',
  });
  setTimeout(
    () =>
      toast(
        'Also scheduled as a ' +
          repeat.toLowerCase() +
          ' ' +
          (type == 'income' ? 'income' : 'payment'),
        null,
        'repeat'
      ),
    2700
  );
}

function saveEditedTransaction(t, o) {
  const x = byId(S.txns, t.id);
  Object.assign(x, o);
  x.fp = x.ref ? 'ref:' + x.ref : fpOf(x);
  S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  audit('Edited transaction', x.mer + ' ' + x.amt);
  save();
  rr();
  toast('Changes saved');
}

function budgetAlert(t) {
  if (t.type != 'expense') return;
  const b = S.budgets.find(x => x.cat == mainOf(t.cat));
  if (!b) return;
  const bi = budInfo(b);
  const th = [
    [100, 'exceeded'],
    [95, '95% used'],
    [85, '85% used'],
    [70, '70% used'],
  ].find(([p]) => bi.pct >= p);
  if (th)
    setTimeout(() => toast(`${b.cat} budget ${th[1]} · ${M(bi.left)} left`, null, 'gauge'), 2700);
}
