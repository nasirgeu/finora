/**
 * SMS inbox
 *
 * Review and approve bank SMS pasted by the owner.
 */

/** Parses an inbox message and finds a saved transaction it duplicates, if any. */
function inboxParsed(m) {
    const p = parseSms(m.text);
    const fp = p.ref ? 'ref:' + p.ref : fingerprintOf({ ...p, mer: p.mer });
    const dup =
        appState.txns.find((transaction) => transaction.fp == fp) ||
        appState.txns.find(
            (transaction) =>
                transaction.amt == p.amt &&
                transaction.date == p.date &&
                normaliseMerchant(transaction.mer).slice(0, 5) ==
                    normaliseMerchant(p.mer).slice(0, 5),
        );
    return { ...p, fp, dup };
}

/** Small status label on a message: Added, Ignored, Already recorded, Couldn’t read or New. */
function inboxPill(st) {
    if (st === 'approved') return '<span class="pill g">Added</span>';
    if (st === 'ignored') return '<span class="pill">Ignored</span>';
    if (st === 'dup') return '<span class="pill y">Already recorded</span>';
    if (st === 'bad') return '<span class="pill r">Couldn’t read</span>';
    return '<span class="pill a">New</span>';
}

/** Where a message stands: its saved state, or for a new one whether it is a duplicate or unreadable. */
function inboxStatus(m, p) {
    return m.st !== 'new' ? m.st : p.dup ? 'dup' : !p.ok ? 'bad' : 'new';
}

/** Top line of a message card: sender, when it arrived and its status label. */
function inboxMessageHead(m, st) {
    return [
        `<div class="flex small">`,
        `<b>${escapeHtml(m.from)}</b>`,
        `<span class="sub grow">`,
        `${relativeDayLabel(m.at.slice(0, 10))} ${m.at.slice(11)}`,
        `</span>`,
        inboxPill(st),
        `</div>`,
    ].join('');
}

/** What Finora read from the message: amount, merchant, date, account, category and reference. */
function inboxParsedFields(transaction) {
    if (!transaction.ok) return '';
    return [
        [
            `<dl class="kv">`,
            `<dt>Amount</dt>`,
            `<dd class="${transaction.type === 'income' ? 'pos' : ''}">`,
            `${transaction.type === 'income' ? '+' : '−'}${formatMoney(transaction.amt, { show: true })}`,
            `</dd>`,
        ].join(''),
        `<dt>Merchant</dt><dd>${escapeHtml(transaction.mer)}</dd><dt>Date</dt><dd>${dateLabel(transaction.date)}</dd>`,
        `<dt>Account</dt><dd>${escapeHtml(accountName(transaction.acct))} · ${transaction.method}</dd>`,
        `<dt>Category</dt><dd>${escapeHtml(transaction.cat)} <span class="sub">(${escapeHtml(transaction.by)})</span></dd>`,
        `${transaction.ref ? `<dt>Reference</dt><dd>${transaction.ref}</dd>` : ''}</dl>`,
    ].join('');
}

/** Buttons under a message: Approve / Edit / Ignore, or Dismiss (with the matching record for duplicates). */
function inboxActions(m, p, st) {
    if (st === 'new') {
        return [
            [
                `<div class="g3" style="margin-top:10px">`,
                `<button class="btn sm" style="width:100%" data-act="smsOk" data-id="${m.id}">Approve</button>`,
            ].join(''),
            `<button class="btn sm sec" style="width:100%" data-act="smsEdit" data-id="${m.id}">Edit</button>`,
            [
                `<button class="btn sm plain" style="width:100%" data-act="smsNo" data-id="${m.id}">Ignore</button>`,
                `</div>`,
            ].join(''),
        ].join('');
    }
    if (st === 'dup') {
        const same = p.ref ? ' (same reference)' : '';
        return [
            `<div class="flex" style="margin-top:8px">`,
            `<span class="tiny sub grow">Matches ${escapeHtml(p.dup.mer)} on ${dateLabelShort(p.dup.date)}${same}`,
            `</span>`,
            `<button class="btn sm plain" data-act="smsNo" data-id="${m.id}">Dismiss</button>`,
            `</div>`,
        ].join('');
    }
    if (st === 'bad') {
        return [
            `<div class="flex" style="margin-top:8px">`,
            `<button class="btn sm plain" data-act="smsNo" data-id="${m.id}">Dismiss</button>`,
            `</div>`,
        ].join('');
    }
    return '';
}

/** One message card: the text as received, what was read from it and what can be done with it. */
function inboxMessage(m) {
    const p = inboxParsed(m);
    const st = inboxStatus(m, p);
    // The parts are joined with a newline and two spaces, exactly as the old single template did.
    return (
        [
            [
                `<div class="msg" style="${m.st !== 'new' ? 'opacity:.6' : ''}">`,
                inboxMessageHead(m, st),
                `<div class="sms">${escapeHtml(m.text)}</div>`,
            ].join(''),
            inboxParsedFields(p),
            inboxActions(m, p, st),
        ].join('\n  ') + '</div>'
    );
}

/** "Approve all N new" button, only when at least one new message can be approved. */
function inboxApproveAll(newOk) {
    if (!newOk.length) return '';
    return [
        `<button class="btn" data-act="smsAll" style="margin-bottom:12px">`,
        `${iconSvg('check-check')} Approve all ${newOk.length} new</button>`,
    ].join('');
}

/** Demo-only button that adds a made-up bank SMS. */
function inboxSimulateButton() {
    if (!isDemo()) return '';
    return (
        '<button class="btn plain" data-act="smsSim">' +
        iconSvg('message-square-plus') +
        ' Simulate a new bank SMS</button>'
    );
}

/** Short explanation of how the inbox works. */
function inboxHowItWorks() {
    return [
        `<div class="sh">How this works</div><div class="card small" style="line-height:1.55">`,
        `iOS does not let apps read your messages. Copy a bank SMS, tap the clipboard button above and paste it here. `,
        [
            `Finora reads the amount, debit or credit, merchant, date and reference, checks for duplicates, and saves nothing until you approve it.</div>`,
        ].join(''),
    ].join('');
}

screens.inbox = () => {
    const L = appState.inbox
        .slice()
        .sort(
            (a, b) =>
                (a.st === 'new' ? 0 : 1) - (b.st === 'new' ? 0 : 1) || b.at.localeCompare(a.at),
        );
    const newOk = L.filter((m) => m.st === 'new' && !inboxParsed(m).dup && inboxParsed(m).ok);
    const messages =
        L.map(inboxMessage).join('') ||
        emptyView(
            'inbox',
            'No messages',
            'Copy a bank SMS, then tap the clipboard button above to paste it here.',
        );
    return {
        title: 'SMS inbox',
        sub:
            (isDemo() ? '<span class="demo">Simulated messages</span> ' : '') +
            'Nothing is saved until you approve it.',
        right: [
            `<button class="nbtn" data-act="smsPaste" aria-label="Paste an SMS">${iconSvg('clipboard-paste')}</button>`,
        ].join(''),
        // The parts are joined with a newline and a space, exactly as the old single template did.
        body: [inboxApproveAll(newOk), messages, inboxSimulateButton(), inboxHowItWorks()].join(
            '\n ',
        ),
    };
};

/** A draft transaction built from a parsed message. */
function smsTx(m, transaction) {
    return {
        id: generateId('t'),
        type: transaction.type,
        amt: transaction.amt,
        mer: transaction.mer,
        cat: transaction.cat,
        acct: transaction.acct,
        to: '',
        method: transaction.method,
        date: transaction.date,
        time: m.at.slice(11) || '12:00',
        tags: [],
        note: '',
        ref: transaction.ref,
        src: 'sms',
    };
}

actions.smsOk = (dataset) => {
    const message = findById(appState.inbox, dataset.id);
    const p = inboxParsed(message);
    if (p.dup) {
        toast('Already recorded');
        return;
    }
    const t = smsTx(message, p);
    t.fp = p.fp;
    appState.txns.unshift(t);
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    message.st = 'approved';
    message.tx = t.id;
    logAudit('Approved SMS', p.mer + ' ' + p.amt);
    saveState();
    rerender();
    toast('Added ' + p.mer + ' · ' + formatMoney(p.amt, { show: true }), () => {
        appState.txns = appState.txns.filter((transaction) => transaction != t);
        message.st = 'new';
        saveState();
        rerender();
    });
};

actions.smsEdit = (dataset) => {
    const message = findById(appState.inbox, dataset.id);
    const p = inboxParsed(message);
    txForm(
        {
            ...smsTx(message, p),
            id: null,
            onSaved: (n) => {
                message.st = 'approved';
                message.tx = n.id;
                saveState();
                rerender();
            },
        },
        'Review SMS',
    );
};

actions.smsNo = (dataset) => {
    const message = findById(appState.inbox, dataset.id);
    message.st = 'ignored';
    saveState();
    rerender();
    toast('Ignored', () => {
        message.st = 'new';
        saveState();
        rerender();
    });
};

actions.smsAll = async () => {
    const L = appState.inbox
        .filter((message) => message.st === 'new')
        .map((m) => [m, inboxParsed(m)])
        .filter(([m, p]) => !p.dup && p.ok);
    if (
        !(await confirmDialog(
            'Approve all?',
            `${L.length} transactions will be added. You can edit them later.`,
            'Approve all',
        ))
    )
        return;
    L.forEach(([m, p]) => {
        const t = smsTx(m, p);
        t.fp = p.fp;
        appState.txns.unshift(t);
        m.st = 'approved';
    });
    appState.txns.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    logAudit('Approved SMS batch', L.length + ' messages');
    saveState();
    rerender();
    toast(L.length + ' transactions added');
};

actions.smsSim = () => {
    const R = Math.random;
    const pick = (a) => a[Math.floor(R() * a.length)];
    const amt = Math.round(100 + R() * 1900);
    const ref = String(Math.floor(6e11 + R() * 3e11));
    const d = parseDateKey(TODAY_KEY);
    const ds =
        padTwoDigits(d.getDate()) +
        '/' +
        padTwoDigits(d.getMonth() + 1) +
        '/' +
        String(d.getFullYear()).slice(2);
    const mer = pick([
        'ZOMATO',
        'UBER INDIA',
        'BLINKIT',
        'HP PETROL PUMP',
        'DECATHLON',
        'APOLLO PHARMACY',
        'CHAAYOS',
    ]);
    appState.inbox.unshift({
        id: generateId('m'),
        from: 'HDFCBK',
        at: TODAY_KEY + ' ' + new Date().toTimeString().slice(0, 5),
        text: `Sent Rs.${amt}.00 From HDFC Bank A/C *4821 To ${mer} On ${ds} Ref ${ref} Not You? Call 18002586161`,
        st: 'new',
    });
    saveState();
    rerender();
    toast('New bank SMS received (simulated)', null, 'message-square');
};

/** Sheet body for pasting an SMS: a text box and the supported formats. */
function smsPasteBody() {
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<textarea class="inp box" id="smst" style="height:140px;text-align:left;padding:10px"`,
            ` placeholder="Paste a bank or UPI message">`,
            `</textarea>`,
        ].join(''),
        [
            `<p class="hint"`,
            ` style="margin-top:8px">Supports HDFC, SBI, ICICI and Paytm formats. It goes to the inbox for review.</p>`,
        ].join(''),
    ].join('');
}

actions.smsPaste = () =>
    sheet({
        title: 'Paste an SMS',
        ok: 'Parse',
        body: smsPasteBody(),
        onOk(sheetBody) {
            const t = fieldValue(sheetBody, '#smst');
            if (!t) return showFormError(sheetBody, 'Paste a message first.');
            if (!parseSms(t).ok)
                return showFormError(sheetBody, 'Couldn’t find an amount in that message.');
            appState.inbox.unshift({
                id: generateId('m'),
                from: 'Pasted',
                at: TODAY_KEY + ' ' + new Date().toTimeString().slice(0, 5),
                text: t,
                st: 'new',
            });
            saveState();
            rerender();
            toast('Added to inbox for review');
        },
    });
