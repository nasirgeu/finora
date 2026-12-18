/**
 * Reminders
 *
 * In-app reminders (a web app cannot alert while closed).
 */

screens.reminders = () => ({
    title: 'Reminders',
    sub: 'Shown here, on Home and in the Calendar. A web app on iPhone can’t alert you while Finora is closed.',
    right: `<button class="nbtn" data-act="addRem" aria-label="Add reminder">${iconSvg('plus')}</button>`,
    // The sections are joined with a newline and a space (a blank line before the last), exactly as the old single template did.
    body:
        [remindersNext45Days(), remindersOwnList()].join('\n ') + '\n\n ' + remindersCalendarLink(),
});

/** Commitments and reminders due in the next 45 days (at most 14), or "Nothing due". */
function remindersNext45Days() {
    const ev = upcoming(TODAY_KEY, addDays(TODAY_KEY, 45)).filter(
        (e) => !e.paid && e.kind !== 'Salary',
    );
    const rows = ev.length
        ? ev
              .slice(0, 14)
              .map((e) =>
                  listItem({
                      icon: dataChip(
                          e.ic,
                          e.kind === 'Reminder' ? '#D97706' : e.inflow ? 'var(--pos)' : '#5F6BD8',
                      ),
                      t1: escapeHtml(e.name),
                      t2: e.kind + ' · ' + relativeDayLabel(e.d) + ' · ' + dateLabel(e.d),
                      rt: e.amt
                          ? `<span class="num ${e.inflow ? 'pos' : ''}">${formatMoney(e.amt)}</span>`
                          : '',
                      act: 'evt',
                      ds: `data-e="${escapeHtml(JSON.stringify(e))}"`,
                  }),
              )
              .join('')
        : emptyView('bell', 'Nothing due');
    return `<div class="sh">Next 45 days</div><div class="list">${rows}</div>`;
}

/** The owner's own reminders with an on/off switch each. */
function remindersOwnList() {
    const rows =
        (appState.reminders || [])
            .map((reminder) =>
                listItem({
                    icon: actionChip('bell', '#D9A100'),
                    t1: escapeHtml(reminder.name),
                    t2:
                        (reminder.repeat === 'Once'
                            ? dateLabel(reminder.date)
                            : reminder.repeat + ' from ' + dateLabel(reminder.date)) +
                        (reminder.amt ? ' · ' + formatMoney(reminder.amt) : ''),
                    rt: toggleSwitch('remOn', reminder.on !== false, `data-id="${reminder.id}"`),
                    act: 'editRem',
                    ds: `data-id="${reminder.id}"`,
                }),
            )
            .join('') ||
        emptyView(
            'bell-plus',
            'No custom reminders',
            'Add one for a PUC renewal, a tax deadline or anything else.',
        );
    return [
        `<div class="sh">`,
        `<span>Your reminders</span>`,
        `<a data-act="addRem">Add</a>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

function remindersCalendarLink() {
    return [
        `<div class="list">`,
        listItem({
            icon: actionChip('calendar', '#c8352c'),
            t1: 'Open financial calendar',
            go: 'calendar',
        }),
        `</div>`,
    ].join('');
}

actions.remOn = (dataset, element, event) => {
    event.stopPropagation();
    const reminder = findById(appState.reminders, dataset.id);
    reminder.on = element.checked;
    saveState();
    toast(
        element.checked ? 'Reminder on' : 'Reminder off',
        null,
        element.checked ? 'bell' : 'bell-off',
    );
};

/** Sheet body for a reminder: title, date, repeat, amount and a delete button when editing. */
function remFormBody(reminder, isNew) {
    const repeats = ['Once', 'Monthly', 'Yearly']
        .map((r) => `<option ${r == reminder.repeat ? 'selected' : ''}>${r}</option>`)
        .join('');
    const remove = isNew
        ? ''
        : `<button class="btn danger" data-act="delRem" data-id="${reminder.id}">Delete reminder</button>`;
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Title</span>`,
            `<input id="rmn" value="${escapeHtml(reminder.name)}" placeholder="Pay society maintenance" autofocus>`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Date</span>`,
            `<input id="rmd" type="date" value="${reminder.date}">`,
            `</label>`,
            `<label>`,
            `<span>Repeats</span>`,
            `<select id="rmr">${repeats}</select>`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Amount ₹</span>`,
            `<input id="rma" type="number" value="${reminder.amt || ''}" placeholder="Optional">`,
            `</label>`,
            `</div>`,
            `</div>`,
            `${remove}`,
        ].join(''),
    ].join('');
}

function remForm(x) {
    const isNew = !x;
    x = x || { name: '', amt: '', date: addDays(TODAY_KEY, 7), repeat: 'Once', on: true };
    sheet({
        title: isNew ? 'New reminder' : 'Edit reminder',
        ok: 'Save',
        body: remFormBody(x, isNew),
        onOk(sheetBody) {
            const o = {
                name: fieldValue(sheetBody, '#rmn'),
                date: fieldValue(sheetBody, '#rmd'),
                repeat: fieldValue(sheetBody, '#rmr'),
                amt: +fieldValue(sheetBody, '#rma') || 0,
            };
            if (!o.name) return showFormError(sheetBody, 'Give the reminder a title.');
            if (!o.date) return showFormError(sheetBody, 'Choose a date.');
            appState.reminders = appState.reminders || [];
            if (isNew) appState.reminders.push({ id: generateId('x'), ...o, on: true });
            else Object.assign(findById(appState.reminders, x.id), o);
            saveState();
            rerender();
            toast(
                'Reminder scheduled for 9:00 AM on ' + dateLabel(o.date) + ' (simulated)',
                null,
                'bell',
            );
        },
    });
}

actions.addRem = () => remForm();

actions.editRem = (dataset) => remForm(findById(appState.reminders, dataset.id));

actions.delRem = async (dataset) => {
    if (!(await confirmDialog('Delete reminder?', '', 'Delete', true))) return;
    appState.reminders = appState.reminders.filter((reminder) => reminder.id != dataset.id);
    saveState();
    closeSheet();
    rerender();
    toast('Reminder deleted');
};
