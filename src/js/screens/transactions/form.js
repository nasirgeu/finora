/**
 * Add / edit transaction
 *
 * The single form used for every manual entry.
 */

// Add / edit form
A.add = () => txForm();

function acctOpts(sel, inclInv) {
  const o = [
    ...S.accounts.map(a => [a.id, a.name]),
    ...S.cards.map(c => [c.id, c.name + ' (card)']),
  ];
  if (inclInv) {
    fundsVis(String(sel || '').startsWith('mf:') ? sel.slice(3) : '').forEach(f =>
      o.push(['mf:' + f.id, f.name])
    );
    o.push(['ppf', 'PPF']);
    S.fds.forEach(f => o.push(['fd:' + f.id, f.bank + ' FD']));
    S.gold.forEach(g => o.push(['gold:' + g.id, 'Gold · ' + g.type]));
  }
  return o
    .map(([v, l]) => `<option value="${v}" ${v == sel ? 'selected' : ''}>${esc(l)}</option>`)
    .join('');
}

function subOpts(cat, sel) {
  const L = SUBS[cat] || [];
  return (
    `<option value="">${L.length ? 'None' : '—'}</option>` +
    L.map(x => `<option ${x == sel ? 'selected' : ''}>${x}</option>`).join('') +
    (sel && !L.includes(sel) ? `<option selected>${esc(sel)}</option>` : '')
  );
}

function catOpts(type, sel) {
  const l = type == 'income' ? INCCATS : type == 'transfer' ? TRCATS : EXPCATS;
  const cur = type == 'expense' ? mainOf(sel) : sel;
  return (
    l
      .map(
        c =>
          `<option ${c == cur || (type == 'income' && c == 'Income') ? 'selected' : ''}>${esc(c)}</option>`
      )
      .join('') + (type == 'expense' ? '<option value="__new">＋ New category…</option>' : '')
  );
}

function txForm(t, label) {
  const isNew = !t || !t.id;
  t = t || {
    type: 'expense',
    amt: '',
    mer: '',
    cat: 'Food',
    acct: defAcct(),
    method: 'UPI',
    date: TD,
    time: new Date().toTimeString().slice(0, 5),
    tags: [],
    note: '',
    to: '',
  };
  let type = t.type;
  let catTouched = !isNew;
  sheet({
    title: label || (isNew ? 'Add transaction' : 'Edit transaction'),
    ok: 'Save',
    full: true,
    body: `<div class="seg" id="tt">${[
      ['expense', 'Expense'],
      ['income', 'Income'],
      ['transfer', 'Transfer'],
    ]
      .map(
        ([v, l]) =>
          `<button type="button" data-tv="${v}" class="${v == type ? 'on' : ''}">${l}</button>`
      )
      .join('')}</div>
 <div style="text-align:center;margin:6px 0 14px"><input class="amtin num" id="fa" type="number" inputmode="decimal" min="0" step="0.01" placeholder="₹0" value="${t.amt || ''}" aria-label="Amount" autofocus></div><div class="err" style="display:none"></div>
 <div class="form"><div class="fl"><label><span>Title</span><input id="fm" placeholder="Swiggy, Rent, Salary" value="${esc(t.mer)}" maxlength="60"></label><label><span>Category</span><select id="fc">${catOpts(type, t.cat)}</select></label><div class="hint" id="fsug" style="margin:0;padding:0 14px 8px"></div></div>
 <div class="fl"><label><span id="fal">${type == 'transfer' ? 'From' : 'Account'}</span><select id="fac">${acctOpts(t.acct)}</select></label><label id="ftol" style="${type == 'transfer' ? '' : 'display:none'}"><span>To</span><select id="fto"><option value="">Choose</option>${acctOpts(t.to, true)}</select></label><label><span>Paid with</span><select id="fme">${METHODS.map(m => `<option ${m == t.method ? 'selected' : ''}>${m}</option>`).join('')}</select></label></div>
 <div class="fl"><label><span>Date</span><input id="fd" type="date" value="${t.date}" max="${addD(TD, 365)}"></label><label><span>Time</span><input id="fti" type="time" value="${t.time}"></label></div>
 ${isNew ? `<div id="fotw"><div class="fl"><label><span>One-time purchase</span><span class="grow"></span><span class="tg"><input type="checkbox" id="fot"><i></i></span></label></div><p class="hint" style="margin:6px 4px 0">Bike, phone… kept out of monthly spending and added as an asset.</p></div>` : ''}${isNew && !t.noRepeat ? `<div class="fl"><label><span>Repeats</span><select id="frp">${['Never', 'Monthly', 'Quarterly', 'Yearly'].map(x => `<option>${x}</option>`).join('')}</select></label></div>` : ''}<div class="fl"><label><span>Tags</span><input id="ftg" placeholder="family, trip" value="${esc((t.tags || []).join(', '))}"></label><label style="align-items:flex-start"><span style="padding-top:13px">Note</span><textarea id="fn" placeholder="Optional">${esc(t.note)}</textarea></label></div></div>
 ${t.receipt ? `<div class="note">${ic('paperclip')}<div>Receipt attached</div></div>` : ''}`,
    mount(sb) {
      const tt = sb.querySelector('#tt');
      tt.addEventListener('click', e => {
        const b = e.target.closest('[data-tv]');
        if (!b) return;
        type = b.dataset.tv;
        tt.querySelectorAll('button').forEach(x => x.classList.toggle('on', x == b));
        sb.querySelector('#fc').innerHTML = catOpts(
          type,
          type == 'income' ? 'Income' : type == 'transfer' ? 'Transfer' : 'Food'
        );
        sb.querySelector('#ftol').style.display = type == 'transfer' ? '' : 'none';
        sb.querySelector('#fal').textContent = type == 'transfer' ? 'From' : 'Account';
        catTouched = false;
      });
      let lastCat = sb.querySelector('#fc').value;
      sb.querySelector('#fc').addEventListener('change', e => {
        const el = e.target;
        if (el.value == '__new') {
          el.value = lastCat;
          newCatSheet(name => {
            el.innerHTML = catOpts('expense', name);
            el.value = name;
            lastCat = name;
            catTouched = true;
            delete el.dataset.eng;
            sb.querySelector('#fsug').textContent = '';
          });
          return;
        }
        lastCat = el.value;
        catTouched = true;
        delete el.dataset.eng;
      });
      sb.querySelector('#fm').addEventListener('input', e => {
        if (catTouched || type == 'transfer') return;
        const s = suggestCat(e.target.value, type);
        if (e.target.value.length > 2 && !s.review) {
          const sel = sb.querySelector('#fc');
          const sm = type == 'income' ? 'Income' : mainOf(s.cat);
          if ([...sel.options].some(o => o.value == sm)) {
            sel.value = sm;
            sel.dataset.eng = s.cat;
            sb.querySelector('#fsug').textContent = 'Suggested ' + sm + ' · ' + s.by;
          }
        } else sb.querySelector('#fsug').textContent = '';
      });
      sb.querySelector('#fac').addEventListener('change', e => {
        const c = S.cards.some(x => x.id == e.target.value);
        if (c) sb.querySelector('#fme').value = 'Credit card';
        else if (e.target.value == 'cash') sb.querySelector('#fme').value = 'Cash';
      });
      sb.querySelector('#fa').addEventListener('input', () => ferr(sb, ''));
    },
    onOk(sb) {
      const raw = fv(sb, '#fa');
      const ae = amtErr(raw, 'Amount');
      if (ae) return ferr(sb, ae);
      const amt = Math.round(parseFloat(raw));
      if (amt < 1) return ferr(sb, 'Amount must be at least ₹1.');
      const mer = fv(sb, '#fm');
      const date = fv(sb, '#fd');
      if (!mer) return ferr(sb, 'Add a title, like the merchant name.');
      if (!validDate(date)) return ferr(sb, 'Choose a valid date.');
      const to = fv(sb, '#fto');
      const acct = fv(sb, '#fac');
      const learnIt = o => {
        if (catTouched && type != 'transfer') {
          S.learn = S.learn || {};
          S.learn[normMer(o.mer)] = { cat: o.cat, at: TD };
        }
      };
      if (type == 'transfer' && (!to || to == acct))
        return ferr(sb, 'Choose a different account to transfer to.');
      const pk = fv(sb, '#fc');
      if (pk == '__new') return ferr(sb, 'Choose a category.');
      const eng = sb.querySelector('#fc').dataset.eng || t.cat;
      const o = {
        type,
        amt,
        mer,
        cat: catFromPick(type, pk, eng),
        sub: t.sub || '',
        acct,
        to: type == 'transfer' ? to : '',
        method: fv(sb, '#fme'),
        date,
        time: fv(sb, '#fti') || '12:00',
        tags: fv(sb, '#ftg')
          .split(',')
          .map(x => x.trim().replace(/^#/, ''))
          .filter(Boolean),
        note: fv(sb, '#fn'),
      };
      learnIt(o);
      if (
        isNew &&
        type == 'expense' &&
        sb.querySelector('#fot') &&
        sb.querySelector('#fot').checked
      ) {
        const id = uid('oa');
        S.otherAssets.push({ id, type: 'Other', name: mer, val: amt, cost: amt, inv: false, date });
        o.type = 'transfer';
        o.cat = 'Transfer';
        o.to = 'oa:' + id;
        o.sub = '';
        audit('Added one-time purchase', mer + ' ' + amt);
      }
      if (isNew) {
        const n = {
          id: uid('t'),
          ...o,
          ref: t.ref || '',
          src: t.src && t.src != 'demo' ? t.src : 'manual',
          receipt: t.receipt || '',
          loan: '',
          rec: t.rec || '',
          recId: t.recId || '',
        };
        n.fp = fpOf(n);
        const dupe =
          findDup({ type, amt, date, acct, to: o.to, mer, ref: t.ref || '' }) ||
          (S.txns.find(x => x.fp == n.fp)
            ? { lvl: 'likely', tx: S.txns.find(x => x.fp == n.fp) }
            : null);
        const rp = fv(sb, '#frp');
        const commit = () => {
          if (
            rp &&
            rp != 'Never' &&
            type != 'transfer' &&
            !S.recurring.some(r => normMer(r.name) == normMer(mer))
          ) {
            S.recurring.push({
              id: uid('r'),
              name: mer,
              cat: o.cat,
              sub: o.sub,
              amt,
              day: +date.slice(8),
              method: o.method,
              acct: o.acct,
              freq: rp,
              type,
              startM: mkOf(date),
              key: '',
            });
            setTimeout(
              () =>
                toast(
                  'Also scheduled as a ' +
                    rp.toLowerCase() +
                    ' ' +
                    (type == 'income' ? 'income' : 'payment'),
                  null,
                  'repeat'
                ),
              2700
            );
          }
          S.txns.unshift(n);
          S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
          audit('Added transaction', n.mer + ' ' + n.amt);
          save();
          closeSheet();
          rr();
          toast(
            (type == 'income' ? 'Income' : type == 'transfer' ? 'Transfer' : 'Expense') +
              ' saved · ' +
              M(amt, { show: true }),
            () => {
              S.txns = S.txns.filter(x => x != n);
              save();
              rr();
            }
          );
          budgetAlert(n);
          if (t.onSaved) t.onSaved(n);
        };
        if (dupe) {
          const x = dupe.tx;
          const srcN =
            {
              import: 'a statement import',
              sms: 'a bank SMS',
              manual: 'a manual entry',
              recurring: 'a recurring payment',
              demo: 'your data',
            }[x.src] || 'your data';
          ask(
            dupe.lvl == 'possible' ? 'Looks similar to an existing record' : 'Possible duplicate',
            `${esc(x.mer)} · ${M(x.amt, { show: true })} · ${dlab(x.date)} · ${esc(acctName(x.acct))} already exists (from ${srcN}). ${dupe.lvl == 'exact' ? 'It has the same reference number.' : dupe.lvl == 'likely' ? 'Same account, date, amount and similar caption.' : 'Same amount within 2 days.'} Save anyway?`,
            'Save anyway'
          ).then(ok => ok && commit());
          return false;
        }
        commit();
        return false;
      }
      const x = byId(S.txns, t.id);
      Object.assign(x, o);
      x.fp = x.ref ? 'ref:' + x.ref : fpOf(x);
      S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      audit('Edited transaction', x.mer + ' ' + x.amt);
      save();
      rr();
      toast('Changes saved');
    },
  });
}

function budgetAlert(t) {
  if (t.type != 'expense') return;
  const b = S.budgets.find(x => x.cat == mainOf(t.cat));
  if (!b) return;
  const bi = budInfo(b);
  const th = [
    [100, 'exceeded'],
    [95, '95% used'],
    [85, '85% used'],
    [70, '70% used'],
  ].find(([p]) => bi.pct >= p);
  if (th)
    setTimeout(() => toast(`${b.cat} budget ${th[1]} · ${M(bi.left)} left`, null, 'gauge'), 2700);
}
