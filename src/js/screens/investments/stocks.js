/**
 * Stocks and ETFs
 *
 * Holdings with manually entered prices.
 */

SC.stocks = () => {
  const H = S.stocks.map(s => ({ ...s, inv: s.qty * s.avg, val: s.qty * s.price }));
  const inv = sum(H, x => x.inv);
  const val = sum(H, x => x.val);
  return {
    title: 'Stocks and ETFs',
    sub: 'Prices entered by you',
    right: [
      `<button class="nbtn" data-act="${isDemo() ? 'stkRefresh' : 'stkUpdate'}" aria-label="Update prices">`,
      ic(isDemo() ? 'refresh-cw' : 'pencil'),
      `</button>`,
      `<button class="nbtn" data-act="addStock" aria-label="Add" style="margin-left:6px">${ic('plus')}</button>`,
    ].join(''),
    body: H.length
      ? [
          `<div class="card">`,
          `<div class="tiny sub">Market value</div>`,
          `<div class="big num">${M(val)}</div>`,
          `<div class="small ${val >= inv ? 'pos' : 'neg'}">`,
          `${MS(val - inv, { plus: true })} (${PS(((val - inv) / inv) * 100)}) on ${MS(inv)} invested</div>`,
          `<div class="tiny sub" style="margin-top:6px">`,
          `${ic('clock', '')} `,
          isDemo()
            ? 'Prices updated ' + esc(S.stockAt || '—') + ' · simulated, not live'
            : S.stockAt
              ? 'Prices as of ' + esc(S.stockAt) + ' · entered by you'
              : 'Prices not updated yet · tap ↻ to enter them',
          `</div>`,
          `</div>\n <div class="list">`,
          H.map(s =>
            li({
              icon: ibx('trending-up', s.type == 'ETF' ? '#0FA3B1' : '#3A7BD5'),
              t1: esc(s.name) + ' <span class="pill">' + s.type + '</span>',
              t2:
                s.qty +
                ' × avg ₹' +
                fmtN(s.avg) +
                ' · now ₹' +
                fmtN(s.price) +
                (s.date ? ' · CAGR ' + P(cagr(s.inv, s.val, s.date)) : ''),
              rt: M(s.val),
              rt2: `<span class="${s.val >= s.inv ? 'pos' : 'neg'}">${MS(s.val - s.inv, { plus: true })}</span>`,
              act: 'editStock',
              ds: `data-id="${s.id}"`,
            })
          ).join(''),
          `</div>`,
        ].join('') +
        note(
          'Brokers don’t offer a free personal API, so Finora never fetches prices. Tap the pencil to enter today’s prices.',
          'info'
        )
      : empty('trending-up', 'No stocks or ETFs yet', 'Add shares or ETFs you hold.') +
        `<button class="btn" data-act="addStock">${ic('plus')} Add a holding</button>`,
  };
};

A.stkUpdate = () => {
  if (!S.stocks.length) {
    toast('Add a holding first');
    return;
  }
  sheet({
    title: 'Update prices',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      S.stocks
        .map(s =>
          [
            `<label>`,
            `<span>${esc(s.name)}</span>`,
            `<input data-sp="${s.id}" type="number" step="0.01" inputmode="decimal" value="${s.price}">`,
            `</label>`,
          ].join('')
        )
        .join(''),
      `</div>`,
      `</div>`,
      `<p`,
      ` class="hint">Enter each holding’s latest price. Finora uses exactly what you enter and never fetches prices.</p>`,
    ].join(''),
    onOk(sb) {
      const ins = [...sb.querySelectorAll('[data-sp]')];
      if (ins.some(i => !(+i.value > 0))) return ferr(sb, 'A price must be a number above 0.');
      ins.forEach(i => {
        byId(S.stocks, i.dataset.sp).price = +i.value;
      });
      S.stockAt = dlab(TD);
      audit('Updated stock prices', ins.length + ' holdings');
      save();
      rr();
      toast('Prices saved');
    },
  });
};

A.stkRefresh = () => {
  const R = Math.random;
  S.stocks.forEach(
    s => (s.price = Math.round(s.price * (1 + (R() + R() + R() - 1.5) * 0.02) * 10) / 10)
  );
  const d = new Date();
  S.stockAt = relDay(TD) + ', ' + d.getHours() + ':' + pad(d.getMinutes());
  save();
  rr();
  toast('Prices refreshed (simulated)', null, 'refresh-cw');
};

function stockForm(x) {
  const isNew = !x;
  x = x || { name: '', qty: '', avg: '', price: '', type: 'Stock' };
  sheet({
    title: isNew ? 'Add holding' : 'Edit holding',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Type</span>`,
      `<select id="st">`,
      ['Stock', 'ETF'].map(t => `<option ${t == x.type ? 'selected' : ''}>${t}</option>`).join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Name</span>`,
      `<input id="sn" value="${esc(x.name)}" placeholder="Nifty BeES">`,
      `</label>`,
      `<label>`,
      `<span>Quantity</span>`,
      `<input id="sq2" type="number" value="${x.qty}">`,
      `</label>`,
      `<label>`,
      `<span>Avg price ₹</span>`,
      `<input id="sav" type="number" value="${x.avg}">`,
      `</label>`,
      `<label>`,
      `<span>Current price ₹</span>`,
      `<input id="spr" type="number" value="${x.price}">`,
      `</label>`,
      `<label>`,
      `<span>Bought on</span>`,
      `<input id="sdt" type="date" value="${x.date || TD}" max="${TD}">`,
      `</label>`,
      `</div>`,
      `</div>`,
      isNew
        ? ''
        : `<button class="btn danger" data-act="delStock" data-id="${x.id}">Delete</button>`,
    ].join(''),
    onOk(sb) {
      const o = {
        type: fv(sb, '#st'),
        name: fv(sb, '#sn'),
        qty: +fv(sb, '#sq2'),
        avg: +fv(sb, '#sav'),
        price: +fv(sb, '#spr'),
        date: fv(sb, '#sdt') || TD,
      };
      if (!o.name || !(o.qty > 0) || !(o.avg > 0) || !(o.price > 0))
        return ferr(sb, 'Fill in name, quantity and both prices.');
      if (isNew) S.stocks.push({ id: uid('k'), ...o });
      else Object.assign(byId(S.stocks, x.id), o);
      save();
      rr();
      toast('Holding saved');
    },
  });
}

A.addStock = () => {
  if (SHEETS.length) closeSheet();
  stockForm();
};

A.editStock = d => stockForm(byId(S.stocks, d.id));

A.delStock = d => {
  S.stocks = S.stocks.filter(s => s.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Deleted');
};
