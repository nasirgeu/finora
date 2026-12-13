/**
 * List rows
 *
 * Generic list row and the transaction row.
 */

/** A list row: icon, title and subtitle, a right-hand value and a chevron; it is tappable with `go` or `act`. */
function li(o) {
  const attrs = o.go ? gp(o.go, o.p) : o.act ? `data-act="${o.act}" ${o.ds || ''}` : '';
  const sub = o.t2 ? `<div class="t2">${o.t2}</div>` : '';
  const right =
    o.rt !== undefined
      ? `<div class="rt">${o.rt}${o.rt2 ? `<div class="t2">${o.rt2}</div>` : ''}</div>`
      : '';
  const chevron = o.go || o.chev ? ic('chevron-right', 'chev') : '';
  return [
    `<div class="li ${o.act || o.go ? 'tap' : ''} ${o.cls || ''}" ${attrs}>${o.icon || ''}`,
    `<div class="mid"><div class="t1">${o.t1}</div>${sub}</div>${right}${chevron}</div>`,
  ].join('');
}

function acctName(id) {
  if (!id) return '';
  if (id.startsWith('mf:')) return byId(FUNDDEF, id.slice(3))?.name || 'Mutual fund';
  if (id == 'ppf') return 'PPF';
  if (id.startsWith('fd:')) return 'Fixed deposit';
  if (id.startsWith('gold:')) return 'Gold';
  if (id.startsWith('loan:')) return 'Loan';
  if (id.startsWith('asset:')) return 'Vehicle';
  return (byId(S.accounts, id) || byId(S.cards, id) || { name: id }).name;
}

let SELM = false;

const SEL = new Set();

function txRow(t, o = {}) {
  if (SELM && !o.nosel) {
    const on = SEL.has(t.id);
    return li({
      icon: `<span class="sel ${on ? 'on' : ''}">${on ? ic('check') : ''}</span>`,
      t1: esc(t.mer),
      t2: dshort(t.date) + ' · ' + esc(mainOfTx(t)),
      rt: `<span class="num">${t.type == 'income' ? '+' : t.type == 'expense' ? '−' : ''}${M(t.amt)}</span>`,
      act: 'txSel',
      ds: `data-id="${t.id}"`,
    });
  }
  const sign = t.type == 'income' ? '+' : t.type == 'expense' ? '−' : '';
  const cls = t.type == 'income' ? 'pos' : '';
  return li({
    icon: ib(t.cat),
    t1: esc(t.mer),
    t2:
      (o.date !== false ? relDay(t.date) + ' · ' : '') +
      esc(t.type == 'transfer' ? '→ ' + acctName(t.to) : mainOfTx(t)) +
      ' · ' +
      esc(t.method),
    rt: `<span class="num ${cls}">${S.set.hide ? '₹ ••••' : sign + '₹' + fmtN(t.amt)}</span>`,
    rt2:
      t.src == 'sms' || t.src == 'voice' || t.src == 'receipt'
        ? `<span class="pill a">${t.src == 'sms' ? 'SMS' : t.src == 'voice' ? 'Voice' : 'Receipt'}</span>`
        : '',
    go: 'txn',
    p: { id: t.id },
  });
}
