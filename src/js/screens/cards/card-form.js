/**
 * Credit card form
 *
 * Add / edit a card.
 */

function cardForm(c) {
  const isNew = !c;
  c = c || {
    name: '',
    bank: '',
    last: '',
    limit: '',
    bill: 1,
    due: 15,
    fee: 0,
    waive: 0,
    rate: 0.01,
    benefits: '',
    color: '#1b3a6b',
  };
  sheet({
    title: isNew ? 'Add credit card' : 'Edit card',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Card name</span>`,
      `<input id="cn" value="${esc(c.name)}" placeholder="SBI SimplyCLICK">`,
      `</label>`,
      `<label>`,
      `<span>Bank</span>`,
      `<input id="cb" value="${esc(c.bank)}">`,
      `</label>`,
      `<label>`,
      `<span>Last 4 digits</span>`,
      `<input id="cl" maxlength="4" inputmode="numeric" value="${esc(c.last)}">`,
      `</label>`,
      `<label>`,
      `<span>Credit limit ₹</span>`,
      `<input id="clim" type="number" value="${c.limit}">`,
      `</label>`,
      `</div>\n <div class="fl">`,
      `<label>`,
      `<span>Billing date</span>`,
      `<select id="cbd">`,
      Array.from(
        { length: 28 },
        (_, i) =>
          `<option value="${i + 1}" ${i + 1 == c.bill ? 'selected' : ''}>${i + 1}${th(i + 1)}</option>`
      ).join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Due date</span>`,
      `<select id="cdd">`,
      Array.from(
        { length: 28 },
        (_, i) =>
          `<option value="${i + 1}" ${i + 1 == c.due ? 'selected' : ''}>${i + 1}${th(i + 1)}</option>`
      ).join(''),
      `</select>`,
      `</label>`,
      `</div>\n <div class="fl">`,
      `<label>`,
      `<span>Annual fee ₹</span>`,
      `<input id="cf" type="number" value="${c.fee}">`,
      `</label>`,
      `<label>`,
      `<span>Fee waived at spend ₹</span>`,
      `<input id="cw" type="number" value="${c.waive || ''}" placeholder="Optional">`,
      `</label>`,
      `<label>`,
      `<span>Reward / cashback %</span>`,
      `<input id="cr2" type="number" step="0.1" value="${(c.rate * 100).toFixed(1)}">`,
      `</label>`,
      `<label style="align-items:flex-start">`,
      `<span style="padding-top:13px">Benefits</span>`,
      `<textarea id="cbn">${esc(c.benefits)}</textarea>`,
      `</label>`,
      `</div>`,
      `</div>`,
      isNew
        ? ''
        : S.txns.some(t => t.acct == c.id || t.to == c.id)
          ? '<p class="hint">This card has transactions, so it can’t be deleted.</p>'
          : `<button class="btn danger" data-act="delCard" data-id="${c.id}">Delete card</button>`,
    ].join(''),
    onOk(sb) {
      const o = {
        name: fv(sb, '#cn'),
        bank: fv(sb, '#cb'),
        last: fv(sb, '#cl'),
        limit: +fv(sb, '#clim'),
        bill: +fv(sb, '#cbd'),
        due: +fv(sb, '#cdd'),
        fee: +fv(sb, '#cf') || 0,
        waive: +fv(sb, '#cw') || 0,
        rate: (+fv(sb, '#cr2') || 0) / 100,
        benefits: fv(sb, '#cbn'),
      };
      if (!o.name || !o.bank) return ferr(sb, 'Enter the card name and bank.');
      if (!(o.limit > 0)) return ferr(sb, 'Enter the credit limit.');
      if (isNew)
        S.cards.push({ id: uid('c'), ...o, open: 0, color: PAL[S.cards.length % PAL.length] });
      else Object.assign(byId(S.cards, c.id), o);
      audit(isNew ? 'Added card' : 'Edited card', o.name);
      save();
      rr();
      toast('Card saved');
    },
  });
}

A.addCard = () => {
  if (SHEETS.length) closeSheet();
  cardForm();
};

A.editCard = d => cardForm(byId(S.cards, d.id));

A.delCard = async d => {
  if (!(await ask('Delete card?', '', 'Delete', true))) return;
  S.cards = S.cards.filter(c => c.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Card deleted');
};
