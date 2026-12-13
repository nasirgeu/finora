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

function bulkApply(label, fn) {
  if (!SEL.size) {
    toast('Select some transactions first', null, 'info');
    return false;
  }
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

A.bulkCat = () => {
  if (!SEL.size) {
    toast('Select some transactions first', null, 'info');
    return;
  }
  sheet({
    title: 'Change category',
    ok: 'Apply',
    body: [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Category</span>`,
      `<select id="bkc">`,
      [...EXPCATS, 'Income'].map(c => `<option>${c}</option>`).join(''),
      `</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
      `<p class="hint">Applies to ${SEL.size} selected transactions. You can undo.</p>`,
    ].join(''),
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
  if (!SEL.size) {
    toast('Select some transactions first', null, 'info');
    return;
  }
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

A.bulkMeth = () => {
  if (!SEL.size) {
    toast('Select some transactions first', null, 'info');
    return;
  }
  sheet({
    title: 'Change payment method',
    ok: 'Apply',
    body: [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Paid with</span>`,
      `<select id="bkm">`,
      METHODS.map(m => `<option>${m}</option>`).join(''),
      `</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
    onOk(sb) {
      const m = fv(sb, '#bkm');
      bulkApply('Method → ' + m, t => {
        t.method = m;
      });
    },
  });
};

A.bulkDel = async () => {
  if (!SEL.size) {
    toast('Select some transactions first', null, 'info');
    return;
  }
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
