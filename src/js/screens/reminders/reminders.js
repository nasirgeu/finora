/**
 * Reminders
 *
 * In-app reminders (a web app cannot alert while closed).
 */

SC.reminders = () => ({
  title: 'Reminders',
  sub: 'Shown here, on Home and in the Calendar. A web app on iPhone can’t alert you while Finora is closed.',
  right: `<button class="nbtn" data-act="addRem" aria-label="Add reminder">${ic('plus')}</button>`,
  // The sections are joined with a newline and a space (a blank line before the last), exactly as the old single template did.
  body: [remindersNext45Days(), remindersOwnList()].join('\n ') + '\n\n ' + remindersCalendarLink(),
});

/** Commitments and reminders due in the next 45 days (at most 14), or "Nothing due". */
function remindersNext45Days() {
  const ev = upcoming(TD, addD(TD, 45)).filter(e => !e.paid && e.kind != 'Salary');
  const rows = ev.length
    ? ev
        .slice(0, 14)
        .map(e =>
          li({
            icon: ibd(e.ic, e.kind == 'Reminder' ? '#D97706' : e.inflow ? 'var(--pos)' : '#5F6BD8'),
            t1: esc(e.name),
            t2: e.kind + ' · ' + relDay(e.d) + ' · ' + dlab(e.d),
            rt: e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${M(e.amt)}</span>` : '',
            act: 'evt',
            ds: `data-e="${esc(JSON.stringify(e))}"`,
          })
        )
        .join('')
    : empty('bell', 'Nothing due');
  return `<div class="sh">Next 45 days</div><div class="list">${rows}</div>`;
}

/** The owner's own reminders with an on/off switch each. */
function remindersOwnList() {
  const rows =
    (S.reminders || [])
      .map(x =>
        li({
          icon: ibx('bell', '#D9A100'),
          t1: esc(x.name),
          t2:
            (x.repeat == 'Once' ? dlab(x.date) : x.repeat + ' from ' + dlab(x.date)) +
            (x.amt ? ' · ' + M(x.amt) : ''),
          rt: toggle('remOn', x.on !== false, `data-id="${x.id}"`),
          act: 'editRem',
          ds: `data-id="${x.id}"`,
        })
      )
      .join('') ||
    empty(
      'bell-plus',
      'No custom reminders',
      'Add one for a PUC renewal, a tax deadline or anything else.'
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
    li({ icon: ibx('calendar', '#c8352c'), t1: 'Open financial calendar', go: 'calendar' }),
    `</div>`,
  ].join('');
}

A.remOn = (d, el, e) => {
  e.stopPropagation();
  const x = byId(S.reminders, d.id);
  x.on = el.checked;
  save();
  toast(el.checked ? 'Reminder on' : 'Reminder off', null, el.checked ? 'bell' : 'bell-off');
};

/** Sheet body for a reminder: title, date, repeat, amount and a delete button when editing. */
function remFormBody(x, isNew) {
  const repeats = ['Once', 'Monthly', 'Yearly']
    .map(r => `<option ${r == x.repeat ? 'selected' : ''}>${r}</option>`)
    .join('');
  const remove = isNew
    ? ''
    : `<button class="btn danger" data-act="delRem" data-id="${x.id}">Delete reminder</button>`;
  return [
    [
      `<div class="err" style="display:none">`,
      `</div>`,
      `<div class="form">`,
      `<div class="fl">`,
      `<label>`,
      `<span>Title</span>`,
      `<input id="rmn" value="${esc(x.name)}" placeholder="Pay society maintenance" autofocus>`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Date</span>`,
      `<input id="rmd" type="date" value="${x.date}">`,
      `</label>`,
      `<label>`,
      `<span>Repeats</span>`,
      `<select id="rmr">${repeats}</select>`,
      `</label>`,
    ].join(''),
    [
      `<label>`,
      `<span>Amount ₹</span>`,
      `<input id="rma" type="number" value="${x.amt || ''}" placeholder="Optional">`,
      `</label>`,
      `</div>`,
      `</div>`,
      `${remove}`,
    ].join(''),
  ].join('');
}

function remForm(x) {
  const isNew = !x;
  x = x || { name: '', amt: '', date: addD(TD, 7), repeat: 'Once', on: true };
  sheet({
    title: isNew ? 'New reminder' : 'Edit reminder',
    ok: 'Save',
    body: remFormBody(x, isNew),
    onOk(sb) {
      const o = {
        name: fv(sb, '#rmn'),
        date: fv(sb, '#rmd'),
        repeat: fv(sb, '#rmr'),
        amt: +fv(sb, '#rma') || 0,
      };
      if (!o.name) return ferr(sb, 'Give the reminder a title.');
      if (!o.date) return ferr(sb, 'Choose a date.');
      S.reminders = S.reminders || [];
      if (isNew) S.reminders.push({ id: uid('x'), ...o, on: true });
      else Object.assign(byId(S.reminders, x.id), o);
      save();
      rr();
      toast('Reminder scheduled for 9:00 AM on ' + dlab(o.date) + ' (simulated)', null, 'bell');
    },
  });
}

A.addRem = () => remForm();

A.editRem = d => remForm(byId(S.reminders, d.id));

A.delRem = async d => {
  if (!(await ask('Delete reminder?', '', 'Delete', true))) return;
  S.reminders = S.reminders.filter(x => x.id != d.id);
  save();
  closeSheet();
  rr();
  toast('Reminder deleted');
};
