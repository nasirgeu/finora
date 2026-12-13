/**
 * Income and salary
 *
 * Income built from salary transactions, payslips and recurring income.
 */

/** Income screen for someone with no payslips: everything is worked out from salary transactions. */
function salaryFromTx() {
  const cr = S.txns.filter(isSalTx);
  if (!cr.length)
    return (
      empty('briefcase', 'No salary recorded', 'Add a payslip, or record your salary as income.') +
      `<button class="btn" data-act="addSal">${ic('plus')} Add a payslip</button>`
    );
  const by = {};
  cr.forEach(t => {
    const k = mkOf(t.date);
    by[k] = (by[k] || 0) + t.amt;
  });
  const ks = Object.keys(by).sort();
  const last = ks[ks.length - 1];
  const k12 = ks.slice(-12);
  const c = agg();
  const life = sum(
    S.txns.filter(t => t.type == 'income'),
    t => t.amt
  );
  const other = {};
  S.txns
    .filter(t => t.type == 'income' && !isSalTx(t))
    .forEach(t => (other[t.cat] = (other[t.cat] || 0) + t.amt));
  // The sections are joined with a newline and a space, exactly as the old single template did.
  return [
    salaryLatestCredit(cr.length, last, by[last]),
    incomeStatTiles(life, 'Months with salary', ks.length),
    salaryVsExpenses(
      k12.map(x => MN[+x.slice(5) - 1]),
      { name: 'Salary credited', vals: k12.map(x => by[x]) },
      k12.map(x => c.by[x]?.exp || 0)
    ),
    recurringIncomeList(),
    otherIncomeList(other, empty('wallet', 'No other income yet')),
    salaryCreditsList(cr, ks, by),
  ].join('\n ');
}

/** Card with the latest month's salary credit and a prompt to add payslip details. */
function salaryLatestCredit(count, month, amount) {
  return [
    [
      `<div class="card">`,
      `<div class="tiny sub">Latest salary credit · ${mlong(month)}`,
      `</div>`,
      `<div class="big num pos">${M(amount)}</div>`,
    ].join(''),
    [
      `<div class="small sub" style="margin-top:4px">Worked out from your ${count} salary transaction${count == 1 ? '' : 's'}. Add a payslip if you also want gross pay, deductions and CTC here.</div>`,
    ].join(''),
    [
      `<button class="btn sm sec" style="margin-top:10px" data-act="addSal">`,
      `${ic('plus')} Add payslip details</button>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Two tiles: lifetime income and how many salary months there are. */
function incomeStatTiles(life, monthsLabel, months) {
  return [
    [
      `<div class="g2">`,
      `<div class="stat">`,
      `<div class="l">Lifetime income</div>`,
      `<div class="v">${MS(life)}</div>`,
      `</div>`,
    ].join(''),
    `<div class="stat"><div class="l">${monthsLabel}</div><div class="v">${months}</div></div></div>`,
  ].join('');
}

/** Twelve-month bars of salary against expenses. */
function salaryVsExpenses(labels, salarySeries, expenseVals) {
  const chart = cBars({
    labels,
    series: [
      { name: salarySeries.name, col: 'var(--pos)', vals: salarySeries.vals },
      { name: 'Expenses', col: 'var(--acc)', vals: expenseVals },
    ],
    h: 140,
  });
  return `<div class="sh">Salary vs expenses · 12 months</div><div class="card">${chart}</div>`;
}

/** Recurring income rules with an Add link, or a hint when there are none. */
function recurringIncomeList() {
  const rows =
    S.recurring
      .filter(r => r.type == 'income')
      .map(r =>
        li({
          icon: ib(r.cat),
          t1: esc(r.name),
          t2: r.freq + ' on the ' + r.day + th(r.day),
          rt: M(r.amt),
          act: 'editRec',
          ds: `data-id="${r.id}"`,
        })
      )
      .join('') ||
    empty(
      'repeat',
      'No recurring income besides salary',
      'Add rent received, variable pay or interest payouts.'
    );
  return [
    `<div class="sh">`,
    `<span>Recurring income</span>`,
    `<a data-act="addRecInc">Add</a>`,
    `</div>`,
    `<div class="list">${rows}</div>`,
  ].join('');
}

/** Lifetime income by category (not salary); `whenEmpty` is shown if there is none. */
function otherIncomeList(other, whenEmpty) {
  const rows =
    Object.entries(other)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) =>
        li({ icon: ib(k), t1: k, rt: M(v), act: 'catGo', ds: `data-c="${k}"`, chev: 1 })
      )
      .join('') || whenEmpty;
  return [
    `<div class="sh">`,
    `<span>Other income · lifetime</span>`,
    `<a data-act="addIncome">Add income</a>`,
    `</div>`,
    `<div class="list">${rows}</div>`,
  ].join('');
}

/** The last 24 months of salary credits, each linking to its transaction. */
function salaryCreditsList(cr, ks, by) {
  const rows = ks
    .slice()
    .reverse()
    .slice(0, 24)
    .map(k => {
      const t0 = cr.find(t => mkOf(t.date) == k);
      return li({
        icon: ib('Salary'),
        t1: mlong(k),
        t2:
          cr.filter(t => mkOf(t.date) == k).length > 1
            ? cr.filter(t => mkOf(t.date) == k).length + ' credits'
            : esc(t0.mer || 'Salary'),
        rt: M(by[k]),
        go: 'txn',
        p: { id: t0.id },
      });
    })
    .join('');
  return `<div class="sh">Monthly salary credits</div><div class="list">${rows}</div>`;
}

SC.salary = () => {
  const s = S.sal[S.sal.length - 1];
  return {
    title: 'Income',
    right: `<button class="nbtn" data-act="addSal" aria-label="Record salary">${ic('plus')}</button>`,
    body: s ? salaryBody(s) : salaryFromTx(),
  };
};

/** Income screen when payslips exist: latest payslip, totals, chart, increments, tax years, history. */
function salaryBody(s) {
  const ks = S.sal.slice(-12);
  const c = agg();
  const other = {};
  S.txns
    .filter(t => t.type == 'income' && t.cat != 'Salary')
    .forEach(t => (other[t.cat] = (other[t.cat] || 0) + t.amt));
  const life = sum(
    S.txns.filter(t => t.type == 'income'),
    t => t.amt
  );
  // The sections are joined with a newline and a space, exactly as the old single template did.
  return [
    salaryPayslipHead(s),
    salaryPayslipRows(s),
    incomeStatTiles(life, 'Salary months recorded', S.sal.length),
    salaryVsExpenses(
      ks.map(x => MN[+x.m.slice(5) - 1]),
      { name: 'Net salary', vals: ks.map(salNet) },
      ks.map(x => c.by[x.m]?.exp || 0)
    ),
    salaryIncrementsList(),
    salaryAnnualTable(),
    recurringIncomeList(),
    otherIncomeList(other, ''),
    salaryHistoryList(),
  ].join('\n ');
}

/** Opens the payslip card: net salary for the latest month and an Edit button. */
function salaryPayslipHead(s) {
  return [
    [
      `<div class="card">`,
      `<div class="flex" style="justify-content:space-between">`,
      `<div>`,
      `<div class="tiny sub">Net salary · ${mlong(s.m)}`,
      `</div>`,
    ].join(''),
    [
      `<div class="big num pos">${M(salNet(s))}</div>`,
      `</div>`,
      `<button class="btn sm sec" data-act="editSal" data-id="${s.id}">Edit</button>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Earnings, gross, deductions, net and CTC rows; the trailing divs close the rows box and the card. */
function salaryPayslipRows(s) {
  const earnings = [
    ['Basic', s.basic],
    ['HRA', s.hra],
    ['Special allowance', s.special],
    ['Other allowances', s.other],
  ]
    .map(
      ([a, b]) => `<div class="row small"><span>${a}</span><span class="num">${M(b)}</span></div>`
    )
    .join('');
  const deductions = [
    ['Employee PF', s.pf],
    ['TDS (income tax)', s.tds],
    ['Professional tax', s.pt],
    ['Other deductions', s.od || 0],
  ]
    .map(
      ([a, b]) =>
        `<div class="row small"><span class="sub">− ${a}</span><span class="num neg">${M(b)}</span></div>`
    )
    .join('');
  return [
    [
      `<div style="margin-top:10px">`,
      `${earnings}`,
      `<div class="row small">`,
      `<b>Gross salary</b>`,
      `<b class="num">${M(salGross(s))}</b>`,
      `</div>`,
      `${deductions}`,
    ].join(''),
    `<div class="row small"><b>Net salary</b><b class="num pos">${M(salNet(s))}</b></div>`,
    [
      `<div class="row small">`,
      `<span class="sub">CTC (annual)</span>`,
      `<span class="num">${M(s.ctc)}</span>`,
      `</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Months where gross pay changed, newest first, with the percentage rise. */
function salaryIncrementsList() {
  const incs = [];
  S.sal.forEach((x, i) => {
    if (i && salGross(x) != salGross(S.sal[i - 1]))
      incs.push({ m: x.m, from: salGross(S.sal[i - 1]), to: salGross(x) });
  });
  const rows =
    incs
      .slice()
      .reverse()
      .map(x =>
        li({
          icon: ibx('trending-up', '#16803f'),
          t1: mlong(x.m),
          t2: 'Gross ' + M(x.from) + ' → ' + M(x.to),
          rt: `<span class="pos">${PS(((x.to - x.from) / x.from) * 100)}</span>`,
        })
      )
      .join('') || empty('trending-up', 'No increments yet');
  return `<div class="sh">Increments</div><div class="list">${rows}</div>`;
}

/** Months, gross, TDS and net for each financial year, newest first. */
function salaryAnnualTable() {
  const yrs = {};
  S.sal.forEach(x => {
    const fy = fyOf(x.m);
    yrs[fy] = yrs[fy] || { n: 0, net: 0, gross: 0, tds: 0 };
    yrs[fy].n++;
    yrs[fy].net += salNet(x);
    yrs[fy].gross += salGross(x);
    yrs[fy].tds += x.tds;
  });
  const rows = Object.entries(yrs)
    .reverse()
    .map(([fy, y]) =>
      [
        `<tr>`,
        `<td>${fyLab(+fy).replace('FY ', '')}</td>`,
        `<td>${y.n}</td>`,
        `<td>${MS(y.gross)}</td>`,
        `<td>${MS(y.tds)}</td>`,
        `<td>${MS(y.net)}</td>`,
        `</tr>`,
      ].join('')
    )
    .join('');
  return [
    `<div class="sh">Annual salary</div><div class="card" style="padding:8px 12px"><table class="tb">`,
    [
      `<thead>`,
      `<tr>`,
      `<th>Year</th>`,
      `<th>Months</th>`,
      `<th>Gross</th>`,
      `<th>TDS</th>`,
      `<th>Net</th>`,
      `</tr>`,
      `</thead>`,
      `<tbody>${rows}</tbody>`,
      `</table>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** The last 24 payslips, each opening its edit sheet. */
function salaryHistoryList() {
  const rows = S.sal
    .slice()
    .reverse()
    .slice(0, 24)
    .map(x =>
      li({
        icon: ib('Salary'),
        t1: mlong(x.m),
        t2: 'Gross ' + M(salGross(x)) + ' · TDS ' + M(x.tds),
        rt: M(salNet(x)),
        act: 'editSal',
        ds: `data-id="${x.id}"`,
      })
    )
    .join('');
  return `<div class="sh">Monthly salary history</div><div class="list">${rows}</div>`;
}

A.addRecInc = () =>
  recForm(
    {
      name: '',
      cat: 'Rental income',
      amt: '',
      day: 5,
      method: 'Bank transfer',
      acct: defAcct(),
      freq: 'Monthly',
      type: 'income',
    },
    true
  );

A.addIncome = () =>
  txForm(
    {
      type: 'income',
      amt: '',
      mer: '',
      cat: 'Freelance',
      acct: defAcct(),
      method: 'Bank transfer',
      date: TD,
      time: '12:00',
      tags: [],
      note: '',
    },
    'Add income'
  );

A.addSal = () => salForm();

A.editSal = d => salForm(byId(S.sal, d.id));

const SALARY_FIELDS = [
  ['basic', 'Basic'],
  ['hra', 'HRA'],
  ['special', 'Special allowance'],
  ['other', 'Other allowances'],
  ['pf', 'Employee PF'],
  ['tds', 'TDS'],
  ['pt', 'Professional tax'],
  ['od', 'Other deductions'],
  ['ctc', 'CTC (annual)'],
];

function salaryField([k, l], x) {
  return [
    `<label>`,
    `<span>${l}</span>`,
    `<input data-f="${k}" type="number" inputmode="numeric" value="${x[k] || 0}">`,
    `</label>`,
  ].join('');
}

/** Sheet body for a payslip: month, earnings, deductions, CTC, a live total and (new) the credit option. */
function salFormBody(x, isNew) {
  const earnings = SALARY_FIELDS.slice(0, 4)
    .map(f => salaryField(f, x))
    .join('');
  const deductions = SALARY_FIELDS.slice(4, 8)
    .map(f => salaryField(f, x))
    .join('');
  // The two halves are joined with a newline and a space, exactly as the old single template did.
  return [
    [
      [
        `<div class="err" style="display:none">`,
        `</div>`,
        `<div class="form">`,
        `<div class="fl">`,
        `<label>`,
        `<span>Month</span>`,
        `<input id="sm" type="month" value="${x.m}" ${isNew ? '' : 'disabled'}>`,
        `</label>`,
        `</div>`,
      ].join(''),
      `<div class="fl">${earnings}</div><div class="fl">${deductions}</div>`,
      [
        `<div class="fl">`,
        `<label>`,
        `<span>CTC (annual)</span>`,
        `<input data-f="ctc" type="number" value="${x.ctc || 0}">`,
        `</label>`,
        `</div>`,
        `</div>`,
      ].join(''),
    ].join(''),
    [
      `<div class="card" id="sumc">`,
      `</div>`,
      isNew
        ? salaryCreditOption()
        : `<button class="btn danger" data-act="delSal" data-id="${x.id}">Delete this month</button>`,
    ].join(''),
  ].join('\n ');
}

/** For a new payslip: a switch to also add the salary credit, and the account it goes to. */
function salaryCreditOption() {
  const accounts = S.accounts
    .filter(a => a.kind != 'Cash')
    .concat(S.accounts.filter(a => a.kind == 'Cash'))
    .map(
      a => `<option value="${a.id}" ${a.id == defAcct() ? 'selected' : ''}>${esc(a.name)}</option>`
    )
    .join('');
  return [
    [
      `<div class="list">`,
      `<div class="li noic">`,
      `<div class="mid">`,
      `<div class="t1">Also add salary credit</div>`,
      `<div class="t2">Income transaction on the 1st</div>`,
      `</div>`,
    ].join(''),
    `<span class="tg"><input type="checkbox" id="scr" checked><i></i></span></div></div>`,
    [
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Credit to account</span>`,
      `<select id="sac">${accounts}</select>`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Keeps the Gross / Deductions / Net card in step with the numbers typed into the payslip fields. */
function salFormMount(sb) {
  const upd = () => {
    const v = {};
    sb.querySelectorAll('[data-f]').forEach(i => (v[i.dataset.f] = +i.value || 0));
    sb.querySelector('#sumc').innerHTML = [
      `<div class="row"><span>Gross</span><b class="num">${M(salGross(v), { show: true })}</b></div>`,
      [
        `<div class="row">`,
        `<span>Deductions</span>`,
        `<b class="num neg">${M(v.pf + v.tds + v.pt + v.od, { show: true })}</b>`,
        `</div>`,
      ].join(''),
      `<div class="row"><b>Net salary</b><b class="num pos">${M(salNet(v), { show: true })}</b></div>`,
    ].join('');
  };
  sb.addEventListener('input', upd);
  upd();
}

/** Adds a new payslip and, if asked, its income transaction on the 1st of the month. */
function addPayslip(m, v, sb) {
  const r = { id: 'sal' + m, m, ...v };
  S.sal.push(r);
  S.sal.sort((a, b) => a.m.localeCompare(b.m));
  if (sb.querySelector('#scr').checked && !S.txns.some(t => t.sal == m)) {
    const t = {
      id: uid('t'),
      type: 'income',
      amt: salNet(r),
      mer: 'Northwind Technologies · Salary',
      cat: 'Salary',
      acct: fv(sb, '#sac') || defAcct(),
      to: '',
      method: 'Bank transfer',
      date: dayK(m, 1),
      time: '09:12',
      tags: [],
      note: '',
      ref: '',
      src: 'manual',
      sal: m,
    };
    t.fp = fpOf(t);
    S.txns.unshift(t);
    S.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  }
}

/** Saves edits to a payslip and updates the amount of its linked salary credit. */
function editPayslip(x, v) {
  Object.assign(byId(S.sal, x.id), v);
  const t = S.txns.find(t => t.sal == x.m);
  if (t) {
    t.amt = salNet(v);
    t.fp = fpOf(t);
  }
}

function salForm(x) {
  const isNew = !x;
  const last = S.sal[S.sal.length - 1];
  x = x || { ...last, id: null, m: S.sal.some(s => s.m == CURM) ? addM(CURM, 1) : CURM };
  sheet({
    title: isNew ? 'Record salary' : 'Edit salary · ' + mlab(x.m),
    ok: 'Save',
    full: true,
    body: salFormBody(x, isNew),
    mount: salFormMount,
    onOk(sb) {
      const m = isNew ? fv(sb, '#sm') : x.m;
      if (!m) return ferr(sb, 'Choose the month.');
      if (isNew && S.sal.some(s => s.m == m))
        return ferr(
          sb,
          `Salary for ${mlong(m)} is already recorded. Open it from the history to edit instead.`
        );
      const v = {};
      sb.querySelectorAll('[data-f]').forEach(i => (v[i.dataset.f] = Math.max(0, +i.value || 0)));
      if (salGross(v) <= 0) return ferr(sb, 'Enter at least the basic salary.');
      if (salNet(v) <= 0) return ferr(sb, 'Deductions can’t be more than gross salary.');
      if (isNew) addPayslip(m, v, sb);
      else editPayslip(x, v);
      audit(isNew ? 'Recorded salary' : 'Edited salary', mlab(m) + ' net ' + salNet(v));
      save();
      rr();
      toast('Salary saved for ' + mlong(m));
    },
  });
}

A.delSal = async d => {
  const s = byId(S.sal, d.id);
  if (
    !(await ask(
      'Delete salary record?',
      `${mlong(s.m)} and its salary credit transaction will be removed.`,
      'Delete',
      true
    ))
  )
    return;
  S.sal = S.sal.filter(x => x != s);
  S.txns = S.txns.filter(t => t.sal != s.m);
  save();
  closeSheet();
  rr();
  toast('Salary record deleted');
};
