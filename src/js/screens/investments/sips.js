/**
 * SIPs
 *
 * Add, edit and delete systematic investment plans.
 */

function sipForm(s) {
  if (!s && !fundsVis().length) {
    if (SHEETS.length) closeSheet();
    toast('Add your fund first, then its SIP');
    fundForm();
    return;
  }
  const isNew = !s;
  s = s || {
    fund: (fundsVis()[0] || {}).id || '',
    amt: 5000,
    day: 5,
    freq: 'Monthly',
    acct: defAcct(),
    on: true,
    start: TD,
  };
  sheet({
    title: isNew ? 'Add SIP' : 'Edit SIP',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Fund</span>`,
      `<select id="sf">`,
      fundsVis(s.fund)
        .map(
          f => `<option value="${f.id}" ${f.id == s.fund ? 'selected' : ''}>${esc(f.name)}</option>`
        )
        .join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Amount ₹</span>`,
      `<input id="sa" type="number" inputmode="numeric" value="${s.amt}">`,
      `</label>`,
      `<label>`,
      `<span>Frequency</span>`,
      `<select id="sq">`,
      ['Monthly', 'Quarterly']
        .map(x => `<option ${x == s.freq ? 'selected' : ''}>${x}</option>`)
        .join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>SIP date</span>`,
      `<select id="sd">`,
      Array.from(
        { length: 28 },
        (_, i) => `<option ${i + 1 == s.day ? 'selected' : ''}>${i + 1}</option>`
      ).join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Debit from</span>`,
      `<select id="sac">`,
      S.accounts
        .filter(a => a.kind == 'Bank')
        .map(
          a => `<option value="${a.id}" ${a.id == s.acct ? 'selected' : ''}>${esc(a.name)}</option>`
        )
        .join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Active</span>`,
      `<span class="grow">`,
      `</span>`,
      `<span class="tg">`,
      `<input type="checkbox" id="son" ${s.on ? 'checked' : ''}>`,
      `<i>`,
      `</i>`,
      `</span>`,
      `</label>`,
      `</div>`,
      `</div>`,
      isNew
        ? ''
        : `<button class="btn danger" data-act="delSip" data-id="${s.id}">Delete SIP</button>`,
    ].join(''),
    onOk(sb) {
      const amt = +fv(sb, '#sa');
      if (!(amt >= 100)) return ferr(sb, 'SIP amount must be at least ₹100.');
      const o = {
        fund: fv(sb, '#sf'),
        amt,
        freq: fv(sb, '#sq'),
        day: +fv(sb, '#sd'),
        acct: fv(sb, '#sac'),
        on: sb.querySelector('#son').checked,
      };
      if (isNew) S.sips.push({ id: uid('s'), ...o, start: TD });
      else Object.assign(byId(S.sips, s.id), o);
      audit(isNew ? 'Added SIP' : 'Edited SIP', byId(FUNDDEF, o.fund).name + ' ' + amt);
      save();
      rr();
      toast('SIP saved · next on ' + dlab(nextDate(o.day)));
    },
  });
}

A.addSip = () => {
  if (SHEETS.length) closeSheet();
  sipForm();
};

A.editSip = d => sipForm(byId(S.sips, d.id));

A.delSip = async d => {
  if (!(await ask('Delete SIP?', 'Past purchases stay in your history.', 'Delete', true))) return;
  S.sips = S.sips.filter(s => s.id != d.id);
  save();
  closeSheet();
  rr();
  toast('SIP deleted');
};
