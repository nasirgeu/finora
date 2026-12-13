/**
 * Goals
 *
 * Savings goals linked to funds or accounts.
 */

SC.goals = () => ({
  title: 'Goals',
  right: `<button class="nbtn" data-act="addGoal" aria-label="Add goal">${ic('plus')}</button>`,
  body: goalsEmptyState() + S.goals.map(goalCard).join('') + goalsHint(),
});

function goalsEmptyState() {
  if (S.goals.length) return '';
  return (
    empty(
      'target',
      'No goals yet',
      'Save for a trip, an emergency fund, a car, a home. Finora shows how close you are.'
    ) + `<button class="btn" data-act="addGoal">${ic('plus')} Add a goal</button>`
  );
}

function goalsHint() {
  if (!S.goals.length) return '';
  return [
    `<p`,
    ` class="hint">Goal amounts are not adjusted for inflation unless you set the target that way.</p>`,
  ].join('');
}

/** Label and pill colour for how a goal is pacing against its target date. */
function goalStatus(x) {
  if (x.onTrack >= 1) return ['On track', 'g'];
  if (x.onTrack >= 0.8) return ['Slightly behind', 'y'];
  return ['Behind', 'r'];
}

/** One goal card: progress ring, the numbers, a pace note and the Add money / Edit buttons. */
function goalCard(g) {
  const x = goalInfo(g);
  // The parts are joined with a newline and a space, exactly as the old single template did.
  return (
    [
      goalCardHead(g, x),
      goalCardRows(g, x),
      goalPaceNote(g, x) + goalTracksRow(g),
      goalCardButtons(g),
    ].join('\n ') + '</div>'
  );
}

/** Opens the card: ring, icon and name, current amount, target and the status pill. */
function goalCardHead(g, x) {
  const st = goalStatus(x);
  const ringColor = x.pct >= 100 ? 'var(--pos)' : 'var(--acc)';
  return [
    `<div class="card"><div class="flex" style="gap:14px">${ring(x.pct, 78, ringColor, 8)}`,
    `<div class="grow"><div class="flex" style="gap:6px">${ic(g.ic, 'acc')}<b>${esc(g.name)}</b></div>`,
    `<div class="mid2 num" style="margin-top:2px">${M(x.cur)}</div>`,
    `<div class="small sub">of ${M(g.target)} by ${mlab(mkOf(g.date))}</div>`,
    `<span class="pill ${st[1]}" style="margin-top:4px">${st[0]}</span></div></div>`,
  ].join('');
}

/** The four label/value rows: remaining, needed per month, your contribution, estimated completion. */
function goalCardRows(g, x) {
  const late = x.est && x.est > mkOf(g.date);
  const completion = x.left <= 0 ? 'Reached' : x.est ? mlong(x.est) : 'Set a monthly contribution';
  return [
    [
      `<div class="row small" style="margin-top:8px">`,
      `<span class="sub">Remaining</span>`,
      `<b class="num">${M(x.left)}</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row small">`,
      `<span class="sub">Needed per month</span>`,
      `<b class="num">`,
      `${M(x.need)} for ${x.mo} months</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row small">`,
      `<span class="sub">Your monthly contribution</span>`,
      `<b class="num">${x.rate ? M(x.rate) : 'Not set'}</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row small">`,
      `<span class="sub">Estimated completion</span>`,
      `<b class="${late ? 'warn' : 'pos'}">`,
      `${completion}`,
      `</b>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** A hint about how much more to add (when behind) or how early the goal will finish (when ahead). */
function goalPaceNote(g, x) {
  if (x.left > 0 && x.rate && x.rate < x.need) {
    return [
      `<div class="tiny warn" style="margin-top:4px">Add ${M(x.need - x.rate)} a month to finish by ${mlab(mkOf(g.date))}.</div>`,
    ].join('');
  }
  if (x.left > 0 && x.rate >= x.need) {
    const monthsEarly = Math.max(0, mdiff(x.est, mkOf(g.date)));
    return [
      `<div class="tiny pos" style="margin-top:4px">At this rate you’ll finish about ${monthsEarly} months early.</div>`,
    ].join('');
  }
  return '';
}

/** What the goal's progress is measured against: a fund, an account balance or typed-in contributions. */
function goalTracksRow(g) {
  const source =
    g.link == 'mf'
      ? 'Mutual fund value'
      : g.link.startsWith('acct:')
        ? acctName(g.link.slice(5)) + ' balance'
        : 'Contributions you add';
  const extra = g.contribs.length && g.link ? ' + contributions' : '';
  return `<div class="row small"><span class="sub">Tracks</span><span>${source}${extra}</span></div>`;
}

function goalCardButtons(g) {
  return [
    [
      `<div class="g2" style="margin-top:10px">`,
      `<button class="btn sm sec" style="width:100%" data-act="contrib" data-id="${g.id}">`,
      `${ic('plus')}Add money</button>`,
    ].join(''),
    [
      `<button class="btn sm plain" style="width:100%" data-act="editGoal" data-id="${g.id}">Edit</button>`,
      `</div>`,
    ].join(''),
  ].join('');
}

A.contrib = d => {
  const g = byId(S.goals, d.id);
  sheet({
    title: 'Add to ' + g.name,
    ok: 'Add',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div style="text-align:center">`,
      `<input class="amtin" id="ca" type="number" inputmode="numeric" placeholder="₹0" autofocus`,
      ` aria-label="Amount">`,
      `</div>`,
      `<p class="hint" style="text-align:center">Records money set aside for this goal.</p>`,
    ].join(''),
    onOk(sb) {
      const a = +fv(sb, '#ca');
      if (!(a > 0)) return ferr(sb, 'Enter an amount.');
      g.contribs.push({ d: TD, amt: a });
      audit('Goal contribution', g.name + ' ' + a);
      save();
      rr();
      toast('Added ' + M(a, { show: true }) + ' to ' + g.name);
    },
  });
};

const GOAL_ICONS = [
  ['target', 'Target'],
  ['car', 'Car'],
  ['house', 'House'],
  ['plane', 'Vacation'],
  ['graduation-cap', 'Education'],
  ['umbrella', 'Emergency'],
  ['tree-palm', 'Retirement'],
  ['gem', 'Wealth creation'],
  ['heart', 'Wedding'],
];

/** Sheet body for adding or editing a goal: name, target, date, contribution, icon and what it tracks. */
function goalFormBody(g, isNew) {
  const icons = GOAL_ICONS.map(
    ([v, l]) => `<option value="${v}" ${v == g.ic ? 'selected' : ''}>${l}</option>`
  ).join('');
  const accounts = S.accounts
    .map(a =>
      [
        `<option value="acct:${a.id}" ${g.link == 'acct:' + a.id ? 'selected' : ''}>`,
        `${esc(a.name)} balance</option>`,
      ].join('')
    )
    .join('');
  const remove = isNew
    ? ''
    : `<button class="btn danger" data-act="delGoal" data-id="${g.id}">Delete goal</button>`;
  return [
    `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
    `<label><span>Name</span><input id="gn2" value="${esc(g.name)}" placeholder="New car"></label>`,
    `<label><span>Target ₹</span><input id="gt2" type="number" value="${g.target}"></label>`,
    `<label><span>Target date</span><input id="gd2" type="date" value="${g.date}" min="${TD}"></label>`,
    [
      `<label>`,
      `<span>Monthly contribution ₹</span>`,
      `<input id="gm2" type="number" value="${g.monthly || ''}" placeholder="Optional">`,
      `</label>`,
    ].join(''),
    `<label><span>Icon</span><select id="gi2">${icons}</select></label>`,
    [
      `<label>`,
      `<span>Track</span>`,
      `<select id="gl2">`,
      `<option value="">Contributions only</option>`,
      `<option value="mf" ${g.link == 'mf' ? 'selected' : ''}>Mutual fund value</option>`,
      `${accounts}`,
      `</select>`,
      `</label>`,
    ].join(''),
    `</div></div>${remove}`,
  ].join('');
}

function goalForm(g) {
  const isNew = !g;
  g = g || {
    name: '',
    ic: 'target',
    target: '',
    date: addM(CURM, 24) + '-28',
    link: '',
    contribs: [],
  };
  sheet({
    title: isNew ? 'New goal' : 'Edit goal',
    ok: 'Save',
    body: goalFormBody(g, isNew),
    onOk(sb) {
      const o = {
        name: fv(sb, '#gn2'),
        target: +fv(sb, '#gt2'),
        date: fv(sb, '#gd2'),
        ic: fv(sb, '#gi2'),
        link: fv(sb, '#gl2'),
        monthly: +fv(sb, '#gm2') || 0,
      };
      if (!o.name) return ferr(sb, 'Name your goal.');
      if (!(o.target > 0)) return ferr(sb, 'Enter a target amount.');
      if (!o.date || o.date <= TD) return ferr(sb, 'Choose a date in the future.');
      if (isNew) S.goals.push({ id: uid('o'), ...o, contribs: [], created: TD });
      else Object.assign(byId(S.goals, g.id), o);
      save();
      rr();
      toast('Goal saved');
    },
  });
}

A.addGoal = () => goalForm();

A.editGoal = d => goalForm(byId(S.goals, d.id));

A.delGoal = async d => {
  if (
    !(await ask('Delete goal?', 'Contributions recorded for it will be removed.', 'Delete', true))
  )
    return;
  S.goals = S.goals.filter(g => g.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Goal deleted');
};
