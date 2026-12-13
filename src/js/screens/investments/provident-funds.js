/**
 * PPF and EPF
 *
 * Balances, deposits and manual balance override.
 */

/** Start of the PPF balance card: balance (calculated or entered) and interest accrued so far. The card stays open. */
function ppfBalanceHead(c, bal) {
  const label = S.ppf.manual
    ? 'Balance (entered ' + dlab(S.ppf.manual.d) + ')'
    : 'Calculated balance';
  return [
    `<div class="card"><div class="tiny sub">${label}</div><div class="big num">${M(bal)}</div>`,
    `<div class="small sub">+ ${M(c.accr)} interest accrued this year, credited on 31 March</div>`,
  ].join('');
}

/** Rest of the PPF card: this year's contribution against the 1.5 lakh limit. Closes the card. */
function ppfContributionLimit(c, fy) {
  const left =
    c.fyc >= 150000
      ? 'Yearly limit reached'
      : M(150000 - c.fyc) +
        ' more allowed this year · deposit by the 5th to earn that month’s interest';
  return [
    [
      `<div style="margin:12px 0 4px" class="flex small">`,
      `<span class="grow">`,
      `${fyLab(fy)} contribution</span>`,
      `<b class="num">`,
      `${M(c.fyc)} / ₹1,50,000</b>`,
      `</div>`,
    ].join(''),
    `${bar(c.fyc / 1500)}<div class="tiny sub" style="margin-top:4px">${left}</div></div>`,
  ].join('');
}

/** Two tiles: when the PPF was opened and when it matures. */
function ppfDateTiles(yrsLeft) {
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Opened</div>`,
      `<div class="v">${dlab(S.ppf.opened)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Matures</div>`,
      `<div class="v">${dlab(S.ppf.maturity)}</div>`,
      `<div class="tiny sub">`,
      `${yrsLeft.toFixed(1)} years left</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** One financial-year row of the PPF history; accrued interest is starred. */
function ppfHistoryRow(h) {
  return [
    `<tr>`,
    `<td>${fyLab(h.fy).replace('FY ', '')}</td>`,
    `<td>${MS(h.open)}</td>`,
    `<td>${MS(h.contrib)}</td>`,
    `<td>`,
    `${MS(h.int)}${h.accr ? '*' : ''}`,
    `</td>`,
    `<td>${MS(h.close)}</td>`,
    `</tr>`,
  ].join('');
}

/** The "Contribution history" heading and table, latest year first. */
function ppfHistoryTable(c) {
  const rows = c.hist.slice().reverse().map(ppfHistoryRow).join('');
  return [
    [
      `<div class="sh">Contribution history</div>`,
      `<div class="card" style="padding:8px 12px">`,
      `<table class="tb">`,
      `<thead>`,
      `<tr>`,
      `<th>Year</th>`,
      `<th>Opening</th>`,
      `<th>Deposit</th>`,
      `<th>Interest</th>`,
      `<th>Closing</th>`,
      `</tr>`,
      `</thead>`,
    ].join(''),
    [
      `<tbody>${rows}</tbody>`,
      `</table>`,
      `<div class="tiny sub" style="padding:6px 0">* accrued, not yet credited</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Add-deposit and update-balance buttons, with a note on where PPF balances come from. */
function ppfActions() {
  return [
    [
      `<div class="g2">`,
      `<button class="btn sec" data-act="ppfAdd">`,
      `${ic('plus')}Add deposit</button>`,
      `<button class="btn sec" data-act="ppfBal">`,
      `${ic('pencil')}Update balance</button>`,
      `</div>`,
    ].join(''),
    [
      `<p class="hint"`,
      ` style="margin-top:12px">There is no official API for PPF balances. Update from your bank or post office passbook; Finora adds deposits recorded after that date.</p>`,
    ].join(''),
  ].join('');
}

SC.ppf = () => {
  const c = ppfCalc();
  const bal = ppfBal();
  const fy = fyOf(CURM);
  const yrsLeft = ddiff(TD, S.ppf.maturity) / 365;
  return {
    title: 'PPF',
    sub: 'Public Provident Fund · ' + S.ppf.rate + '% (rate set quarterly by the government)',
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [
      ppfBalanceHead(c, bal),
      ppfContributionLimit(c, fy),
      ppfDateTiles(yrsLeft),
      ppfHistoryTable(c),
      ppfActions(),
    ].join('\n '),
  };
};

A.ppfAdd = () =>
  txForm(
    {
      type: 'transfer',
      amt: '',
      mer: 'PPF deposit',
      cat: 'Investment',
      acct: S.ppf.acct,
      to: 'ppf',
      method: 'Bank transfer',
      date: TD,
      time: '10:00',
      tags: [],
      note: '',
    },
    'PPF deposit'
  );

A.ppfBal = () => manualBal('PPF', S.ppf);

A.epfBal = () => manualBal('EPF', S.epf);

/** Sheet body for entering a PPF / EPF balance; offers a way back to the calculated balance. */
function manualBalBody(n, obj) {
  const clear = obj.manual
    ? `<button class="btn plain" data-act="clrMan" data-n="${n}">Use calculated balance instead</button>`
    : '';
  return [
    `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
    [
      `<label>`,
      `<span>Balance ₹</span>`,
      `<input id="mb" type="number" value="${Math.round(n == 'PPF' ? ppfBal() : epfBal())}">`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>As of</span>`,
      `<input id="md" type="date" value="${TD}" max="${TD}">`,
      `</label>`,
      `</div>`,
      `</div>`,
      `${clear}`,
    ].join(''),
  ].join('');
}

function manualBal(n, obj) {
  sheet({
    title: 'Update ' + n + ' balance',
    ok: 'Save',
    body: manualBalBody(n, obj),
    onOk(sb) {
      const b = +fv(sb, '#mb');
      if (!(b >= 0)) return ferr(sb, 'Enter a balance.');
      obj.manual = { bal: b, d: fv(sb, '#md') || TD };
      audit('Updated ' + n + ' balance', String(b));
      save();
      rr();
      toast(n + ' balance updated');
    },
  });
}

A.clrMan = d => {
  (d.n == 'PPF' ? S.ppf : S.epf).manual = null;
  save();
  closeSheet();
  rr();
  toast('Using calculated balance');
};

/** The EPF balance card: balance (calculated or entered) and the employer. */
function epfBalanceCard(bal) {
  const label = S.epf.manual
    ? 'Balance (entered ' + dlab(S.epf.manual.d) + ')'
    : 'Calculated from your payslips';
  return [
    `<div class="card"><div class="tiny sub">${label}</div><div class="big num">${M(bal)}</div>`,
    `<div class="small sub">${esc(S.epf.employer)}</div></div>`,
  ].join('');
}

/** Three tiles with this month's EPF contributions, and how the employer's 12% splits. */
function epfMonthlyContribution(c) {
  return [
    `<div class="sh">Monthly contribution</div><div class="g3">`,
    `<div class="stat"><div class="l">You (12%)</div><div class="v">${M(c.monthly.emp)}</div></div>`,
    [
      `<div class="stat">`,
      `<div class="l">Employer to EPF</div>`,
      `<div class="v">${M(c.monthly.er)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Employer to EPS</div>`,
      `<div class="v">${M(c.monthly.eps)}</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
    [
      `<p class="hint"`,
      ` style="margin-top:8px">Your employer’s 12% splits into 3.67% to EPF and 8.33% to the pension scheme (EPS, capped). Only EPF counts in this balance.</p>`,
    ].join(''),
  ].join('');
}

/** One financial-year row of the EPF history; interest not yet credited shows a dash. */
function epfHistoryRow(h) {
  return [
    `<tr>`,
    `<td>${fyLab(h.fy).replace('FY ', '')}</td>`,
    `<td>${MS(h.emp)}</td>`,
    `<td>${MS(h.er)}</td>`,
    `<td>${h.accr ? '—' : MS(h.int)}</td>`,
    `<td>${MS(h.close)}</td>`,
    `</tr>`,
  ].join('');
}

/** The "Yearly history" heading and table, latest year first. */
function epfHistoryTable(c) {
  const rows = c.hist.slice().reverse().map(epfHistoryRow).join('');
  return [
    [
      `<div class="sh">Yearly history</div>`,
      `<div class="card" style="padding:8px 12px">`,
      `<table class="tb">`,
      `<thead>`,
      `<tr>`,
      `<th>Year</th>`,
      `<th>You</th>`,
      `<th>Employer</th>`,
      `<th>Interest</th>`,
      `<th>Closing</th>`,
      `</tr>`,
      `</thead>`,
    ].join(''),
    `<tbody>${rows}</tbody></table></div>`,
  ].join('');
}

/** Line chart of the EPF balance at the end of each financial year. */
function epfBalanceChart(c) {
  const chart = cLine({
    labels: c.hist.map(h => fyLab(h.fy).replace('FY ', '')),
    series: [{ name: 'EPF balance', col: '#D14D86', vals: c.hist.map(h => h.close), area: true }],
    h: 120,
  });
  return `<div class="card">${chart}</div>`;
}

/** Update-balance button, with a note that Finora has no EPFO connection. */
function epfActions() {
  return [
    `<button class="btn sec" data-act="epfBal">${ic('pencil')}Update balance from passbook</button>`,
    [
      `<p class="hint"`,
      ` style="margin-top:12px">Finora has no EPFO connection. Download your passbook from the EPFO member portal and enter the balance here.</p>`,
    ].join(''),
  ].join('');
}

SC.epf = () => {
  const c = epfCalc();
  const bal = epfBal();
  return {
    title: 'EPF',
    sub: 'Employees’ Provident Fund · ' + S.epf.rate + '% · UAN ' + esc(S.epf.uan),
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [
      epfBalanceCard(bal),
      epfMonthlyContribution(c),
      epfHistoryTable(c),
      epfBalanceChart(c),
      epfActions(),
    ].join('\n '),
  };
};
