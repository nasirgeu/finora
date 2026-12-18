/**
 * Recurring and subscriptions
 *
 * Detect, add and pay recurring items.
 */

function detectRecurring() {
    const by = {};
    appState.txns
        .filter(
            (transaction) =>
                transaction.type === 'expense' && daysBetween(transaction.date, TODAY_KEY) <= 200,
        )
        .forEach((transaction) => {
            const k = normaliseMerchant(transaction.mer);
            by[k] = by[k] || {
                mer: transaction.mer,
                cat: transaction.cat,
                ms: new Set(),
                amts: [],
            };
            by[k].ms.add(monthKeyOf(transaction.date));
            by[k].amts.push(transaction.amt);
        });
    return Object.values(by)
        .filter((x) => x.ms.size >= 4)
        .map((x) => {
            const a = x.amts.sort((p, q) => p - q);
            const med = a[Math.floor(a.length / 2)];
            const steady = a.filter((v) => Math.abs(v - med) / med < 0.12).length / a.length;
            return { ...x, med, steady, months: x.ms.size };
        })
        .filter((x) => x.steady > 0.7 && x.amts.length <= x.months + 1)
        .sort((a, b) => b.med - a.med);
}

screens.recurring = () => {
    const det = detectRecurring().filter(
        (d) =>
            !appState.recurring.some(
                (recurringItem) =>
                    normaliseMerchant(recurringItem.name).slice(0, 6) ==
                    normaliseMerchant(d.mer).slice(0, 6),
            ),
    );
    const subs = appState.txns.filter(
        (transaction) =>
            transaction.cat === 'Subscriptions' && daysBetween(transaction.date, TODAY_KEY) <= 365,
    );
    const sb = {};
    subs.forEach((t) => (sb[t.mer] = (sb[t.mer] || 0) + t.amt));
    return {
        title: 'Recurring payments',
        right: `<button class="nbtn" data-act="addRec" aria-label="Add recurring payment">${iconSvg('plus')}</button>`,
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            recurringTotals(subs),
            recurringScheduled(),
            recurringSubscriptionsChart(sb),
            recurringDetected(det),
        ].join('\n '),
    };
};

/** Two tiles: what recurs each month and what subscriptions cost over 12 months. */
function recurringTotals(subs) {
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Each month</div>`,
            `<div class="v">${formatMoney(sumBy(appState.recurring, (r) => r.amt))}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Subscriptions, last 12 months</div>`,
            `<div class="v">${formatMoney(sumBy(subs, (t) => t.amt))}</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** One row per scheduled payment or income, with a "Mark paid" button until this month's is recorded. */
function recurringScheduled() {
    const rows =
        appState.recurring.map(recurringRow).join('') || emptyView('repeat', 'Nothing scheduled');
    return `<div class="sh">Scheduled</div><div class="list">${rows}</div>`;
}

function recurringRow(r) {
    const paid = isRecPaid(r, CURRENT_MONTH_KEY);
    const inc = r.type === 'income';
    return listItem({
        icon: categoryChip(r.cat),
        t1: escapeHtml(r.name),
        t2:
            (r.freq || 'Monthly') +
            ' on the ' +
            r.day +
            ordinalSuffix(r.day) +
            ' · ' +
            (inc ? 'income' : r.method) +
            ' · ' +
            (paid
                ? (inc ? 'received' : 'paid') +
                  ' for ' +
                  MONTH_SHORT_NAMES[+CURRENT_MONTH_KEY.slice(5) - 1]
                : 'due ' + relativeDayLabel(dateInMonth(CURRENT_MONTH_KEY, r.day))),
        rt: `<span class="${inc ? 'pos' : ''}">${inc ? '+' : ''}${formatMoney(r.amt)}</span>`,
        rt2: paid
            ? `<span class="pill g">${inc ? 'Received' : 'Paid'}</span>`
            : [
                  `<button class="btn sm sec" data-act="payRec" data-id="${r.id}" style="height:26px;font-size:12px">`,
                  inc ? 'Received' : 'Mark paid',
                  `</button>`,
              ].join(''),
        act: 'editRec',
        ds: `data-id="${r.id}"`,
    });
}

/** Horizontal bars of subscription cost per merchant over 12 months. */
function recurringSubscriptionsChart(sheetBody) {
    const bars = horizontalBars(
        Object.entries(sheetBody)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => ({ label: k, val: v, col: '#7A62C9' })),
    );
    return `<div class="sh">Subscriptions by cost · 12 months</div><div class="card">${bars}</div>`;
}

/** Up to six detected payment patterns that are not yet tracked, each with a Track link. */
function recurringDetected(det) {
    const rows = det.length
        ? det
              .slice(0, 6)
              .map((d) =>
                  listItem({
                      icon: categoryChip(d.cat),
                      t1: escapeHtml(d.mer),
                      t2: `Seen in ${d.months} of the last 7 months · about ${formatMoney(d.med)}`,
                      rt: '<span class="lnk">Track</span>',
                      act: 'trackDet',
                      ds: `data-m="${escapeHtml(d.mer)}" data-c="${escapeHtml(d.cat)}" data-a="${d.med}"`,
                  }),
              )
              .join('')
        : emptyView('scan-search', 'No new patterns found');
    return [
        `<div class="sh">`,
        `<span>Detected patterns</span>`,
        `<span>${det.length}</span>`,
        `</div>`,
        `<div class="list">${rows}</div>`,
    ].join('');
}

actions.payRec = (dataset) => {
    const recurringItem = findById(appState.recurring, dataset.id);
    if (isRecPaid(recurringItem, CURRENT_MONTH_KEY)) {
        toast('Already paid this month');
        return;
    }
    const t = {
        id: generateId('t'),
        type: recurringItem.type === 'income' ? 'income' : 'expense',
        amt: recurringItem.amt,
        mer: recurringItem.name,
        cat: recurringItem.cat,
        sub: recurringItem.sub || '',
        acct: recurringItem.acct,
        to: '',
        method: recurringItem.method,
        date: TODAY_KEY,
        time: new Date().toTimeString().slice(0, 5),
        tags: [],
        note: '',
        ref: '',
        src: 'recurring',
        recId: recurringItem.id,
    };
    t.fp = fingerprintOf(t);
    appState.txns.unshift(t);
    logAudit('Marked recurring paid', recurringItem.name);
    saveState();
    if (openSheets.length) closeSheet();
    rerender();
    toast(recurringItem.name + ' marked as paid', () => {
        appState.txns = appState.txns.filter((transaction) => transaction != t);
        saveState();
        rerender();
    });
};

actions.trackDet = (dataset) =>
    recForm(
        {
            name: dataset.m,
            cat: dataset.c,
            amt: +dataset.a,
            day: 5,
            method: 'UPI',
            acct: defaultAccountId(),
        },
        true,
    );

/** Sheet body for a recurring payment or income: name, amount, category, schedule, method and account. */
function recFormBody(r, ty, isNew) {
    const freqs = ['Monthly', 'Quarterly', 'Yearly']
        .map((x) => `<option ${x == (r.freq || 'Monthly') ? 'selected' : ''}>${x}</option>`)
        .join('');
    const days = Array.from(
        { length: 28 },
        (_, i) => `<option ${i + 1 == r.day ? 'selected' : ''}>${i + 1}</option>`,
    ).join('');
    const methods = PAYMENT_METHODS.map(
        (m) => `<option ${m == r.method ? 'selected' : ''}>${m}</option>`,
    ).join('');
    const remove =
        !isNew && r.id
            ? `<button class="btn danger" data-act="delRec" data-id="${r.id}">Delete</button>`
            : '';
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Name</span>`,
            `<input id="rn" value="${escapeHtml(r.name)}">`,
            `</label>`,
        ].join(''),
        `<label><span>Amount ₹</span><input id="ra" type="number" value="${r.amt}"></label>`,
        `<label><span>Category</span><select id="rc">${catOpts(ty, r.cat)}</select></label>`,
        [
            `<label>`,
            `<span>Repeats</span>`,
            `<select id="rq">${freqs}</select>`,
            `</label>`,
            `<label>`,
            `<span>Day of month</span>`,
            `<select id="rd">${days}</select>`,
            `</label>`,
        ].join(''),
        `<label><span>Paid with</span><select id="rm">${methods}</select></label>`,
        [
            `<label>`,
            `<span>Account</span>`,
            `<select id="rac">${acctOpts(r.acct)}</select>`,
            `</label>`,
            `</div>`,
            `</div>`,
            `${remove}`,
        ].join(''),
    ].join('');
}

function recForm(r, isNew) {
    isNew = isNew || !r;
    r = r || {
        name: '',
        cat: 'Subscriptions',
        amt: '',
        day: 1,
        method: 'UPI',
        acct: defaultAccountId(),
        freq: 'Monthly',
        type: 'expense',
    };
    const ty = r.type || 'expense';
    sheet({
        title: isNew
            ? ty === 'income'
                ? 'New recurring income'
                : 'New recurring payment'
            : 'Edit recurring ' + (ty === 'income' ? 'income' : 'payment'),
        ok: 'Save',
        body: recFormBody(r, ty, isNew),
        onOk(sheetBody) {
            const o = {
                name: fieldValue(sheetBody, '#rn'),
                amt: +fieldValue(sheetBody, '#ra'),
                cat: fieldValue(sheetBody, '#rc'),
                day: +fieldValue(sheetBody, '#rd'),
                method: fieldValue(sheetBody, '#rm'),
                acct: fieldValue(sheetBody, '#rac'),
                freq: fieldValue(sheetBody, '#rq'),
                type: ty,
            };
            if (!o.name) return showFormError(sheetBody, 'Enter a name.');
            if (!(o.amt > 0)) return showFormError(sheetBody, 'Enter the amount.');
            if (isNew)
                appState.recurring.push({
                    id: generateId('r'),
                    ...o,
                    startM: CURRENT_MONTH_KEY,
                    key: '',
                });
            else Object.assign(findById(appState.recurring, r.id), o);
            saveState();
            rerender();
            toast('Recurring payment saved');
        },
    });
}

actions.addRec = () => recForm();

actions.editRec = (dataset) => recForm(findById(appState.recurring, dataset.id));

actions.delRec = async (dataset) => {
    if (
        !(await confirmDialog(
            'Delete recurring payment?',
            'Past transactions are kept.',
            'Delete',
            true,
        ))
    )
        return;
    appState.recurring = appState.recurring.filter(
        (recurringItem) => recurringItem.id != dataset.id,
    );
    saveState();
    closeSheet();
    rerender();
    toast('Deleted');
};
