/**
 * Recurring and subscriptions
 *
 * Detect, add and pay recurring items.
 */

function detectRecurring() {
  const by = {};
  S.txns
    .filter(t => t.type == 'expense' && ddiff(t.date, TD) <= 200)
    .forEach(t => {
      const k = normMer(t.mer);
      by[k] = by[k] || { mer: t.mer, cat: t.cat, ms: new Set(), amts: [] };
      by[k].ms.add(mkOf(t.date));
      by[k].amts.push(t.amt);
    });
  return Object.values(by)
    .filter(x => x.ms.size >= 4)
    .map(x => {
      const a = x.amts.sort((p, q) => p - q);
      const med = a[Math.floor(a.length / 2)];
      const steady = a.filter(v => Math.abs(v - med) / med < 0.12).length / a.length;
      return { ...x, med, steady, months: x.ms.size };
    })
    .filter(x => x.steady > 0.7 && x.amts.length <= x.months + 1)
    .sort((a, b) => b.med - a.med);
}

SC.recurring = () => {
  const det = detectRecurring().filter(
    d => !S.recurring.some(r => normMer(r.name).slice(0, 6) == normMer(d.mer).slice(0, 6))
  );
  const subs = S.txns.filter(t => t.cat == 'Subscriptions' && ddiff(t.date, TD) <= 365);
  const sb = {};
  subs.forEach(t => (sb[t.mer] = (sb[t.mer] || 0) + t.amt));
  return {
    title: 'Recurring payments',
    right: `<button class="nbtn" data-act="addRec" aria-label="Add recurring payment">${ic('plus')}</button>`,
    body: [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Each month</div>`,
      `<div class="v">${M(sum(S.recurring, r => r.amt))}</div>`,
      `</div>`,
      `<div class="stat">`,
      `<div class="l">Subscriptions, last 12 months</div>`,
      `<div class="v">${M(sum(subs, t => t.amt))}</div>`,
      `</div>`,
      `</div>\n <div class="sh">Scheduled</div>`,
      `<div class="list">`,
      S.recurring
        .map(r => {
          const paid = isRecPaid(r, CURM);
          const inc = r.type == 'income';
          return li({
            icon: ib(r.cat),
            t1: esc(r.name),
            t2:
              (r.freq || 'Monthly') +
              ' on the ' +
              r.day +
              th(r.day) +
              ' · ' +
              (inc ? 'income' : r.method) +
              ' · ' +
              (paid
                ? (inc ? 'received' : 'paid') + ' for ' + MN[+CURM.slice(5) - 1]
                : 'due ' + relDay(dayK(CURM, r.day))),
            rt: `<span class="${inc ? 'pos' : ''}">${inc ? '+' : ''}${M(r.amt)}</span>`,
            rt2: paid
              ? `<span class="pill g">${inc ? 'Received' : 'Paid'}</span>`
              : [
                  `<button class="btn sm sec" data-act="payRec" data-id="${r.id}" style="height:26px;font-size:12px">`,
                  inc ? 'Received' : 'Mark paid',
                  `</button>`,
                ].join(''),
            act: 'editRec',
            ds: `data-id="${r.id}"`,
          });
        })
        .join('') || empty('repeat', 'Nothing scheduled'),
      `</div>\n <div class="sh">Subscriptions by cost · 12 months</div>`,
      `<div class="card">`,
      hbars(
        Object.entries(sb)
          .sort((a, b) => b[1] - a[1])
          .map(([k, v]) => ({ label: k, val: v, col: '#7A62C9' }))
      ),
      `</div>\n <div class="sh">`,
      `<span>Detected patterns</span>`,
      `<span>${det.length}</span>`,
      `</div>`,
      `<div class="list">`,
      det.length
        ? det
            .slice(0, 6)
            .map(d =>
              li({
                icon: ib(d.cat),
                t1: esc(d.mer),
                t2: `Seen in ${d.months} of the last 7 months · about ${M(d.med)}`,
                rt: '<span class="lnk">Track</span>',
                act: 'trackDet',
                ds: `data-m="${esc(d.mer)}" data-c="${esc(d.cat)}" data-a="${d.med}"`,
              })
            )
            .join('')
        : empty('scan-search', 'No new patterns found'),
      `</div>`,
    ].join(''),
  };
};

A.payRec = d => {
  const r = byId(S.recurring, d.id);
  if (isRecPaid(r, CURM)) {
    toast('Already paid this month');
    return;
  }
  const t = {
    id: uid('t'),
    type: r.type == 'income' ? 'income' : 'expense',
    amt: r.amt,
    mer: r.name,
    cat: r.cat,
    sub: r.sub || '',
    acct: r.acct,
    to: '',
    method: r.method,
    date: TD,
    time: new Date().toTimeString().slice(0, 5),
    tags: [],
    note: '',
    ref: '',
    src: 'recurring',
    recId: r.id,
  };
  t.fp = fpOf(t);
  S.txns.unshift(t);
  audit('Marked recurring paid', r.name);
  save();
  if (SHEETS.length) closeSheet();
  rr();
  toast(r.name + ' marked as paid', () => {
    S.txns = S.txns.filter(x => x != t);
    save();
    rr();
  });
};

A.trackDet = d =>
  recForm({ name: d.m, cat: d.c, amt: +d.a, day: 5, method: 'UPI', acct: defAcct() }, true);

function recForm(r, isNew) {
  isNew = isNew || !r;
  r = r || {
    name: '',
    cat: 'Subscriptions',
    amt: '',
    day: 1,
    method: 'UPI',
    acct: defAcct(),
    freq: 'Monthly',
    type: 'expense',
  };
  const ty = r.type || 'expense';
  sheet({
    title: isNew
      ? ty == 'income'
        ? 'New recurring income'
        : 'New recurring payment'
      : 'Edit recurring ' + (ty == 'income' ? 'income' : 'payment'),
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Name</span>`,
      `<input id="rn" value="${esc(r.name)}">`,
      `</label>`,
      `<label>`,
      `<span>Amount ₹</span>`,
      `<input id="ra" type="number" value="${r.amt}">`,
      `</label>`,
      `<label>`,
      `<span>Category</span>`,
      `<select id="rc">${catOpts(ty, r.cat)}</select>`,
      `</label>`,
      `<label>`,
      `<span>Repeats</span>`,
      `<select id="rq">`,
      ['Monthly', 'Quarterly', 'Yearly']
        .map(x => `<option ${x == (r.freq || 'Monthly') ? 'selected' : ''}>${x}</option>`)
        .join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Day of month</span>`,
      `<select id="rd">`,
      Array.from(
        { length: 28 },
        (_, i) => `<option ${i + 1 == r.day ? 'selected' : ''}>${i + 1}</option>`
      ).join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Paid with</span>`,
      `<select id="rm">`,
      METHODS.map(m => `<option ${m == r.method ? 'selected' : ''}>${m}</option>`).join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Account</span>`,
      `<select id="rac">${acctOpts(r.acct)}</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
      !isNew && r.id
        ? `<button class="btn danger" data-act="delRec" data-id="${r.id}">Delete</button>`
        : '',
    ].join(''),
    onOk(sb) {
      const o = {
        name: fv(sb, '#rn'),
        amt: +fv(sb, '#ra'),
        cat: fv(sb, '#rc'),
        day: +fv(sb, '#rd'),
        method: fv(sb, '#rm'),
        acct: fv(sb, '#rac'),
        freq: fv(sb, '#rq'),
        type: ty,
      };
      if (!o.name) return ferr(sb, 'Enter a name.');
      if (!(o.amt > 0)) return ferr(sb, 'Enter the amount.');
      if (isNew) S.recurring.push({ id: uid('r'), ...o, startM: CURM, key: '' });
      else Object.assign(byId(S.recurring, r.id), o);
      save();
      rr();
      toast('Recurring payment saved');
    },
  });
}

A.addRec = () => recForm();

A.editRec = d => recForm(byId(S.recurring, d.id));

A.delRec = async d => {
  if (!(await ask('Delete recurring payment?', 'Past transactions are kept.', 'Delete', true)))
    return;
  S.recurring = S.recurring.filter(r => r.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Deleted');
};
