/**
 * Rules and automation
 *
 * If merchant contains X then categorise as Y.
 */

/** True when transaction `t` matches rule `r` (by merchant or note: contains, starts with or equals). */
function ruleMatch(r, t) {
  const v = String(r.field == 'note' ? t.note : t.mer).toLowerCase();
  const x = r.val.toLowerCase();
  return r.op == 'starts' ? v.startsWith(x) : r.op == 'equals' ? v == x : v.includes(x);
}

/** "starts with", "is" or "contains", the way a rule's condition reads in the list. */
function ruleOpText(op) {
  return op == 'starts' ? 'starts with' : op == 'equals' ? 'is' : 'contains';
}

/** One rule in the list: what it matches, the category and tag it sets, past matches and an on/off switch. */
function ruleRow(r) {
  const tag = r.tag ? ' · #' + esc(r.tag) : '';
  const pastMatches = S.txns.filter(t => ruleMatch({ op: 'contains', ...r }, t)).length;
  return [
    `<div class="li"><span class="ib soft">${ic('wand-sparkles')}</span>`,
    [
      `<div class="mid" data-act="editRule" data-id="${r.id}" style="cursor:pointer">`,
      `<div class="t1">If ${r.field} ${ruleOpText(r.op)} “${esc(r.val)}”</div>`,
    ].join(''),
    `<div class="t2">→ ${esc(r.cat)}${tag} · ${pastMatches} past matches</div></div>`,
    `${toggle('ruleOn', r.on, `data-id="${r.id}"`)}</div>`,
  ].join('');
}

/** Row linking to the smart detections screen. */
function rulesDetectionsLink() {
  return [
    `<div class="list">`,
    li({
      icon: ibx('scan-search', '#5F6BD8'),
      t1: 'Smart detections',
      t2: 'Recurring, subscriptions, refunds, anomalies and more',
      go: 'detect',
    }),
    `</div>`,
  ].join('');
}

SC.rules = () => ({
  title: 'Rules',
  right: `<button class="nbtn" data-act="addRule" aria-label="Add rule">${ic('plus')}</button>`,
  sub: 'Applied first when categorising new and imported transactions.',
  // The two lists are joined with a newline and a space, exactly as the old single template did.
  body: [`<div class="list">${S.rules.map(ruleRow).join('')}</div>`, rulesDetectionsLink()].join(
    '\n '
  ),
});

A.ruleOn = (d, el) => {
  byId(S.rules, d.id).on = el.checked;
  save();
  toast(el.checked ? 'Rule on' : 'Rule off');
};

A.addRule = () => ruleForm();

A.editRule = d => ruleForm(byId(S.rules, d.id));

const RULE_CONDITIONS = [
  ['contains', 'contains'],
  ['starts', 'starts with'],
  ['equals', 'is exactly'],
];

/** The If / Condition / Text / Category / Add tag fields. */
function ruleFormFields(r) {
  const conditions = RULE_CONDITIONS.map(
    ([v, l]) => `<option value="${v}" ${v == r.op ? 'selected' : ''}>${l}</option>`
  ).join('');
  const categories = [...EXPCATS, ...INCCATS]
    .map(c => `<option ${c == r.cat ? 'selected' : ''}>${c}</option>`)
    .join('');
  return [
    [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>If</span>`,
      `<select id="rf">`,
    ].join(''),
    [
      `<option value="merchant" ${r.field == 'merchant' ? 'selected' : ''}>Merchant</option>`,
      `<option value="note" ${r.field == 'note' ? 'selected' : ''}>Note</option>`,
      `</select>`,
      `</label>`,
    ].join(''),
    `<label><span>Condition</span><select id="ro">${conditions}</select></label>`,
    `<label><span>Text</span><input id="rv" value="${esc(r.val)}" placeholder="Airtel"></label></div>`,
    `<div class="fl"><label><span>Category</span><select id="rcat">${categories}</select></label>`,
    [
      `<label>`,
      `<span>Add tag</span>`,
      `<input id="rtag" value="${esc(r.tag)}" placeholder="Optional">`,
      `</label>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** "Test against history" button, its result area and (for saved rules) the Delete button. */
function ruleFormActions(r, isNew) {
  const remove = isNew
    ? ''
    : [
        `<button class="btn danger" data-act="delRule" data-id="${r.id}" style="margin-top:10px">Delete rule</button>`,
      ].join('');
  return [
    `<button class="btn sec" data-x="test" style="margin-bottom:10px">`,
    `${ic('flask-conical')} Test against history</button>`,
    `<div id="rtest">`,
    `</div>`,
    `${remove}`,
  ].join('');
}

/** Sheet body for adding or editing a rule. The two blocks are joined with a newline and a space, as the old template did. */
function ruleFormBody(r, isNew) {
  return [ruleFormFields(r), ruleFormActions(r, isNew)].join('\n ');
}

/** Result of testing a rule: how many past entries match, what would change, and an Apply button. */
function ruleTestResult(x, m, ch) {
  const rows = m
    .slice(0, 4)
    .map(t =>
      [
        `<div class="row">`,
        `<span>`,
        `${esc(t.mer)} · ${dshort(t.date)}`,
        `</span>`,
        `<span>`,
        `${esc(t.cat)} → ${esc(x.cat)}`,
        `</span>`,
        `</div>`,
      ].join('')
    )
    .join('');
  const apply = ch.length
    ? [
        `<button class="btn sm" style="margin-top:8px" data-x="apply">Apply to ${ch.length} past transactions</button>`,
      ].join('')
    : '';
  return [
    `<div class="card small">`,
    `<b>${m.length}</b> past transactions match · <b>${ch.length}</b> would change category.${rows}${apply}`,
    `</div>`,
  ].join('');
}

/** After confirming, recategorises the past entries that match (and adds the tag if one is typed). */
async function applyRuleToHistory(sb, x, ch) {
  if (
    !(await ask(
      'Recategorise ' + ch.length + ' transactions?',
      'This changes past records. It’s logged in the audit history.',
      'Apply'
    ))
  )
    return;
  ch.forEach(t => {
    t.cat = x.cat;
    if (fv(sb, '#rtag')) t.tags = [...new Set([...(t.tags || []), fv(sb, '#rtag')])];
  });
  audit('Applied rule to history', x.val + ' → ' + x.cat + ' (' + ch.length + ')');
  save();
  toast(ch.length + ' transactions updated');
  sb.querySelector('[data-x=test]').click();
}

/** Runs the rule being edited against past entries and shows what it would do. */
function runRuleTest(sb) {
  const x = {
    field: fv(sb, '#rf'),
    op: fv(sb, '#ro'),
    val: fv(sb, '#rv'),
    cat: fv(sb, '#rcat'),
  };
  if (!x.val) {
    ferr(sb, 'Enter the text to match.');
    return;
  }
  const m = S.txns.filter(t => ruleMatch(x, t));
  const ch = m.filter(t => t.cat != x.cat);
  sb.querySelector('#rtest').innerHTML = ruleTestResult(x, m, ch);
  const ap = sb.querySelector('[data-x=apply]');
  if (ap) ap.onclick = () => applyRuleToHistory(sb, x, ch);
}

/** Opens the sheet to add a rule, or to edit `r`: fields, a test against history, and save / delete. */
function ruleForm(r) {
  const isNew = !r || !r.id;
  r = r || { field: 'merchant', op: 'contains', val: '', cat: 'Food', tag: '', on: true };
  r.op = r.op || 'contains';
  sheet({
    title: isNew ? 'New rule' : 'Edit rule',
    ok: 'Save',
    body: ruleFormBody(r, isNew),
    mount(sb) {
      sb.querySelector('[data-x=test]').onclick = () => runRuleTest(sb);
    },
    onOk(sb) {
      const o = {
        field: fv(sb, '#rf'),
        op: fv(sb, '#ro'),
        val: fv(sb, '#rv'),
        cat: fv(sb, '#rcat'),
        tag: fv(sb, '#rtag'),
      };
      if (!o.val) return ferr(sb, 'Enter the text to match.');
      if (isNew) S.rules.unshift({ id: uid('u'), ...o, on: true });
      else Object.assign(byId(S.rules, r.id), o);
      audit(isNew ? 'Added rule' : 'Edited rule', o.val + ' → ' + o.cat);
      save();
      if (topOf().s == 'rules') rr();
      toast('Rule saved');
    },
  });
}

A.delRule = async d => {
  if (!(await ask('Delete rule?', '', 'Delete', true))) return;
  S.rules = S.rules.filter(r => r.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Rule deleted');
};
