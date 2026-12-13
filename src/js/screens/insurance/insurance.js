/**
 * Insurance
 *
 * Policies and premium reminders.
 */

let SHOWPOL = {};

/** The next renewal date of a policy: this year's, or next year's if it has already passed. */
function policyRenewal(p) {
  let d = dayK(CURM.slice(0, 4) + '-' + pad(p.month), p.day);
  if (d < TD) d = dayK(+CURM.slice(0, 4) + 1 + '-' + pad(p.month), p.day);
  return d;
}

SC.insurance = () => ({
  title: 'Insurance',
  right: `<button class="nbtn" data-act="addPol" aria-label="Add policy">${ic('plus')}</button>`,
  body: insuranceEmptyState() + insuranceOverview(),
});

function insuranceEmptyState() {
  if (S.insurance.length) return '';
  return (
    empty('shield', 'No policies yet', 'Add a policy to see premiums and renewal dates.') +
    `<button class="btn" data-act="addPol">${ic('plus')} Add a policy</button>`
  );
}

/** Totals, the renewals list and the masked-number note; nothing when there are no policies. */
function insuranceOverview() {
  if (!S.insurance.length) return '';
  // The sections are joined with a newline and a space, exactly as the old single template did.
  return [
    insuranceTotals(),
    insuranceRenewals(),
    note('Policy numbers are masked. Showing one asks for your passcode.', 'lock'),
  ].join('\n ');
}

/** Two tiles: yearly premiums and life cover. */
function insuranceTotals() {
  const lifeCover = sum(
    S.insurance.filter(p => /life/i.test(p.type)),
    p => p.cover
  );
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Yearly premiums</div>`,
      `<div class="v">${M(sum(S.insurance, p => p.premium))}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Life cover</div>`,
      `<div class="v">${MS(lifeCover)}</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Policies in order of their next renewal. */
function insuranceRenewals() {
  const rows = S.insurance
    .slice()
    .sort((a, b) => policyRenewal(a).localeCompare(policyRenewal(b)))
    .map(p =>
      li({
        icon: ibx(
          p.type == 'Health' ? 'heart-pulse' : p.type == 'Vehicle' ? 'car' : 'shield',
          '#4C7A9A'
        ),
        t1: esc(p.provider),
        t2:
          p.type +
          ' · renews ' +
          dlab(policyRenewal(p)) +
          ' · in ' +
          ddiff(TD, policyRenewal(p)) +
          ' days',
        rt: M(p.premium),
        act: 'polView',
        ds: `data-id="${p.id}"`,
        chev: 1,
      })
    )
    .join('');
  return `<div class="sh">Upcoming renewals</div><div class="list">${rows}</div>`;
}

A.polView = d => {
  const p = byId(S.insurance, d.id);
  const paid = S.txns.filter(
    t => t.cat == 'Insurance' && normMer(t.mer).startsWith(normMer(p.provider).slice(0, 5))
  );
  const show = SHOWPOL[p.id];
  sheet({
    title: p.type + ' insurance',
    body: policyViewBody(p, paid, show),
  });
};

/** Sheet body for one policy: details with a masked number, then its premium history. */
function policyViewBody(p, paid, show) {
  const number = show ? esc(p.policy) : '•••• ' + esc(p.policy.slice(-4));
  const history = paid.length
    ? paid.map(t => txRow(t)).join('')
    : empty('receipt', 'No premium payments found');
  // The two parts are joined with a newline and a space, exactly as the old single template did.
  return [
    [
      [
        `<div class="card">`,
        `<b style="font-size:17px">${esc(p.name)}</b>`,
        `<div class="sub small">${esc(p.provider)}</div>`,
      ].join(''),
      [
        `<div class="row" style="margin-top:8px">`,
        `<span>Policy number</span>`,
        `<span class="flex">`,
        `<span class="num">${number}</span>`,
        `<button class="lnk" data-act="polShow" data-id="${p.id}">`,
        show ? 'Hide' : 'Show',
        `</button>`,
        `</span>`,
        `</div>`,
      ].join(''),
      `<div class="row"><span>Cover</span><b class="num">${M(p.cover)}</b></div>`,
      `<div class="row"><span>Premium</span><b class="num">${M(p.premium)} a year</b></div>`,
      `<div class="row"><span>Renews</span><b>${p.day} ${MFULL[p.month - 1]}</b></div>`,
      `<div class="row"><span>Nominee</span><span>${esc(p.nominee)}</span></div></div>`,
    ].join(''),
    [
      `<div class="sh">Premium history</div>`,
      `<div class="list">${history}</div>`,
      `<button class="btn danger" data-act="delPol" data-id="${p.id}">Delete policy</button>`,
    ].join(''),
  ].join('\n ');
}

A.polShow = d => {
  if (!SHOWPOL[d.id]) {
    closeSheet();
    (S.set.pinSet
      ? verifyPad({ sub: 'Confirm it’s you to show the policy number' })
      : ask('Show policy number?', 'It hides again after 30 seconds.', 'Show')
    ).then(ok => {
      if (ok) {
        SHOWPOL[d.id] = 1;
        A.polView(d);
        setTimeout(() => {
          SHOWPOL[d.id] = 0;
        }, 30000);
      }
    });
  } else {
    SHOWPOL[d.id] = 0;
    closeSheet();
    A.polView(d);
  }
};

A.delPol = async d => {
  if (!(await ask('Delete policy?', '', 'Delete', true))) return;
  S.insurance = S.insurance.filter(p => p.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Policy deleted');
};

/** Sheet body for adding a policy. */
function policyFormBody() {
  const types = ['Health', 'Life', 'Term life', 'Vehicle', 'Other']
    .map(t => `<option>${t}</option>`)
    .join('');
  return [
    [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Type</span>`,
      `<select id="pt">${types}</select>`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Provider</span>`,
      `<input id="pp">`,
      `</label>`,
      `<label>`,
      `<span>Plan name</span>`,
      `<input id="pn">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Policy no.</span>`,
      `<input id="pno" autocomplete="off">`,
      `</label>`,
      `<label>`,
      `<span>Cover ₹</span>`,
      `<input id="pc2" type="number">`,
      `</label>`,
    ].join(''),
    `<label><span>Premium ₹/yr</span><input id="ppr" type="number"></label>`,
    [
      `<label>`,
      `<span>Renewal date</span>`,
      `<input id="pd2" type="date" min="${TD}">`,
      `</label>`,
      `<label>`,
      `<span>Nominee</span>`,
      `<input id="pnm">`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

A.addPol = () =>
  sheet({
    title: 'Add policy',
    ok: 'Save',
    body: policyFormBody(),
    onOk(sb) {
      const o = {
        type: fv(sb, '#pt'),
        provider: fv(sb, '#pp'),
        name: fv(sb, '#pn') || fv(sb, '#pt'),
        policy: fv(sb, '#pno'),
        cover: +fv(sb, '#pc2'),
        premium: +fv(sb, '#ppr'),
        nominee: fv(sb, '#pnm') || '—',
      };
      const d = fv(sb, '#pd2');
      if (!o.provider) return ferr(sb, 'Enter the provider.');
      if (!(o.premium > 0)) return ferr(sb, 'Enter the yearly premium.');
      if (!d) return ferr(sb, 'Choose the renewal date.');
      o.month = +d.slice(5, 7);
      o.day = +d.slice(8);
      S.insurance.push({ id: uid('i'), ...o });
      audit('Added policy', o.provider);
      save();
      rr();
      toast('Policy added');
    },
  });
