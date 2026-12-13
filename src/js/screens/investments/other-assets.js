/**
 * Other assets and liabilities
 *
 * NPS, property and other manual items.
 */

A.addOther = () => {
  if (SHEETS.length) closeSheet();
  otherForm('asset');
};

function otherForm(kind, x) {
  const isNew = !x;
  const L = kind == 'asset' ? S.otherAssets : S.otherLiabs;
  x = x || {
    name: '',
    type: kind == 'asset' ? 'NPS' : 'Personal debt',
    val: '',
    cost: '',
    inv: kind == 'asset',
  };
  const types =
    kind == 'asset'
      ? ['NPS', 'Bonds', 'Real estate', 'Vehicle', 'Crypto', 'Other']
      : ['Personal debt', 'Bike loan', 'Home loan', 'Other'];
  sheet({
    title: (isNew ? 'Add ' : 'Edit ') + (kind == 'asset' ? 'asset' : 'debt'),
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Type</span>`,
      `<select id="ot">`,
      types.map(t => `<option ${t == x.type ? 'selected' : ''}>${t}</option>`).join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Name</span>`,
      `<input id="on" value="${esc(x.name)}">`,
      `</label>`,
      `<label>`,
      `<span>`,
      kind == 'asset' ? 'Current value' : 'Outstanding',
      ` ₹</span>`,
      `<input id="ov" type="number" value="${x.val}">`,
      `</label>`,
      kind == 'asset'
        ? [
            `<label>`,
            `<span>Cost ₹</span>`,
            `<input id="oc" type="number" value="${x.cost || ''}" placeholder="Optional">`,
            `</label>`,
            `<label>`,
            `<span>Since</span>`,
            `<input id="odt" type="date" value="${x.date || TD}" max="${TD}">`,
            `</label>`,
          ].join('')
        : '',
      `</div>`,
      `</div>`,
      note(
        kind == 'asset'
          ? 'Don’t add a bank account or fund that Finora already tracks — it would be counted twice.'
          : 'Don’t add loans or cards already tracked in Loans or Credit cards.',
        'copy-x'
      ),
      isNew
        ? ''
        : `<button class="btn danger" data-act="delOther" data-k="${kind}" data-id="${x.id}">Delete</button>`,
    ].join(''),
    onOk(sb) {
      const o = {
        type: fv(sb, '#ot'),
        name: fv(sb, '#on'),
        val: +fv(sb, '#ov'),
        cost: +(fv(sb, '#oc') || 0),
        date: fv(sb, '#odt') || TD,
        inv: kind == 'asset' && fv(sb, '#ot') != 'Vehicle',
      };
      if (!o.name) return ferr(sb, 'Enter a name.');
      if (!(o.val >= 0)) return ferr(sb, 'Enter the amount.');
      const dup = [...S.accounts, ...S.loans, ...S.cards].find(
        a => normMer(a.name) == normMer(o.name)
      );
      if (dup)
        return ferr(
          sb,
          '“' + o.name + '” is already tracked. Adding it again would double-count it.'
        );
      if (isNew) L.push({ id: uid('o'), ...o });
      else Object.assign(byId(L, x.id), o);
      save();
      rr();
      toast('Saved');
    },
  });
}

A.delOther = d => {
  if (d.k == 'asset') S.otherAssets = S.otherAssets.filter(x => x.id != d.id);
  else S.otherLiabs = S.otherLiabs.filter(x => x.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Deleted');
};
