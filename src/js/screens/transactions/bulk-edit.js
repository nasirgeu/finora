/**
 * Bulk edit
 *
 * Select several transactions to recategorise, tag, change method or delete.
 */

A.selMode = () => {
  SELM = !SELM;
  SEL.clear();
  rr();
};

A.txSel = d => {
  SEL.has(d.id) ? SEL.delete(d.id) : SEL.add(d.id);
  rr();
};

A.selAll = () => {
  txFilter()
    .slice(0, TXF.lim)
    .forEach(t => SEL.add(t.id));
  rr();
};

A.selNone = () => {
  SEL.clear();
  rr();
};

/** True when something is selected; otherwise shows a hint and returns false. */
function hasSelection() {
  if (SEL.size) return true;
  toast('Select some transactions first', null, 'info');
  return false;
}

function bulkApply(label, fn) {
  if (!hasSelection()) return false;
  const ids = [...SEL];
  const snap = ids
    .map(id => {
      const t = byId(S.txns, id);
      return t ? JSON.parse(JSON.stringify(t)) : null;
    })
    .filter(Boolean);
  ids.forEach(id => {
    const t = byId(S.txns, id);
    if (t) fn(t);
  });
  audit('Bulk edit', label + ' · ' + ids.length + ' transactions');
  save();
  SEL.clear();
  rr();
  toast(label + ' · ' + ids.length + ' updated', () => {
    snap.forEach(o => {
      const t = byId(S.txns, o.id);
      if (t) Object.assign(t, o);
    });
    save();
    rr();
  });
}

/** Sheet body for "Change category": a category picker and how many transactions it applies to. */
function bulkCatBody() {
  const options = [...EXPCATS, 'Income'].map(c => `<option>${c}</option>`).join('');
  return [
    [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Category</span>`,
      `<select id="bkc">${options}</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
    `<p class="hint">Applies to ${SEL.size} selected transactions. You can undo.</p>`,
  ].join('');
}

A.bulkCat = () => {
  if (!hasSelection()) return;
  sheet({
    title: 'Change category',
    ok: 'Apply',
    body: bulkCatBody(),
    onOk(sb) {
      const c = fv(sb, '#bkc');
      bulkApply('Category → ' + c, t => {
        t.cat = c;
        t.sub = autoSub(t.mer, c);
      });
    },
  });
};

A.bulkTag = () => {
  if (!hasSelection()) return;
  sheet({
    title: 'Add tag',
    ok: 'Apply',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<input class="inp box" id="bkt" placeholder="trip-goa" autofocus>`,
    ].join(''),
    onOk(sb) {
      const g = fv(sb, '#bkt').replace(/^#/, '');
      if (!g) return ferr(sb, 'Enter a tag.');
      bulkApply('Tag #' + g, t => {
        t.tags = [...new Set([...(t.tags || []), g])];
      });
    },
  });
};

/** Sheet body for "Change payment method": a picker of the payment methods. */
function bulkMethodBody() {
  const options = METHODS.map(m => `<option>${m}</option>`).join('');
  return [
    `<div class="form">`,
    `<div class="fl">`,
    `<label>`,
    `<span>Paid with</span>`,
    `<select id="bkm">${options}</select>`,
    `</label>`,
    `</div>`,
    `</div>`,
  ].join('');
}

A.bulkMeth = () => {
  if (!hasSelection()) return;
  sheet({
    title: 'Change payment method',
    ok: 'Apply',
    body: bulkMethodBody(),
    onOk(sb) {
      const m = fv(sb, '#bkm');
      bulkApply('Method → ' + m, t => {
        t.method = m;
      });
    },
  });
};

A.bulkDel = async () => {
  if (!hasSelection()) return;
  const ids = [...SEL];
  if (
    !(await ask(
      'Delete ' + ids.length + ' transactions?',
      'All totals, budgets and balances will update. You can undo right after.',
      'Delete',
      true
    ))
  )
    return;
  const rem = S.txns.filter(t => ids.includes(t.id));
  S.txns = S.txns.filter(t => !ids.includes(t.id));
  audit('Bulk delete', ids.length + ' transactions');
  save();
  SEL.clear();
  rr();
  toast(
    ids.length + ' deleted',
    () => {
      S.txns.push(...rem);
      S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      save();
      rr();
    },
    'trash-2'
  );
};
