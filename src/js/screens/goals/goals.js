/**
 * Goals
 *
 * Savings goals linked to funds or accounts.
 */

screens.goals = () => ({
    title: 'Goals',
    right: `<button class="nbtn" data-act="addGoal" aria-label="Add goal">${iconSvg('plus')}</button>`,
    body: goalsEmptyState() + appState.goals.map(goalCard).join('') + goalsHint(),
});

function goalsEmptyState() {
    if (appState.goals.length) return '';
    return (
        emptyView(
            'target',
            'No goals yet',
            'Save for a trip, an emergency fund, a car, a home. Finora shows how close you are.',
        ) + `<button class="btn" data-act="addGoal">${iconSvg('plus')} Add a goal</button>`
    );
}

function goalsHint() {
    if (!appState.goals.length) return '';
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
        `<div class="card"><div class="flex" style="gap:14px">${progressRing(x.pct, 78, ringColor, 8)}`,
        `<div class="grow"><div class="flex" style="gap:6px">${iconSvg(g.ic, 'acc')}<b>${escapeHtml(g.name)}</b></div>`,
        `<div class="mid2 num" style="margin-top:2px">${formatMoney(x.cur)}</div>`,
        `<div class="small sub">of ${formatMoney(g.target)} by ${monthLabel(monthKeyOf(g.date))}</div>`,
        `<span class="pill ${st[1]}" style="margin-top:4px">${st[0]}</span></div></div>`,
    ].join('');
}

/** The four label/value rows: remaining, needed per month, your contribution, estimated completion. */
function goalCardRows(g, x) {
    const late = x.est && x.est > monthKeyOf(g.date);
    const completion =
        x.left <= 0 ? 'Reached' : x.est ? monthLabelLong(x.est) : 'Set a monthly contribution';
    return [
        [
            `<div class="row small" style="margin-top:8px">`,
            `<span class="sub">Remaining</span>`,
            `<b class="num">${formatMoney(x.left)}</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row small">`,
            `<span class="sub">Needed per month</span>`,
            `<b class="num">`,
            `${formatMoney(x.need)} for ${x.mo} months</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row small">`,
            `<span class="sub">Your monthly contribution</span>`,
            `<b class="num">${x.rate ? formatMoney(x.rate) : 'Not set'}</b>`,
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
            `<div class="tiny warn" style="margin-top:4px">Add ${formatMoney(x.need - x.rate)} a month to finish by ${monthLabel(monthKeyOf(g.date))}.</div>`,
        ].join('');
    }
    if (x.left > 0 && x.rate >= x.need) {
        const monthsEarly = Math.max(0, monthsBetween(x.est, monthKeyOf(g.date)));
        return [
            `<div class="tiny pos" style="margin-top:4px">At this rate you’ll finish about ${monthsEarly} months early.</div>`,
        ].join('');
    }
    return '';
}

/** What the goal's progress is measured against: a fund, an account balance or typed-in contributions. */
function goalTracksRow(goal) {
    const source =
        goal.link === 'mf'
            ? 'Mutual fund value'
            : goal.link.startsWith('acct:')
              ? accountName(goal.link.slice(5)) + ' balance'
              : 'Contributions you add';
    const extra = goal.contribs.length && goal.link ? ' + contributions' : '';
    return `<div class="row small"><span class="sub">Tracks</span><span>${source}${extra}</span></div>`;
}

function goalCardButtons(g) {
    return [
        [
            `<div class="g2" style="margin-top:10px">`,
            `<button class="btn sm sec" style="width:100%" data-act="contrib" data-id="${g.id}">`,
            `${iconSvg('plus')}Add money</button>`,
        ].join(''),
        [
            `<button class="btn sm plain" style="width:100%" data-act="editGoal" data-id="${g.id}">Edit</button>`,
            `</div>`,
        ].join(''),
    ].join('');
}

actions.contrib = (dataset) => {
    const goal = findById(appState.goals, dataset.id);
    sheet({
        title: 'Add to ' + goal.name,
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
        onOk(sheetBody) {
            const a = +fieldValue(sheetBody, '#ca');
            if (!(a > 0)) return showFormError(sheetBody, 'Enter an amount.');
            goal.contribs.push({ d: TODAY_KEY, amt: a });
            logAudit('Goal contribution', goal.name + ' ' + a);
            saveState();
            rerender();
            toast('Added ' + formatMoney(a, { show: true }) + ' to ' + goal.name);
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
        ([v, l]) => `<option value="${v}" ${v == g.ic ? 'selected' : ''}>${l}</option>`,
    ).join('');
    const accounts = appState.accounts
        .map((account) =>
            [
                `<option value="acct:${account.id}" ${g.link == 'acct:' + account.id ? 'selected' : ''}>`,
                `${escapeHtml(account.name)} balance</option>`,
            ].join(''),
        )
        .join('');
    const remove = isNew
        ? ''
        : `<button class="btn danger" data-act="delGoal" data-id="${g.id}">Delete goal</button>`;
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
        `<label><span>Name</span><input id="gn2" value="${escapeHtml(g.name)}" placeholder="New car"></label>`,
        `<label><span>Target ₹</span><input id="gt2" type="number" value="${g.target}"></label>`,
        `<label><span>Target date</span><input id="gd2" type="date" value="${g.date}" min="${TODAY_KEY}"></label>`,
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
            `<option value="mf" ${g.link === 'mf' ? 'selected' : ''}>Mutual fund value</option>`,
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
        date: addMonths(CURRENT_MONTH_KEY, 24) + '-28',
        link: '',
        contribs: [],
    };
    sheet({
        title: isNew ? 'New goal' : 'Edit goal',
        ok: 'Save',
        body: goalFormBody(g, isNew),
        onOk(sheetBody) {
            const o = {
                name: fieldValue(sheetBody, '#gn2'),
                target: +fieldValue(sheetBody, '#gt2'),
                date: fieldValue(sheetBody, '#gd2'),
                ic: fieldValue(sheetBody, '#gi2'),
                link: fieldValue(sheetBody, '#gl2'),
                monthly: +fieldValue(sheetBody, '#gm2') || 0,
            };
            if (!o.name) return showFormError(sheetBody, 'Name your goal.');
            if (!(o.target > 0)) return showFormError(sheetBody, 'Enter a target amount.');
            if (!o.date || o.date <= TODAY_KEY)
                return showFormError(sheetBody, 'Choose a date in the future.');
            if (isNew)
                appState.goals.push({
                    id: generateId('o'),
                    ...o,
                    contribs: [],
                    created: TODAY_KEY,
                });
            else Object.assign(findById(appState.goals, g.id), o);
            saveState();
            rerender();
            toast('Goal saved');
        },
    });
}

actions.addGoal = () => goalForm();

actions.editGoal = (dataset) => goalForm(findById(appState.goals, dataset.id));

actions.delGoal = async (dataset) => {
    if (
        !(await confirmDialog(
            'Delete goal?',
            'Contributions recorded for it will be removed.',
            'Delete',
            true,
        ))
    )
        return;
    appState.goals = appState.goals.filter((goal) => goal.id != dataset.id);
    saveState();
    closeSheet();
    rerender();
    toast('Goal deleted');
};
