/**
 * Transaction detail
 *
 * One transaction: edit, duplicate, delete with undo, create a rule from it.
 */

SC.txn = p => {
  const t = byId(S.txns, p.id);
  if (!t) return { title: 'Transaction', body: empty('file-x', 'This transaction was deleted') };
  const sim = S.txns.filter(x => x.id != t.id && normMer(x.mer) == normMer(t.mer));
  const [icn, col] = catIc(t.cat);
  return {
    title: 'Transaction',
    large: false,
    right: [
      `<button class="lnk" style="font-size:17px;padding:8px" data-act="edit" data-id="${t.id}">Edit</button>`,
    ].join(''),
    body: [
      `<div style="text-align:center;padding:14px 0 18px">`,
      `<span class="ib" style="background:${col};width:60px;height:60px;border-radius:18px;margin:0 auto 10px">`,
      ic(icn),
      `</span>`,
      `<div style="font-weight:600;font-size:17px">${esc(t.mer)}</div>`,
      `<div class="big num ${t.type == 'income' ? 'pos' : ''}" style="margin:4px 0">`,
      t.type == 'income' ? '+' : t.type == 'expense' ? '−' : '',
      `${M(t.amt)}`,
      `</div>`,
      `<div class="sub small">`,
      `${pd(t.date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`,
      ` · ${t.time}`,
      `</div>`,
      `</div>\n <div class="list plain">`,
      [
        ['Type', { expense: 'Expense', income: 'Income', transfer: 'Transfer' }[t.type]],
        ['Category', mainOfTx(t)],
        t.cap && t.cap != t.mer ? ['Original caption', t.cap] : null,
        [t.type == 'transfer' ? 'From' : 'Account', acctName(t.acct)],
        t.to ? ['To', acctName(t.to)] : null,
        ['Payment method', t.method],
        t.ref ? ['UPI / bank reference', t.ref] : null,
        [
          'Source',
          {
            demo: 'Demo data',
            manual: 'Added manually',
            sms: 'Bank SMS (reviewed)',
            import: 'Statement import',
            voice: 'Voice entry',
            receipt: 'Receipt scan',
            recurring: 'Recurring payment',
          }[t.src] || t.src,
        ],
        t.tags && t.tags.length ? ['Tags', t.tags.map(x => '#' + x).join(' ')] : null,
        t.note ? ['Note', t.note] : null,
      ]
        .filter(Boolean)
        .map(([a, b]) =>
          li({
            t1: `<span class="sub" style="font-weight:400">${a}</span>`,
            rt: `<span style="white-space:normal">${esc(b)}</span>`,
            cls: 'noic',
          })
        )
        .join(''),
      `</div>\n <div class="sh">`,
      `<span>Receipt</span>`,
      t.receipt ? `<a data-act="rcDel" data-id="${t.id}">Remove</a>` : '',
      `</div>`,
      t.receipt
        ? [
            `<div class="card" style="padding:8px">`,
            `<img src="${t.receipt}" alt="Receipt" style="width:100%;border-radius:10px;display:block">`,
            `</div>`,
          ].join('')
        : '',
      `<label class="btn sec" style="cursor:pointer;margin-bottom:12px">`,
      `${ic('paperclip')} ${t.receipt ? 'Replace' : 'Attach'} receipt photo<input type="file" accept="image/*" data-ch="rcAtt" data-id="${t.id}" style="display:none">`,
      `</label>\n <div class="g3" style="margin:4px 0 12px">`,
      `<button class="btn sec" data-act="dupTx" data-id="${t.id}">`,
      `${ic('copy')}Duplicate</button>`,
      `<button class="btn sec" data-act="ruleFrom" data-id="${t.id}">`,
      `${ic('wand-sparkles')}Rule</button>`,
      `<button class="btn danger" data-act="delTx" data-id="${t.id}">`,
      `${ic('trash-2')}Delete</button>`,
      `</div>\n `,
      sim.length
        ? [
            `<div class="sh">`,
            `<span>Other ${esc(t.mer)} transactions</span>`,
            `<span>`,
            `${sim.length} · ${MS(sum(sim, x => x.amt))}`,
            `</span>`,
            `</div>`,
            `<div class="list">`,
            sim
              .slice(0, 6)
              .map(x => txRow(x))
              .join(''),
            `</div>`,
          ].join('')
        : '',
      `\n <p class="hint">Fingerprint ${esc(t.fp || '')} — used to stop the same transaction being imported twice.</p>`,
    ].join(''),
  };
};

A.delTx = async d => {
  const t = byId(S.txns, d.id);
  if (
    !(await ask(
      'Delete transaction?',
      `${esc(t.mer)} · ${M(t.amt, { show: true })} will be removed and all totals updated.`,
      'Delete',
      true
    ))
  )
    return;
  const i = S.txns.indexOf(t);
  S.txns.splice(i, 1);
  audit('Deleted transaction', t.mer + ' ' + t.amt);
  save();
  back();
  toast(
    'Transaction deleted',
    () => {
      S.txns.splice(i, 0, t);
      audit('Restored transaction', t.mer);
      save();
      rr();
    },
    'trash-2'
  );
};

A.dupTx = d => {
  const t = byId(S.txns, d.id);
  txForm(
    {
      ...t,
      id: null,
      date: TD,
      time: new Date().toTimeString().slice(0, 5),
      ref: '',
      src: 'manual',
    },
    'Duplicate'
  );
};

A.edit = d => txForm(byId(S.txns, d.id));

A.ruleFrom = d => {
  const t = byId(S.txns, d.id);
  ruleForm({
    field: 'merchant',
    val: t.mer.split(/[·\-]/)[0].trim(),
    cat: t.cat,
    tag: '',
    on: true,
  });
};
