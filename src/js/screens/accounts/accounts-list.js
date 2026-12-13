/**
 * Accounts
 *
 * List of bank and cash accounts with edit and delete.
 */

SC.accounts = () => {
  const grp = {};
  S.accounts.forEach(a => {
    const g = a.type || (a.kind == 'Cash' ? 'Cash wallet' : 'Savings account');
    (grp[g] = grp[g] || []).push(a);
  });
  const m = mfAll();
  const tot = sum(S.accounts, a => acctBal(a.id));
  const cc = sum(S.cards, c => Math.max(0, cardOut(c.id)));
  return {
    title: 'Accounts',
    right: `<button class="nbtn" data-act="addAcct" aria-label="Add account">${ic('plus')}</button>`,
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [
      accountsTotals(tot, cc),
      accountGroups(grp),
      cardAccountsList(),
      investmentAccountsList(m),
      note(
        'Every transaction belongs to an account. Balances are the opening balance plus all transactions — edit the opening balance if a balance looks off, or use Reconcile.',
        'link'
      ),
    ].join('\n '),
  };
};

/** Two tiles: bank and cash total, and credit card dues. */
function accountsTotals(tot, cc) {
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Bank and cash</div>`,
      `<div class="v">${M(tot)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Card dues</div>`,
      `<div class="v ${cc > 0 ? 'neg' : ''}">`,
      `${M(cc)}`,
      `</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** One heading and list per account type, with the group's total balance. */
function accountGroups(grp) {
  return Object.entries(grp)
    .map(([g, L]) => {
      const total = MS(sum(L, a => acctBal(a.id)));
      return [
        `<div class="sh">`,
        `<span>`,
        `${g}s</span>`,
        `<span class="num">${total}</span>`,
        `</div>`,
        `<div class="list">${L.map(accountRow).join('')}</div>`,
      ].join('');
    })
    .join('');
}

function accountRow(a) {
  return li({
    icon: ibx(a.kind == 'Cash' ? 'wallet' : 'landmark', a.kind == 'Cash' ? '#8E8E93' : '#3A7BD5'),
    t1: esc(a.name),
    t2:
      esc((a.provider || a.type || '') + (a.last ? ' · ••' + a.last : '')) +
      ' · ' +
      S.txns.filter(t => t.acct == a.id || t.to == a.id).length +
      ' transactions',
    rt: `<span class="num ${acctBal(a.id) < 0 ? 'neg' : ''}">${M(acctBal(a.id))}</span>`,
    go: 'account',
    p: { id: a.id },
  });
}

/** Credit cards with what is outstanding on each. */
function cardAccountsList() {
  const rows =
    S.cards
      .map(c => {
        const ci = cardInfo(c);
        return li({
          icon: ibx('credit-card', c.color || '#1b3a6b'),
          t1: esc(c.name),
          t2: esc(c.bank) + ' ••' + c.last + ' · available ' + MS(ci.avail),
          rt: `<span class="num neg">${M(ci.out)}</span>`,
          go: 'cards',
        });
      })
      .join('') || empty('credit-card', 'No cards');
  return [
    `<div class="sh">`,
    `<span>Credit cards</span>`,
    `<a data-act="addCard">Add</a>`,
    `</div>`,
    `<div class="list">${rows}</div>`,
  ].join('');
}

/** Groww mutual funds, the demat account (when there are stocks), PPF and EPF. */
function investmentAccountsList(m) {
  const demat = S.stocks.length
    ? li({
        icon: ibx('trending-up', '#3A7BD5'),
        t1: 'Demat · stocks and ETFs',
        t2: S.stocks.length + ' holdings',
        rt: M(sum(S.stocks, s => s.qty * s.price)),
        go: 'stocks',
      })
    : '';
  return [
    `<div class="sh">Investment accounts</div><div class="list">`,
    li({
      icon: ibx('chart-line', '#635BFF'),
      t1: 'Groww',
      t2: 'Mutual funds · ' + m.fs.length + ' funds',
      rt: M(m.val),
      go: 'mf',
    }),
    demat,
    li({
      icon: ibx('shield-check', '#5F6BD8'),
      t1: 'PPF',
      t2: 'Linked to ' + acctName(S.ppf.acct),
      rt: M(ppfBal()),
      go: 'ppf',
    }),
    li({
      icon: ibx('building-2', '#D14D86'),
      t1: 'EPF',
      t2: 'UAN ' + esc(S.epf.uan),
      rt: M(epfBal()),
      go: 'epf',
    }),
    '</div>',
  ].join('');
}

/** Sheet body for editing an account: fields, current balance note and a delete button or reason. */
function accountEditBody(a, txCount) {
  const types = ACCTYPES.map(t => `<option ${t == a.type ? 'selected' : ''}>${t}</option>`).join(
    ''
  );
  const footer = txCount
    ? `<p class="hint">${txCount} transactions use this account, so it can’t be deleted.</p>`
    : `<button class="btn danger" data-act="delAcct" data-id="${a.id}">Delete account</button>`;
  return [
    [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Name</span>`,
      `<input id="ean" value="${esc(a.name)}">`,
      `</label>`,
    ].join(''),
    `<label><span>Type</span><select id="eak">${types}</select></label>`,
    `<label><span>Bank or provider</span><input id="eapv" value="${esc(a.provider || '')}"></label>`,
    [
      `<label>`,
      `<span>Last 4 digits</span>`,
      `<input id="eal" maxlength="4" inputmode="numeric" value="${esc(a.last || '')}">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Opening balance ₹</span>`,
      `<input id="eab" type="number" value="${Math.round(a.open || 0)}">`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<p class="hint">Current balance ${M(acctBal(a.id), { show: true })}. Changing the opening balance moves the current balance by the same amount.</p>`,
      `${footer}`,
    ].join(''),
  ].join('');
}

A.editAcct = d => {
  const a = byId(S.accounts, d.id);
  const n = S.txns.filter(t => t.acct == a.id || t.to == a.id).length;
  sheet({
    title: 'Edit account',
    ok: 'Save',
    body: accountEditBody(a, n),
    onOk(sb) {
      const nm = fv(sb, '#ean');
      if (!nm) return ferr(sb, 'Enter a name.');
      if (S.accounts.some(x => x != a && normMer(x.name) == normMer(nm)))
        return ferr(sb, 'Another account has this name.');
      const ob = +fv(sb, '#eab');
      if (isNaN(ob)) return ferr(sb, 'Enter the opening balance.');
      const ty = fv(sb, '#eak');
      Object.assign(a, {
        name: nm,
        type: ty,
        provider: fv(sb, '#eapv'),
        last: fv(sb, '#eal'),
        open: ob,
        kind: ty == 'Cash wallet' ? 'Cash' : 'Bank',
      });
      a.sub = ty + (a.last ? ' ••' + a.last : '');
      audit('Edited account', nm);
      save();
      rr();
      toast('Account saved');
    },
  });
};

A.delAcct = async d => {
  if (!(await ask('Delete account?', '', 'Delete', true))) return;
  S.accounts = S.accounts.filter(a => a.id != d.id);
  save();
  closeSheet();
  back();
  toast('Account deleted');
};
