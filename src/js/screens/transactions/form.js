/**
 * Add / edit transaction
 *
 * The single form used for every manual entry.
 */

A.add = () => txForm();

/** <option> list of accounts and cards (and, with `inclInv`, funds, PPF, FDs and gold) with `sel` picked. */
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

/** <option> list of categories for the transaction type, with `sel` picked. */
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

/** An empty expense, used when the form opens without a transaction. */
function blankTxDraft() {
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

const TX_TYPES = [
  ['expense', 'Expense'],
  ['income', 'Income'],
  ['transfer', 'Transfer'],
];

const TX_REPEATS = ['Never', 'Monthly', 'Quarterly', 'Yearly'];

/** Names for where a possible duplicate came from, used in the duplicate warning. */
const TX_DUP_SOURCES = {
  import: 'a statement import',
  sms: 'a bank SMS',
  manual: 'a manual entry',
  recurring: 'a recurring payment',
  demo: 'your data',
};

/** Expense / Income / Transfer switch at the top of the form. */
function txTypeSwitch(type) {
  const buttons = TX_TYPES.map(
    ([v, l]) =>
      `<button type="button" data-tv="${v}" class="${v == type ? 'on' : ''}">${l}</button>`
  ).join('');
  return `<div class="seg" id="tt">${buttons}</div>`;
}

/** Big amount input and the inline error line under it. */
function txAmountRow(t) {
  return [
    [
      `<div style="text-align:center;margin:6px 0 14px">`,
      `<input class="amtin num" id="fa" type="number" inputmode="decimal" min="0" step="0.01" placeholder="₹0" value="${t.amt || ''}" aria-label="Amount" autofocus>`,
      `</div>`,
    ].join(''),
    `<div class="err" style="display:none"></div>`,
  ].join('');
}

/** Title and category fields with the line that shows the suggested category. Opens the .form wrapper. */
function txTitleGroup(t, type) {
  return [
    [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Title</span>`,
      `<input id="fm" placeholder="Swiggy, Rent, Salary" value="${esc(t.mer)}" maxlength="60">`,
      `</label>`,
    ].join(''),
    `<label><span>Category</span><select id="fc">${catOpts(type, t.cat)}</select></label>`,
    `<div class="hint" id="fsug" style="margin:0;padding:0 14px 8px"></div></div>`,
  ].join('');
}

/** Account, "To" (transfers only) and payment-method fields. */
function txAccountGroup(t, type) {
  const methods = METHODS.map(m => `<option ${m == t.method ? 'selected' : ''}>${m}</option>`).join(
    ''
  );
  return [
    [
      `<div class="fl">`,
      `<label>`,
      `<span id="fal">${type == 'transfer' ? 'From' : 'Account'}</span>`,
      `<select id="fac">${acctOpts(t.acct)}</select>`,
      `</label>`,
    ].join(''),
    [
      `<label id="ftol" style="${type == 'transfer' ? '' : 'display:none'}">`,
      `<span>To</span>`,
      `<select id="fto">`,
      `<option value="">Choose</option>`,
      acctOpts(t.to, true),
      `</select>`,
      `</label>`,
    ].join(''),
    `<label><span>Paid with</span><select id="fme">${methods}</select></label></div>`,
  ].join('');
}

/** Date and time fields. */
function txDateGroup(t) {
  return [
    [
      `<div class="fl">`,
      `<label>`,
      `<span>Date</span>`,
      `<input id="fd" type="date" value="${t.date}" max="${addD(TD, 365)}">`,
      `</label>`,
    ].join(''),
    `<label><span>Time</span><input id="fti" type="time" value="${t.time}"></label></div>`,
  ].join('');
}

/** "One-time purchase" switch (new entries only). */
function txOneTimeSwitch() {
  return [
    [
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
    ].join(''),
    [
      `<p class="hint"`,
      ` style="margin:6px 4px 0">Bike, phone… kept out of monthly spending and added as an asset.</p>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** "Repeats" picker that also schedules a recurring payment (new entries only). */
function txRepeatPicker() {
  const options = TX_REPEATS.map(x => `<option>${x}</option>`).join('');
  return `<div class="fl"><label><span>Repeats</span><select id="frp">${options}</select></label></div>`;
}

/** Tags and note fields. */
function txTagsNote(t) {
  return [
    [
      `<div class="fl">`,
      `<label>`,
      `<span>Tags</span>`,
      `<input id="ftg" placeholder="family, trip" value="${esc((t.tags || []).join(', '))}">`,
      `</label>`,
    ].join(''),
    [
      `<label style="align-items:flex-start">`,
      `<span style="padding-top:13px">Note</span>`,
      `<textarea id="fn" placeholder="Optional">${esc(t.note)}</textarea>`,
      `</label>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** The optional rows (one-time, repeats), then tags and note; closes the .form wrapper. */
function txExtraGroup(t, isNew) {
  const oneTime = isNew ? txOneTimeSwitch() : '';
  const repeats = isNew && !t.noRepeat ? txRepeatPicker() : '';
  return oneTime + repeats + txTagsNote(t) + '</div>';
}

/** Note shown when the transaction already has a receipt photo. */
function txReceiptNote(t) {
  return t.receipt ? `<div class="note">${ic('paperclip')}<div>Receipt attached</div></div>` : '';
}

/** Sheet body of the transaction form. */
function txFormBody(t, isNew, type) {
  // The sections are joined with a newline and a space, exactly as the old single template did.
  return [
    txTypeSwitch(type),
    txAmountRow(t),
    txTitleGroup(t, type),
    txAccountGroup(t, type),
    txDateGroup(t),
    txExtraGroup(t, isNew),
    txReceiptNote(t),
  ].join('\n ');
}

/** Switching Expense / Income / Transfer reloads the categories and shows or hides "To". */
function txWireTypeSwitch(sb, state) {
  const tt = sb.querySelector('#tt');
  tt.addEventListener('click', e => {
    const b = e.target.closest('[data-tv]');
    if (!b) return;
    state.type = b.dataset.tv;
    tt.querySelectorAll('button').forEach(x => x.classList.toggle('on', x == b));
    sb.querySelector('#fc').innerHTML = catOpts(
      state.type,
      state.type == 'income' ? 'Income' : state.type == 'transfer' ? 'Transfer' : 'Food'
    );
    sb.querySelector('#ftol').style.display = state.type == 'transfer' ? '' : 'none';
    sb.querySelector('#fal').textContent = state.type == 'transfer' ? 'From' : 'Account';
    state.catTouched = false;
  });
}

/** Picking a category marks it as chosen by hand; "New category…" opens the category sheet. */
function txWireCategory(sb, state) {
  let lastCat = sb.querySelector('#fc').value;
  sb.querySelector('#fc').addEventListener('change', e => {
    const el = e.target;
    if (el.value == '__new') {
      el.value = lastCat;
      newCatSheet(name => {
        el.innerHTML = catOpts('expense', name);
        el.value = name;
        lastCat = name;
        state.catTouched = true;
        delete el.dataset.eng;
        sb.querySelector('#fsug').textContent = '';
      });
      return;
    }
    lastCat = el.value;
    state.catTouched = true;
    delete el.dataset.eng;
  });
}

/** Typing a title suggests a category until one has been picked by hand. */
function txWireTitleSuggestion(sb, state) {
  sb.querySelector('#fm').addEventListener('input', e => {
    if (state.catTouched || state.type == 'transfer') return;
    const s = suggestCat(e.target.value, state.type);
    if (e.target.value.length > 2 && !s.review) {
      const sel = sb.querySelector('#fc');
      const sm = state.type == 'income' ? 'Income' : mainOf(s.cat);
      if ([...sel.options].some(o => o.value == sm)) {
        sel.value = sm;
        sel.dataset.eng = s.cat;
        sb.querySelector('#fsug').textContent = 'Suggested ' + sm + ' · ' + s.by;
      }
    } else sb.querySelector('#fsug').textContent = '';
  });
}

/** Choosing a card or the cash account sets the matching payment method. */
function txWireAccountMethod(sb) {
  sb.querySelector('#fac').addEventListener('change', e => {
    const c = S.cards.some(x => x.id == e.target.value);
    if (c) sb.querySelector('#fme').value = 'Credit card';
    else if (e.target.value == 'cash') sb.querySelector('#fme').value = 'Cash';
  });
}

/** Typing in the amount clears any error message. */
function txWireAmountError(sb) {
  sb.querySelector('#fa').addEventListener('input', () => ferr(sb, ''));
}

/** Splits "family, #trip" into ['family', 'trip']. */
function txParseTags(text) {
  return text
    .split(',')
    .map(x => x.trim().replace(/^#/, ''))
    .filter(Boolean);
}

/**
 * Reads and checks the fields. Shows the first problem inline and returns false, or returns the
 * entered amount, title, date, accounts and picked category.
 */
function readTxInput(sb, type) {
  const raw = fv(sb, '#fa');
  const ae = amtErr(raw, 'Amount');
  if (ae) return ferr(sb, ae);
  const amt = Math.round(parseFloat(raw));
  if (amt < 1) return ferr(sb, 'Amount must be at least ₹1.');
  const mer = fv(sb, '#fm');
  const date = fv(sb, '#fd');
  if (!mer) return ferr(sb, 'Add a title, like the merchant name.');
  if (!validDate(date)) return ferr(sb, 'Choose a valid date.');
  const to = fv(sb, '#fto');
  const acct = fv(sb, '#fac');
  if (type == 'transfer' && (!to || to == acct))
    return ferr(sb, 'Choose a different account to transfer to.');
  const pk = fv(sb, '#fc');
  if (pk == '__new') return ferr(sb, 'Choose a category.');
  return { amt, mer, date, to, acct, pk };
}

/** The transaction fields entered in the form (without id, reference or source). */
function buildTxFields(sb, t, type, inp) {
  const eng = sb.querySelector('#fc').dataset.eng || t.cat;
  return {
    type,
    amt: inp.amt,
    mer: inp.mer,
    cat: catFromPick(type, inp.pk, eng),
    sub: t.sub || '',
    acct: inp.acct,
    to: type == 'transfer' ? inp.to : '',
    method: fv(sb, '#fme'),
    date: inp.date,
    time: fv(sb, '#fti') || '12:00',
    tags: txParseTags(fv(sb, '#ftg')),
    note: fv(sb, '#fn'),
  };
}

/** Remembers a hand-picked category for this merchant so the next one is categorised the same way. */
function learnTxCategory(o, state) {
  if (state.catTouched && state.type != 'transfer') {
    S.learn = S.learn || {};
    S.learn[normMer(o.mer)] = { cat: o.cat, at: TD };
  }
}

/** "One-time purchase": adds the amount as an asset and turns the entry into a transfer to it. */
function applyOneTimePurchase(o, inp) {
  const id = uid('oa');
  S.otherAssets.push({
    id,
    type: 'Other',
    name: inp.mer,
    val: inp.amt,
    cost: inp.amt,
    inv: false,
    date: inp.date,
  });
  o.type = 'transfer';
  o.cat = 'Transfer';
  o.to = 'oa:' + id;
  o.sub = '';
  audit('Added one-time purchase', inp.mer + ' ' + inp.amt);
}

/** The full record for a new transaction, with a fresh id and fingerprint. */
function newTxRecord(t, o) {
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
  return n;
}

/** An existing record that looks like this new entry ({lvl, tx}), or null. */
function findTxDuplicate(t, type, inp, o, n) {
  return (
    findDup({
      type,
      amt: inp.amt,
      date: inp.date,
      acct: inp.acct,
      to: o.to,
      mer: inp.mer,
      ref: t.ref || '',
    }) ||
    (S.txns.find(x => x.fp == n.fp) ? { lvl: 'likely', tx: S.txns.find(x => x.fp == n.fp) } : null)
  );
}

/** Message of the "possible duplicate" confirmation. */
function txDuplicateMessage(dupe) {
  const x = dupe.tx;
  const srcN = TX_DUP_SOURCES[x.src] || 'your data';
  const why =
    dupe.lvl == 'exact'
      ? 'It has the same reference number.'
      : dupe.lvl == 'likely'
        ? 'Same account, date, amount and similar caption.'
        : 'Same amount within 2 days.';
  return `${esc(x.mer)} · ${M(x.amt, { show: true })} · ${dlab(x.date)} · ${esc(acctName(x.acct))} already exists (from ${srcN}). ${why} Save anyway?`;
}

/** Also schedules the entry as a recurring payment or income when "Repeats" is set. */
function scheduleRepeat(rp, type, o, inp) {
  if (
    rp &&
    rp != 'Never' &&
    type != 'transfer' &&
    !S.recurring.some(r => normMer(r.name) == normMer(inp.mer))
  ) {
    S.recurring.push({
      id: uid('r'),
      name: inp.mer,
      cat: o.cat,
      sub: o.sub,
      amt: inp.amt,
      day: +inp.date.slice(8),
      method: o.method,
      acct: o.acct,
      freq: rp,
      type,
      startM: mkOf(inp.date),
      key: '',
    });
    setTimeout(
      () =>
        toast(
          'Also scheduled as a ' +
            rp.toLowerCase() +
            ' ' +
            (type == 'income' ? 'income' : 'payment'),
          null,
          'repeat'
        ),
      2700
    );
  }
}

/** Adds the new transaction to the ledger, closes the sheet and offers undo. */
function commitNewTx(rp, t, type, inp, o, n) {
  scheduleRepeat(rp, type, o, inp);
  S.txns.unshift(n);
  S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  audit('Added transaction', n.mer + ' ' + n.amt);
  save();
  closeSheet();
  rr();
  toast(
    (type == 'income' ? 'Income' : type == 'transfer' ? 'Transfer' : 'Expense') +
      ' saved · ' +
      M(inp.amt, { show: true }),
    () => {
      S.txns = S.txns.filter(x => x != n);
      save();
      rr();
    }
  );
  budgetAlert(n);
  if (t.onSaved) t.onSaved(n);
}

/** Saves a new entry, asking first when it looks like a duplicate of an existing one. */
function saveNewTx(sb, t, type, inp, o) {
  const n = newTxRecord(t, o);
  const dupe = findTxDuplicate(t, type, inp, o, n);
  const rp = fv(sb, '#frp');
  const commit = () => commitNewTx(rp, t, type, inp, o, n);
  if (dupe) {
    ask(
      dupe.lvl == 'possible' ? 'Looks similar to an existing record' : 'Possible duplicate',
      txDuplicateMessage(dupe),
      'Save anyway'
    ).then(ok => ok && commit());
    return;
  }
  commit();
}

/** Applies the form's fields to an existing transaction. */
function saveEditedTx(t, o) {
  const x = byId(S.txns, t.id);
  Object.assign(x, o);
  x.fp = x.ref ? 'ref:' + x.ref : fpOf(x);
  S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  audit('Edited transaction', x.mer + ' ' + x.amt);
  save();
  rr();
  toast('Changes saved');
}

/** True when the "One-time purchase" switch is on (it exists only on new entries). */
function isOneTimeChecked(sb) {
  return !!(sb.querySelector('#fot') && sb.querySelector('#fot').checked);
}

/** Validates the form and saves: a new entry (maybe after a duplicate warning) or an edit. */
function submitTxForm(sb, t, isNew, state) {
  const inp = readTxInput(sb, state.type);
  if (!inp) return false;
  const o = buildTxFields(sb, t, state.type, inp);
  learnTxCategory(o, state);
  if (isNew && state.type == 'expense' && isOneTimeChecked(sb)) applyOneTimePurchase(o, inp);
  if (isNew) {
    saveNewTx(sb, t, state.type, inp, o);
    return false;
  }
  saveEditedTx(t, o);
}

/**
 * Opens the add / edit transaction sheet. `t` is the transaction to edit; without an id it is a
 * new entry (prefilled when `t` has fields); `label` overrides the sheet title.
 */
function txForm(t, label) {
  const isNew = !t || !t.id;
  t = t || blankTxDraft();
  const state = { type: t.type, catTouched: !isNew };
  sheet({
    title: label || (isNew ? 'Add transaction' : 'Edit transaction'),
    ok: 'Save',
    full: true,
    body: txFormBody(t, isNew, state.type),
    mount(sb) {
      txWireTypeSwitch(sb, state);
      txWireCategory(sb, state);
      txWireTitleSuggestion(sb, state);
      txWireAccountMethod(sb);
      txWireAmountError(sb);
    },
    onOk(sb) {
      return submitTxForm(sb, t, isNew, state);
    },
  });
}

/** After saving an expense, warns (a moment later) when its category budget is nearly used up or exceeded. */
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
