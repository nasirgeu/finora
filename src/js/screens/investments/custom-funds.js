/**
 * Custom funds
 *
 * Funds the owner adds by hand with units, invested amount and NAV.
 */

/** Sheet body for adding or editing a fund by hand: name, category, units, amount, NAV and date. */
function fundFormBody(c, isNew) {
  const remove = isNew
    ? ''
    : `<button class="btn danger" data-act="delFund" data-id="${c.id}">Delete fund</button>`;
  return [
    `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
    `<label><span>Fund name</span><input id="cfn" value="${esc(c.name)}"></label>`,
    [
      `<label>`,
      `<span>Category</span>`,
      `<input id="cfc" value="${esc(c.cat)}" placeholder="Small cap, Liquid…">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Units held</span>`,
      `<input id="cfu" type="number" inputmode="decimal" value="${c.units}">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Amount invested ₹</span>`,
      `<input id="cfi" type="number" inputmode="numeric" value="${c.inv}">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Current NAV ₹</span>`,
      `<input id="cfv" type="number" inputmode="decimal" value="${c.nav}">`,
      `</label>`,
    ].join(''),
    `<label><span>Held since</span><input id="cfd" type="date" value="${c.since}"></label>`,
    `</div></div>${remove}`,
  ].join('');
}

function fundForm(c) {
  const isNew = !c;
  c = c || { name: '', cat: 'Other', amc: '', units: '', inv: '', nav: '', since: TD };
  if (!isNew) c = { ...c, nav: S.mf.nav[c.id] };
  sheet({
    title: isNew ? 'Add your fund' : 'Edit fund',
    ok: 'Save',
    body: fundFormBody(c, isNew),
    onOk(sb) {
      const name = fv(sb, '#cfn').trim();
      const u = +fv(sb, '#cfu');
      const inv = Math.round(+fv(sb, '#cfi'));
      const nav = +fv(sb, '#cfv');
      const since = fv(sb, '#cfd') || TD;
      if (!name) return ferr(sb, 'Enter the fund name.');
      if (!(u > 0)) return ferr(sb, 'Enter the units you hold.');
      if (!(inv > 0)) return ferr(sb, 'Enter the amount invested.');
      if (!(nav > 0)) return ferr(sb, 'Enter today’s NAV.');
      if (!validDate(since)) return ferr(sb, 'Enter a valid date.');
      S.cfunds = S.cfunds || [];
      const o = { name, cat: fv(sb, '#cfc').trim() || 'Other', units: u, inv, since };
      if (isNew) {
        const id = uid('cf');
        S.cfunds.push({
          id,
          ...o,
          col: ['#635BFF', '#3A7BD5', '#E0673A', '#3E9B5B', '#C2872B'][S.cfunds.length % 5],
        });
        S.mf.nav[id] = nav;
      } else {
        Object.assign(byId(S.cfunds, c.id), o);
        S.mf.nav[c.id] = nav;
      }
      S.mf.navAt = relDay(TD);
      syncFunds();
      audit(isNew ? 'Added fund' : 'Edited fund', name);
      save();
      rr();
      toast('Fund saved');
    },
  });
}

A.addFund = () => {
  if (SHEETS.length) closeSheet();
  fundForm();
};

A.editFund = d => fundForm(byId(S.cfunds, d.id));

A.delFund = async d => {
  const c = byId(S.cfunds, d.id);
  if (
    !c ||
    !(await ask(
      'Delete fund?',
      c.name +
        ' and its holding will be removed from Finora. SIPs and purchases linked to it stay in your transactions.',
      'Delete',
      true
    ))
  )
    return;
  S.cfunds = S.cfunds.filter(x => x.id != d.id);
  S.sips = S.sips.filter(x => x.fund != d.id);
  delete S.mf.nav[d.id];
  syncFunds();
  closeSheet();
  audit('Deleted fund', c.name);
  save();
  rr();
  toast('Fund deleted');
};
