/**
 * Money given
 *
 * Money given to family: out of spending, counted in net worth.
 */

// FAMILY: money given, as saving or as expense
const isFamExp = g => g.kind == 'expense';

function famTx(g) {
  const t = {
    id: 'fam' + g.id,
    fam: g.id,
    type: 'expense',
    amt: g.amt,
    mer: 'Family · ' + g.who + (g.note ? ' · ' + g.note : ''),
    cat: 'Family & Personal',
    sub: '',
    acct: g.acct || defAcct(),
    to: '',
    method: 'Bank transfer',
    date: g.date,
    time: '12:00',
    tags: [],
    note: '',
    ref: '',
    src: 'manual',
  };
  t.fp = fpOf(t) + '#' + g.id;
  return t;
}

function famSync(g) {
  S.txns = S.txns.filter(t => t.fam != g.id);
  if (isFamExp(g)) {
    S.txns.push(famTx(g));
    sortTx(S);
  }
}

SC.given = () => {
  const L = givenList()
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));
  const sv = sum(
    L.filter(g => !isFamExp(g)),
    g => g.amt
  );
  const ex = sum(L.filter(isFamExp), g => g.amt);
  return {
    title: 'Family',
    right: `<button class="nbtn" data-act="addGiven" aria-label="Add">${ic('plus')}</button>`,
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [givenTotals(sv, ex), givenEntries(L)].join('\n '),
  };
};

/** Two tiles (saved with family, spent on family) and a hint about how each counts. */
function givenTotals(sv, ex) {
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Saved with family</div>`,
      `<div class="v pos">${M(sv)}</div>`,
      `</div>`,
    ].join(''),
    `<div class="stat"><div class="l">Spent on family</div><div class="v">${M(ex)}</div></div></div>`,
    [
      `<p class="hint"`,
      ` style="margin:8px 2px">Money you give and expect to keep counts as savings. Money spent on family, like a suit or household costs, counts as an expense.</p>`,
    ].join(''),
  ].join('');
}

/** The "By person" and "All entries" lists, or an empty state when nothing is recorded. */
function givenEntries(L) {
  if (!L.length)
    return empty(
      'hand-coins',
      'Nothing recorded yet',
      'Add money you gave to family. Choose whether it is a saving or an expense.'
    );
  return [givenByPerson(L), givenAllEntries(L)].join('\n ');
}

/** Saving and expense totals per person, largest first. */
function givenByPerson(L) {
  const by = {};
  L.forEach(g => {
    const k = g.who.trim() || 'Other';
    by[k] = by[k] || { s: 0, e: 0 };
    by[k][isFamExp(g) ? 'e' : 's'] += g.amt;
  });
  const rows = Object.entries(by)
    .sort((a, b) => b[1].s + b[1].e - (a[1].s + a[1].e))
    .map(([k, v]) =>
      li({
        icon: ibx('user'),
        t1: esc(k),
        t2:
          (v.s ? 'Saving ' + M(v.s, { show: true }) : '') +
          (v.s && v.e ? ' · ' : '') +
          (v.e ? 'Expense ' + M(v.e, { show: true }) : ''),
        rt: `<span class="num">${M(v.s + v.e)}</span>`,
      })
    )
    .join('');
  return `<div class="sh">By person</div><div class="list">${rows}</div>`;
}

function givenAllEntries(L) {
  const rows = L.map(g =>
    li({
      icon: ibx(isFamExp(g) ? 'receipt' : 'hand-coins'),
      t1: esc(g.who),
      t2:
        (isFamExp(g) ? 'Expense' : 'Saving') +
        ' · ' +
        (g.nodate ? 'date not known' : dlab(g.date)) +
        (g.note ? ' · ' + esc(g.note) : ''),
      rt: `<span class="num">${M(g.amt)}</span>`,
      act: 'editGiven',
      ds: `data-id="${g.id}"`,
      chev: 1,
    })
  ).join('');
  return `<div class="sh">All entries</div><div class="list">${rows}</div>`;
}

/** Sheet body for a family entry: who, saving or expense, amount, date, account and note. */
function givenFormBody(g, isNew) {
  const people = [
    ...new Set(
      givenList()
        .map(x => x.who)
        .concat(['Father', 'Mother', 'Brother', 'Sister'])
    ),
  ];
  const accounts = S.accounts
    .map(a => `<option value="${a.id}" ${a.id == g.acct ? 'selected' : ''}>${esc(a.name)}</option>`)
    .join('');
  const remove = isNew
    ? ''
    : `<button class="btn danger" data-act="delGiven" data-id="${g.id}">Delete entry</button>`;
  return [
    [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Given to</span>`,
      `<input id="gw" list="gwl" value="${esc(g.who)}" placeholder="Father">`,
    ].join(''),
    `<datalist id="gwl">${people.map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>`,
    [
      `<label>`,
      `<span>Counts as</span>`,
      `<select id="gk">`,
      `<option value="saving" ${!isFamExp(g) ? 'selected' : ''}>Saving</option>`,
      `<option value="expense" ${isFamExp(g) ? 'selected' : ''}>Expense</option>`,
      `</select>`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Amount ₹</span>`,
      `<input id="ga" type="number" inputmode="numeric" value="${g.amt}">`,
      `</label>`,
    ].join(''),
    `<label><span>Date</span><input id="gd" type="date" value="${g.date}"></label>`,
    [
      `<label>`,
      `<span>Taken from</span>`,
      `<select id="gc">`,
      `<option value="">Not from a tracked account</option>`,
      `${accounts}`,
      `</select>`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Note</span>`,
      `<input id="gn" value="${esc(g.note || '')}" placeholder="Suit, household, savings">`,
      `</label>`,
      `</div>`,
      `</div>`,
      `${remove}`,
    ].join(''),
  ].join('');
}

function givenForm(g) {
  const isNew = !g;
  g = g || { who: '', amt: '', date: TD, acct: '', note: '', kind: 'saving' };
  sheet({
    title: isNew ? 'Add for family' : 'Edit family entry',
    ok: 'Save',
    body: givenFormBody(g, isNew),
    onOk(sb) {
      const who = fv(sb, '#gw').trim();
      const e = amtErr(fv(sb, '#ga'), 'Amount');
      const date = fv(sb, '#gd');
      if (!who) return ferr(sb, 'Enter who it is for.');
      if (e) return ferr(sb, e);
      if (!(+fv(sb, '#ga') > 0)) return ferr(sb, 'Amount must be more than zero.');
      if (!validDate(date)) return ferr(sb, 'Enter a valid date.');
      const o = {
        who,
        amt: Math.round(+fv(sb, '#ga')),
        date,
        acct: fv(sb, '#gc'),
        note: fv(sb, '#gn').trim(),
        kind: fv(sb, '#gk') == 'expense' ? 'expense' : 'saving',
      };
      S.given = givenList();
      let x;
      if (isNew) {
        x = { id: uid('gv'), ...o };
        S.given.push(x);
      } else {
        x = byId(S.given, g.id);
        Object.assign(x, o);
      }
      famSync(x);
      audit(isNew ? 'Added family entry' : 'Edited family entry', who + ' ' + o.kind + ' ' + o.amt);
      save();
      rr();
      toast('Saved as ' + o.kind);
    },
  });
}

A.addGiven = () => {
  if (SHEETS.length) closeSheet();
  givenForm();
};

A.editGiven = d => givenForm(byId(givenList(), d.id));

A.delGiven = async d => {
  const g = byId(givenList(), d.id);
  if (
    !g ||
    !(await ask(
      'Delete entry?',
      esc(g.who) +
        ' · ' +
        M(g.amt, { show: true }) +
        ' will be removed' +
        (isFamExp(g)
          ? ' along with its expense.'
          : '. Your bank balance goes back up if it was taken from an account.'),
      'Delete',
      true
    ))
  )
    return;
  S.txns = S.txns.filter(t => t.fam != g.id);
  S.given = givenList().filter(x => x.id != d.id);
  closeSheet();
  audit('Deleted family entry', g.who + ' ' + g.amt);
  save();
  rr();
  toast('Entry deleted');
};
