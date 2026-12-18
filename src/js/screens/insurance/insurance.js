/**
 * Insurance
 *
 * Policies and premium reminders.
 */

let shownPolicies = {};

/** The next renewal date of a policy: this year's, or next year's if it has already passed. */
function policyRenewal(p) {
    let d = dateInMonth(CURRENT_MONTH_KEY.slice(0, 4) + '-' + padTwoDigits(p.month), p.day);
    if (d < TODAY_KEY)
        d = dateInMonth(+CURRENT_MONTH_KEY.slice(0, 4) + 1 + '-' + padTwoDigits(p.month), p.day);
    return d;
}

screens.insurance = () => ({
    title: 'Insurance',
    right: `<button class="nbtn" data-act="addPol" aria-label="Add policy">${iconSvg('plus')}</button>`,
    body: insuranceEmptyState() + insuranceOverview(),
});

function insuranceEmptyState() {
    if (appState.insurance.length) return '';
    return (
        emptyView('shield', 'No policies yet', 'Add a policy to see premiums and renewal dates.') +
        `<button class="btn" data-act="addPol">${iconSvg('plus')} Add a policy</button>`
    );
}

/** Totals, the renewals list and the masked-number note; nothing when there are no policies. */
function insuranceOverview() {
    if (!appState.insurance.length) return '';
    // The sections are joined with a newline and a space, exactly as the old single template did.
    return [
        insuranceTotals(),
        insuranceRenewals(),
        noteBox('Policy numbers are masked. Showing one asks for your passcode.', 'lock'),
    ].join('\n ');
}

/** Two tiles: yearly premiums and life cover. */
function insuranceTotals() {
    const lifeCover = sumBy(
        appState.insurance.filter((policy) => /life/i.test(policy.type)),
        (p) => p.cover,
    );
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Yearly premiums</div>`,
            `<div class="v">${formatMoney(sumBy(appState.insurance, (p) => p.premium))}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Life cover</div>`,
            `<div class="v">${formatMoneyShort(lifeCover)}</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Policies in order of their next renewal. */
function insuranceRenewals() {
    const rows = appState.insurance
        .slice()
        .sort((a, b) => policyRenewal(a).localeCompare(policyRenewal(b)))
        .map((p) =>
            listItem({
                icon: actionChip(
                    p.type === 'Health' ? 'heart-pulse' : p.type === 'Vehicle' ? 'car' : 'shield',
                    '#4C7A9A',
                ),
                t1: escapeHtml(p.provider),
                t2:
                    p.type +
                    ' · renews ' +
                    dateLabel(policyRenewal(p)) +
                    ' · in ' +
                    daysBetween(TODAY_KEY, policyRenewal(p)) +
                    ' days',
                rt: formatMoney(p.premium),
                act: 'polView',
                ds: `data-id="${p.id}"`,
                chev: 1,
            }),
        )
        .join('');
    return `<div class="sh">Upcoming renewals</div><div class="list">${rows}</div>`;
}

actions.polView = (dataset) => {
    const policy = findById(appState.insurance, dataset.id);
    const paid = appState.txns.filter(
        (transaction) =>
            transaction.cat === 'Insurance' &&
            normaliseMerchant(transaction.mer).startsWith(
                normaliseMerchant(policy.provider).slice(0, 5),
            ),
    );
    const show = shownPolicies[policy.id];
    sheet({
        title: policy.type + ' insurance',
        body: policyViewBody(policy, paid, show),
    });
};

/** Sheet body for one policy: details with a masked number, then its premium history. */
function policyViewBody(p, paid, show) {
    const number = show ? escapeHtml(p.policy) : '•••• ' + escapeHtml(p.policy.slice(-4));
    const history = paid.length
        ? paid.map((t) => transactionRow(t)).join('')
        : emptyView('receipt', 'No premium payments found');
    // The two parts are joined with a newline and a space, exactly as the old single template did.
    return [
        [
            [
                `<div class="card">`,
                `<b style="font-size:17px">${escapeHtml(p.name)}</b>`,
                `<div class="sub small">${escapeHtml(p.provider)}</div>`,
            ].join(''),
            [
                `<div class="row" style="margin-top:8px">`,
                `<span>Policy number</span>`,
                `<span class="flex">`,
                `<span class="num">${number}</span>`,
                `<button class="lnk" data-act="polShow" data-id="${p.id}">`,
                show ? 'Hide' : 'Show',
                `</button>`,
                `</span>`,
                `</div>`,
            ].join(''),
            `<div class="row"><span>Cover</span><b class="num">${formatMoney(p.cover)}</b></div>`,
            `<div class="row"><span>Premium</span><b class="num">${formatMoney(p.premium)} a year</b></div>`,
            `<div class="row"><span>Renews</span><b>${p.day} ${MONTH_NAMES[p.month - 1]}</b></div>`,
            `<div class="row"><span>Nominee</span><span>${escapeHtml(p.nominee)}</span></div></div>`,
        ].join(''),
        [
            `<div class="sh">Premium history</div>`,
            `<div class="list">${history}</div>`,
            `<button class="btn danger" data-act="delPol" data-id="${p.id}">Delete policy</button>`,
        ].join(''),
    ].join('\n ');
}

actions.polShow = (dataset) => {
    if (!shownPolicies[dataset.id]) {
        closeSheet();
        (appState.set.pinSet
            ? verifyPad({ sub: 'Confirm it’s you to show the policy number' })
            : confirmDialog('Show policy number?', 'It hides again after 30 seconds.', 'Show')
        ).then((ok) => {
            if (ok) {
                shownPolicies[dataset.id] = 1;
                actions.polView(dataset);
                setTimeout(() => {
                    shownPolicies[dataset.id] = 0;
                }, 30000);
            }
        });
    } else {
        shownPolicies[dataset.id] = 0;
        closeSheet();
        actions.polView(dataset);
    }
};

actions.delPol = async (dataset) => {
    if (!(await confirmDialog('Delete policy?', '', 'Delete', true))) return;
    appState.insurance = appState.insurance.filter((policy) => policy.id != dataset.id);
    saveState();
    closeSheet();
    rerender();
    toast('Policy deleted');
};

/** Sheet body for adding a policy. */
function policyFormBody() {
    const types = ['Health', 'Life', 'Term life', 'Vehicle', 'Other']
        .map((t) => `<option>${t}</option>`)
        .join('');
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>Type</span>`,
            `<select id="pt">${types}</select>`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Provider</span>`,
            `<input id="pp">`,
            `</label>`,
            `<label>`,
            `<span>Plan name</span>`,
            `<input id="pn">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Policy no.</span>`,
            `<input id="pno" autocomplete="off">`,
            `</label>`,
            `<label>`,
            `<span>Cover ₹</span>`,
            `<input id="pc2" type="number">`,
            `</label>`,
        ].join(''),
        `<label><span>Premium ₹/yr</span><input id="ppr" type="number"></label>`,
        [
            `<label>`,
            `<span>Renewal date</span>`,
            `<input id="pd2" type="date" min="${TODAY_KEY}">`,
            `</label>`,
            `<label>`,
            `<span>Nominee</span>`,
            `<input id="pnm">`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

actions.addPol = () =>
    sheet({
        title: 'Add policy',
        ok: 'Save',
        body: policyFormBody(),
        onOk(sheetBody) {
            const o = {
                type: fieldValue(sheetBody, '#pt'),
                provider: fieldValue(sheetBody, '#pp'),
                name: fieldValue(sheetBody, '#pn') || fieldValue(sheetBody, '#pt'),
                policy: fieldValue(sheetBody, '#pno'),
                cover: +fieldValue(sheetBody, '#pc2'),
                premium: +fieldValue(sheetBody, '#ppr'),
                nominee: fieldValue(sheetBody, '#pnm') || '—',
            };
            const d = fieldValue(sheetBody, '#pd2');
            if (!o.provider) return showFormError(sheetBody, 'Enter the provider.');
            if (!(o.premium > 0)) return showFormError(sheetBody, 'Enter the yearly premium.');
            if (!d) return showFormError(sheetBody, 'Choose the renewal date.');
            o.month = +d.slice(5, 7);
            o.day = +d.slice(8);
            appState.insurance.push({ id: generateId('i'), ...o });
            logAudit('Added policy', o.provider);
            saveState();
            rerender();
            toast('Policy added');
        },
    });
