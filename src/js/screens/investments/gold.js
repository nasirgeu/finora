/**
 * Gold
 *
 * Holdings and the owner-entered gold rate.
 */

/** Subtitle: says the rate is entered by the owner (or flagged as manual in demo mode). */
function goldSub() {
  return isDemo() ? '<span class="demo">Manual rate · not live</span>' : 'Rate entered by you';
}

/** The "+" button in the Gold header. */
function goldAddButton() {
  return `<button class="nbtn" data-act="addGold" aria-label="Add gold">${ic('plus')}</button>`;
}

/** What the Gold screen shows before any gold has been added. */
function goldEmptyBody() {
  return (
    empty(
      'gem',
      'No gold yet',
      'Add coins, bars or jewellery. Its value uses the 24K rate you enter.'
    ) + `<button class="btn" data-act="addGold">${ic('plus')} Add gold</button>`
  );
}

/** Start of the totals card: total weight, estimated value and gain. The card stays open. */
function goldTotalsHead(g) {
  const gain = g.val - g.inv;
  return [
    [
      `<div class="card">`,
      `<div class="g2">`,
      `<div>`,
      `<div class="tiny sub">Total holding</div>`,
      `<div class="big num">`,
      `${g.g.toFixed(2)} g</div>`,
      `</div>`,
    ].join(''),
    [
      `<div style="text-align:right">`,
      `<div class="tiny sub">Estimated value</div>`,
      `<div class="mid2 num">${M(g.val)}</div>`,
    ].join(''),
    [
      `<div class="small ${g.val >= g.inv ? 'pos' : 'neg'}">`,
      `${MS(gain, { plus: true })} (${PS((gain / g.inv) * 100)})</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Rest of the totals card: the 24K rate (with an edit button) and the 22K / 18K rates. Closes the card. */
function goldRateRows(rateSet) {
  const source = rateSet ? ' · ' + esc(S.goldRate.src) : '';
  const button = rateSet
    ? '₹' + fmtN(S.goldRate.k24) + '/g · Edit'
    : 'Not set · Enter today’s rate';
  const purity = rateSet
    ? [
        `<div class="row small">`,
        `<span class="sub">22K · 18K (by purity)</span>`,
        `<span class="num">₹${fmtN(goldRate(22))} · ₹${fmtN(goldRate(18))}`,
        `</span>`,
        `</div>`,
      ].join('')
    : '';
  return [
    `<div class="row small" style="margin-top:8px"><span class="sub">24K rate${source}</span>`,
    `<button class="lnk" data-act="goldRate">${button}</button></div>${purity}</div>`,
  ].join('');
}

/** One holding row: type, weight and purity, purchase details, value and return. */
function goldHoldingRow(x) {
  return li({
    icon: ibx('gem', '#C2872B'),
    t1: esc(x.type) + ' · ' + x.g + ' g · ' + x.karat + 'K',
    t2: 'Bought ' + dlab(x.date) + ' for ' + M(x.price) + (x.note ? ' · ' + esc(x.note) : ''),
    rt: `<span class="num">${M(x.val)}</span>`,
    rt2: `<span class="${x.gain >= 0 ? 'pos' : 'neg'}">${PS(x.ret)}</span>`,
    act: 'editGold',
    ds: `data-id="${x.id}"`,
  });
}

/** The "Holdings" heading and list. */
function goldHoldingsList(g) {
  return `<div class="sh">Holdings</div><div class="list">${g.h.map(goldHoldingRow).join('')}</div>`;
}

/** Note on how the estimated value is worked out and why resale is lower. */
function goldValueNote() {
  return note(
    'Estimated value = weight × purity × today’s rate. Actual resale is usually lower: jewellers deduct making charges and 2–10% on buy-back.',
    'scale'
  );
}

/** Body of the Gold screen once there is gold: totals, rates, holdings and a note. */
function goldBody(g, rateSet) {
  // The sections are joined with a newline and a space, exactly as the old single template did.
  return [goldTotalsHead(g), goldRateRows(rateSet), goldHoldingsList(g), goldValueNote()].join(
    '\n '
  );
}

SC.gold = () => {
  const g = goldAll();
  if (!g.h.length)
    return {
      title: 'Gold',
      sub: goldSub(),
      right: goldAddButton(),
      body: goldEmptyBody(),
    };
  const rateSet = isDemo() || /^Entered/.test(S.goldRate.src || '');
  return {
    title: 'Gold',
    sub: goldSub(),
    right: goldAddButton(),
    body: goldBody(g, rateSet),
  };
};

/** Sheet body for the 24K gold rate (demo mode adds a button to simulate an update). */
function goldRateBody() {
  const simulate = isDemo()
    ? '<button class="btn sec" data-act="goldSim">' +
      ic('refresh-cw') +
      ' Simulate a rate update</button>'
    : '';
  return [
    [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>24K per gram</span>`,
      `<input id="gr" type="number" inputmode="numeric" value="${S.goldRate.k24}">`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<p`,
      ` class="hint">Enter today’s 24K rate from your jeweller or a published rate. 22K and 18K are calculated from purity.</p>`,
      `${simulate}`,
    ].join(''),
  ].join('');
}

A.goldRate = () =>
  sheet({
    title: 'Gold rate',
    ok: 'Save',
    body: goldRateBody(),
    onOk(sb) {
      const v = +fv(sb, '#gr');
      if (!(v > 1000 && v < 100000))
        return ferr(sb, 'Enter a rate between ₹1,000 and ₹1,00,000 per gram.');
      S.goldRate = { k24: v, at: TD, src: 'Entered by you on ' + dlab(TD) };
      save();
      rr();
      toast('Gold rate updated');
    },
  });

A.goldSim = () => {
  S.goldRate = {
    k24: Math.round(S.goldRate.k24 * (1 + (Math.random() - 0.45) * 0.02)),
    at: TD,
    src: 'Simulated update ' + new Date().toTimeString().slice(0, 5),
  };
  save();
  closeSheet();
  rr();
  toast('Gold rate updated (simulated)');
};

/** Sheet body for adding or editing a gold holding. */
function goldFormBody(x, isNew) {
  const types = GOLDTYPES.map(t => `<option ${t == x.type ? 'selected' : ''}>${t}</option>`).join(
    ''
  );
  const purity = [24, 22, 18]
    .map(k =>
      [
        `<option value="${k}" ${k == x.karat ? 'selected' : ''}>`,
        `${k}K (${((k / 24) * 100).toFixed(1)}%)</option>`,
      ].join('')
    )
    .join('');
  const remove = isNew
    ? ''
    : `<button class="btn danger" data-act="delGold" data-id="${x.id}">Delete holding</button>`;
  return [
    `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
    `<label><span>Type</span><select id="gt">${types}</select></label>`,
    `<label><span>Purity</span><select id="gk">${purity}</select></label>`,
    [
      `<label>`,
      `<span>Weight (g)</span>`,
      `<input id="gg" type="number" step="0.01" inputmode="decimal" value="${x.g}">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Price paid ₹</span>`,
      `<input id="gp" type="number" inputmode="numeric" value="${x.price}">`,
      `</label>`,
    ].join(''),
    `<label><span>Bought on</span><input id="gd" type="date" value="${x.date}" max="${TD}"></label>`,
    `<label><span>Note</span><input id="gn" value="${esc(x.note)}" placeholder="Optional"></label>`,
    `</div></div>${remove}`,
  ].join('');
}

function goldForm(x) {
  const isNew = !x;
  x = x || { type: '24K gold', karat: 24, g: '', price: '', date: TD, note: '' };
  sheet({
    title: isNew ? 'Add gold' : 'Edit gold',
    ok: 'Save',
    body: goldFormBody(x, isNew),
    onOk(sb) {
      const g = +fv(sb, '#gg');
      const pr = +fv(sb, '#gp');
      if (!(g > 0)) return ferr(sb, 'Enter the weight in grams.');
      if (!(pr > 0)) return ferr(sb, 'Enter the price you paid.');
      const o = {
        type: fv(sb, '#gt'),
        karat: +fv(sb, '#gk'),
        g,
        price: pr,
        date: fv(sb, '#gd') || TD,
        note: fv(sb, '#gn'),
      };
      if (isNew) S.gold.push({ id: uid('g'), ...o });
      else Object.assign(byId(S.gold, x.id), o);
      audit(isNew ? 'Added gold' : 'Edited gold', o.type + ' ' + g + 'g');
      save();
      rr();
      toast('Gold holding saved');
    },
  });
}

A.addGold = () => {
  if (SHEETS.length) closeSheet();
  goldForm();
};

A.editGold = d => goldForm(byId(S.gold, d.id));

A.delGold = async d => {
  if (
    !(await ask('Delete this holding?', 'It will be removed from your net worth.', 'Delete', true))
  )
    return;
  S.gold = S.gold.filter(g => g.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Holding deleted');
};
