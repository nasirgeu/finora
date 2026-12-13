/**
 * Rules and automation
 *
 * If merchant contains X then categorise as Y.
 */

function ruleMatch(r, t) {
  const v = String(r.field == 'note' ? t.note : t.mer).toLowerCase();
  const x = r.val.toLowerCase();
  return r.op == 'starts' ? v.startsWith(x) : r.op == 'equals' ? v == x : v.includes(x);
}

SC.rules = () => ({
  title: 'Rules',
  right: `<button class="nbtn" data-act="addRule" aria-label="Add rule">${ic('plus')}</button>`,
  sub: 'Applied first when categorising new and imported transactions.',
  body: [
    `<div class="list">`,
    S.rules
      .map(r =>
        [
          `<div class="li">`,
          `<span class="ib soft">${ic('wand-sparkles')}</span>`,
          `<div class="mid" data-act="editRule" data-id="${r.id}" style="cursor:pointer">`,
          `<div class="t1">If ${r.field} `,
          r.op == 'starts' ? 'starts with' : r.op == 'equals' ? 'is' : 'contains',
          ` “${esc(r.val)}”</div>`,
          `<div class="t2">→ ${esc(r.cat)}${r.tag ? ' · #' + esc(r.tag) : ''} · `,
          `${S.txns.filter(t => ruleMatch({ op: 'contains', ...r }, t)).length}`,
          ` past matches</div>`,
          `</div>`,
          toggle('ruleOn', r.on, `data-id="${r.id}"`),
          `</div>`,
        ].join('')
      )
      .join(''),
    `</div>\n <div class="list">`,
    li({
      icon: ibx('scan-search', '#5F6BD8'),
      t1: 'Smart detections',
      t2: 'Recurring, subscriptions, refunds, anomalies and more',
      go: 'detect',
    }),
    `</div>`,
  ].join(''),
});

A.ruleOn = (d, el) => {
  byId(S.rules, d.id).on = el.checked;
  save();
  toast(el.checked ? 'Rule on' : 'Rule off');
};

A.addRule = () => ruleForm();

A.editRule = d => ruleForm(byId(S.rules, d.id));

function ruleForm(r) {
  const isNew = !r || !r.id;
  r = r || { field: 'merchant', op: 'contains', val: '', cat: 'Food', tag: '', on: true };
  r.op = r.op || 'contains';
  sheet({
    title: isNew ? 'New rule' : 'Edit rule',
    ok: 'Save',
    body: [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>If</span>`,
      `<select id="rf">`,
      `<option value="merchant" ${r.field == 'merchant' ? 'selected' : ''}>Merchant</option>`,
      `<option value="note" ${r.field == 'note' ? 'selected' : ''}>Note</option>`,
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Condition</span>`,
      `<select id="ro">`,
      [
        ['contains', 'contains'],
        ['starts', 'starts with'],
        ['equals', 'is exactly'],
      ]
        .map(([v, l]) => `<option value="${v}" ${v == r.op ? 'selected' : ''}>${l}</option>`)
        .join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Text</span>`,
      `<input id="rv" value="${esc(r.val)}" placeholder="Airtel">`,
      `</label>`,
      `</div>`,
      `<div class="fl">`,
      `<label>`,
      `<span>Category</span>`,
      `<select id="rcat">`,
      [...EXPCATS, ...INCCATS]
        .map(c => `<option ${c == r.cat ? 'selected' : ''}>${c}</option>`)
        .join(''),
      `</select>`,
      `</label>`,
      `<label>`,
      `<span>Add tag</span>`,
      `<input id="rtag" value="${esc(r.tag)}" placeholder="Optional">`,
      `</label>`,
      `</div>`,
      `</div>\n <button class="btn sec" data-x="test" style="margin-bottom:10px">`,
      `${ic('flask-conical')} Test against history</button>`,
      `<div id="rtest">`,
      `</div>`,
      isNew
        ? ''
        : [
            `<button class="btn danger" data-act="delRule" data-id="${r.id}" style="margin-top:10px">Delete rule</button>`,
          ].join(''),
    ].join(''),
    mount(sb) {
      sb.querySelector('[data-x=test]').onclick = () => {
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
        sb.querySelector('#rtest').innerHTML = [
          `<div class="card small">`,
          `<b>${m.length}</b> past transactions match · <b>${ch.length}</b> would change category.`,
          m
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
            .join(''),
          ch.length
            ? [
                `<button class="btn sm" style="margin-top:8px" data-x="apply">Apply to ${ch.length} past transactions</button>`,
              ].join('')
            : '',
          `</div>`,
        ].join('');
        const ap = sb.querySelector('[data-x=apply]');
        if (ap)
          ap.onclick = async () => {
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
          };
      };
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
