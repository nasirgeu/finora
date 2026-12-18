/**
 * Rules and automation
 *
 * If merchant contains X then categorise as Y.
 */

/** True when transaction `t` matches rule `r` (by merchant or note: contains, starts with or equals). */
function ruleMatch(r, t) {
    const v = String(r.field === 'note' ? t.note : t.mer).toLowerCase();
    const x = r.val.toLowerCase();
    return r.op === 'starts' ? v.startsWith(x) : r.op === 'equals' ? v == x : v.includes(x);
}

/** "starts with", "is" or "contains", the way a rule's condition reads in the list. */
function ruleOpText(op) {
    return op === 'starts' ? 'starts with' : op === 'equals' ? 'is' : 'contains';
}

/** One rule in the list: what it matches, the category and tag it sets, past matches and an on/off switch. */
function ruleRow(r) {
    const tag = r.tag ? ' · #' + escapeHtml(r.tag) : '';
    const pastMatches = appState.txns.filter((transaction) =>
        ruleMatch({ op: 'contains', ...r }, transaction),
    ).length;
    return [
        `<div class="li"><span class="ib soft">${iconSvg('wand-sparkles')}</span>`,
        [
            `<div class="mid" data-act="editRule" data-id="${r.id}" style="cursor:pointer">`,
            `<div class="t1">If ${r.field} ${ruleOpText(r.op)} “${escapeHtml(r.val)}”</div>`,
        ].join(''),
        `<div class="t2">→ ${escapeHtml(r.cat)}${tag} · ${pastMatches} past matches</div></div>`,
        `${toggleSwitch('ruleOn', r.on, `data-id="${r.id}"`)}</div>`,
    ].join('');
}

/** Row linking to the smart detections screen. */
function rulesDetectionsLink() {
    return [
        `<div class="list">`,
        listItem({
            icon: actionChip('scan-search', '#5F6BD8'),
            t1: 'Smart detections',
            t2: 'Recurring, subscriptions, refunds, anomalies and more',
            go: 'detect',
        }),
        `</div>`,
    ].join('');
}

screens.rules = () => ({
    title: 'Rules',
    right: `<button class="nbtn" data-act="addRule" aria-label="Add rule">${iconSvg('plus')}</button>`,
    sub: 'Applied first when categorising new and imported transactions.',
    // The two lists are joined with a newline and a space, exactly as the old single template did.
    body: [
        `<div class="list">${appState.rules.map(ruleRow).join('')}</div>`,
        rulesDetectionsLink(),
    ].join('\n '),
});

actions.ruleOn = (dataset, element) => {
    findById(appState.rules, dataset.id).on = element.checked;
    saveState();
    toast(element.checked ? 'Rule on' : 'Rule off');
};

actions.addRule = () => ruleForm();

actions.editRule = (dataset) => ruleForm(findById(appState.rules, dataset.id));

const RULE_CONDITIONS = [
    ['contains', 'contains'],
    ['starts', 'starts with'],
    ['equals', 'is exactly'],
];

/** The If / Condition / Text / Category / Add tag fields. */
function ruleFormFields(r) {
    const conditions = RULE_CONDITIONS.map(
        ([v, l]) => `<option value="${v}" ${v == r.op ? 'selected' : ''}>${l}</option>`,
    ).join('');
    const categories = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]
        .map((c) => `<option ${c == r.cat ? 'selected' : ''}>${c}</option>`)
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
            `<option value="merchant" ${r.field === 'merchant' ? 'selected' : ''}>Merchant</option>`,
            `<option value="note" ${r.field === 'note' ? 'selected' : ''}>Note</option>`,
            `</select>`,
            `</label>`,
        ].join(''),
        `<label><span>Condition</span><select id="ro">${conditions}</select></label>`,
        `<label><span>Text</span><input id="rv" value="${escapeHtml(r.val)}" placeholder="Airtel"></label></div>`,
        `<div class="fl"><label><span>Category</span><select id="rcat">${categories}</select></label>`,
        [
            `<label>`,
            `<span>Add tag</span>`,
            `<input id="rtag" value="${escapeHtml(r.tag)}" placeholder="Optional">`,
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
        `${iconSvg('flask-conical')} Test against history</button>`,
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
        .map((t) =>
            [
                `<div class="row">`,
                `<span>`,
                `${escapeHtml(t.mer)} · ${dateLabelShort(t.date)}`,
                `</span>`,
                `<span>`,
                `${escapeHtml(t.cat)} → ${escapeHtml(x.cat)}`,
                `</span>`,
                `</div>`,
            ].join(''),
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
async function applyRuleToHistory(sheetBody, x, ch) {
    if (
        !(await confirmDialog(
            'Recategorise ' + ch.length + ' transactions?',
            'This changes past records. It’s logged in the audit history.',
            'Apply',
        ))
    )
        return;
    ch.forEach((t) => {
        t.cat = x.cat;
        if (fieldValue(sheetBody, '#rtag'))
            t.tags = [...new Set([...(t.tags || []), fieldValue(sheetBody, '#rtag')])];
    });
    logAudit('Applied rule to history', x.val + ' → ' + x.cat + ' (' + ch.length + ')');
    saveState();
    toast(ch.length + ' transactions updated');
    sheetBody.querySelector('[data-x=test]').click();
}

/** Runs the rule being edited against past entries and shows what it would do. */
function runRuleTest(sheetBody) {
    const x = {
        field: fieldValue(sheetBody, '#rf'),
        op: fieldValue(sheetBody, '#ro'),
        val: fieldValue(sheetBody, '#rv'),
        cat: fieldValue(sheetBody, '#rcat'),
    };
    if (!x.val) {
        showFormError(sheetBody, 'Enter the text to match.');
        return;
    }
    const m = appState.txns.filter((transaction) => ruleMatch(x, transaction));
    const ch = m.filter((t) => t.cat != x.cat);
    sheetBody.querySelector('#rtest').innerHTML = ruleTestResult(x, m, ch);
    const ap = sheetBody.querySelector('[data-x=apply]');
    if (ap) ap.onclick = () => applyRuleToHistory(sheetBody, x, ch);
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
        mount(sheetBody) {
            sheetBody.querySelector('[data-x=test]').onclick = () => runRuleTest(sheetBody);
        },
        onOk(sheetBody) {
            const o = {
                field: fieldValue(sheetBody, '#rf'),
                op: fieldValue(sheetBody, '#ro'),
                val: fieldValue(sheetBody, '#rv'),
                cat: fieldValue(sheetBody, '#rcat'),
                tag: fieldValue(sheetBody, '#rtag'),
            };
            if (!o.val) return showFormError(sheetBody, 'Enter the text to match.');
            if (isNew) appState.rules.unshift({ id: generateId('u'), ...o, on: true });
            else Object.assign(findById(appState.rules, r.id), o);
            logAudit(isNew ? 'Added rule' : 'Edited rule', o.val + ' → ' + o.cat);
            saveState();
            if (topOfStack().s === 'rules') rerender();
            toast('Rule saved');
        },
    });
}

actions.delRule = async (dataset) => {
    if (!(await confirmDialog('Delete rule?', '', 'Delete', true))) return;
    appState.rules = appState.rules.filter((rule) => rule.id != dataset.id);
    saveState();
    closeSheet();
    rerender();
    toast('Rule deleted');
};
