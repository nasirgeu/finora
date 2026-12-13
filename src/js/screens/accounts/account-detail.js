/**
 * Account detail
 *
 * One account: balance, transactions, match-to-real-balance.
 */

A.addAcct = () => {
  if (SHEETS.length) closeSheet();
  sheet({
    title: 'Add account',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Name</span>`,
      `<input id="an" placeholder="Kotak Savings">`,
      `</label>`,
      `<label>`,
      `<span>Type</span>`,
      `<select id="ak">`,
      ACCTYPES.map(t => `<option>${t}</option>`).join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Bank or provider</span>`,
      `<input id="apv" placeholder="Kotak Mahindra Bank">`,
      `</label>`,
      `<label>`,
      `<span>Last 4 digits</span>`,
      `<input id="al" maxlength="4" inputmode="numeric" placeholder="Optional">`,
      `</label>`,
      `<label>`,
      `<span>Opening balance ₹</span>`,
      `<input id="ab" type="number">`,
      `</label>`,
      `</div>`,
      `</div>`,
      `<p`,
      ` class="hint">The opening balance is what the account holds before the transactions you record in Finora.</p>`,
    ].join(''),
    onOk(sb) {
      const n = fv(sb, '#an');
      const b = +fv(sb, '#ab');
      if (!n) return ferr(sb, 'Enter a name.');
      if (S.accounts.some(a => normMer(a.name) == normMer(n)))
        return ferr(sb, 'An account with this name already exists.');
      if (fv(sb, '#ab') === '' || isNaN(b)) return ferr(sb, 'Enter the opening balance.');
      const ty = fv(sb, '#ak');
      S.accounts.push({
        id: uid('a'),
        name: n,
        type: ty,
        provider: fv(sb, '#apv'),
        kind: ty == 'Cash wallet' ? 'Cash' : 'Bank',
        sub: ty + (fv(sb, '#al') ? ' ••' + fv(sb, '#al') : ''),
        last: fv(sb, '#al'),
        open: b,
      });
      audit('Added account', n);
      save();
      rr();
      toast('Account added');
    },
  });
};

SC.account = p => {
  const a = byId(S.accounts, p.id);
  if (!a) return { title: 'Account', body: empty('landmark', 'This account no longer exists') };
  const bal = acctBal(a.id);
  const tx = S.txns.filter(t => t.acct == a.id || t.to == a.id);
  const ks = agg().keys.slice(-12);
  const bs = ks.map(k => acctBal(a.id, k == CURM ? TD : dayK(k, 31)));
  return {
    title: a.name,
    right: [
      `<button class="lnk" style="font-size:17px;padding:8px" data-act="editAcct" data-id="${a.id}">Edit</button>`,
    ].join(''),
    body: [
      `<div class="card">`,
      `<div class="tiny sub">`,
      `${esc(a.type || a.kind)}${a.provider ? ' · ' + esc(a.provider) : ''}${a.last ? ' · ••' + esc(a.last) : ''}`,
      `</div>`,
      `<div class="big num">${M(bal)}</div>`,
      `<div class="small sub">Opening balance ${M(a.open || 0)} on ${dlab(S.start + '-01')} · ${tx.length} transactions</div>`,
      `<div style="margin-top:10px">`,
      cLine({
        labels: ks.map(mlab),
        series: [{ name: 'Balance', col: '#3A7BD5', vals: bs, area: true }],
        h: 120,
      }),
      `</div>`,
      `</div>\n <div class="${isDemo() ? 'g2' : ''}">`,
      isDemo()
        ? `<button class="btn sec" ${gp('reconcile', { acct: a.id })}>${ic('scale')}Reconcile</button>`
        : '',
      `<button class="btn sec" data-act="acctFilter" data-id="${a.id}">`,
      `${ic('list')}All activity</button>`,
      `</div>\n <button class="btn sec" style="margin-top:12px" data-act="matchBal" data-id="${a.id}">`,
      `${ic('equal')}Match to my real balance</button>\n <div class="sh">`,
      `<span>Recent activity</span>`,
      `<span>${tx.length}</span>`,
      `</div>`,
      `<div class="list">`,
      tx
        .slice(0, 15)
        .map(t => {
          const r = txRow(t);
          return t.to == a.id
            ? r.replace('−₹', '+₹').replace('class="num "', 'class="num pos"')
            : r;
        })
        .join(''),
      `</div>`,
    ].join(''),
  };
};

A.matchBal = d => {
  const a = byId(S.accounts, d.id);
  if (!a) return;
  const cur = acctBal(a.id);
  sheet({
    title: 'Match to real balance',
    ok: 'Adjust',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Balance in your bank app ₹</span>`,
      `<input id="mbv" type="number" inputmode="decimal" data-neg="1">`,
      `</label>`,
      `</div>`,
      `</div>`,
      `<p class="hint">Finora shows ${M(cur, { show: true })} from the opening balance and transactions. If your real balance differs, the gap is money Finora hasn’t seen. Matching changes only the opening balance; no transactions are added, and you can undo it.</p>`,
    ].join(''),
    onOk(sb) {
      const v = fv(sb, '#mbv');
      if (v === '' || !isFinite(+v)) return ferr(sb, 'Enter your balance.');
      const gap = Math.round(+v) - Math.round(cur);
      if (!gap) {
        return;
      }
      const old = a.open || 0;
      a.open = old + gap;
      audit('Matched balance', a.name + ' gap ' + gap);
      save();
      rr();
      toast(
        'Opening balance changed by ' + (gap > 0 ? '+' : '−') + '₹' + fmtN(Math.abs(gap)),
        () => {
          a.open = old;
          save();
          rr();
        }
      );
    },
  });
};

A.acctFilter = d => {
  TXF = { ...TXF, accts: [d.id], cats: [], type: 'all', q: '' };
  goTab('txns', 'txns');
};
