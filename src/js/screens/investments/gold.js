/**
 * Gold
 *
 * Holdings and the owner-entered gold rate.
 */

/** Subtitle: says the rate is entered by the owner (or flagged as manual in demo mode). */
function goldSub() {
    return isDemo() ? '<span class="demo">Manual rate · not live</span>' : 'Rate entered by you';
}

/** The "+" button in the Gold header. */
function goldAddButton() {
    return `<button class="nbtn" data-act="addGold" aria-label="Add gold">${iconSvg('plus')}</button>`;
}

/** What the Gold screen shows before any gold has been added. */
function goldEmptyBody() {
    return (
        emptyView(
            'gem',
            'No gold yet',
            'Add coins, bars or jewellery. Its value uses the 24K rate you enter.',
        ) + `<button class="btn" data-act="addGold">${iconSvg('plus')} Add gold</button>`
    );
}

/** Start of the totals card: total weight, estimated value and gain. The card stays open. */
function goldTotalsHead(g) {
    const gain = g.val - g.inv;
    return [
        [
            `<div class="card">`,
            `<div class="g2">`,
            `<div>`,
            `<div class="tiny sub">Total holding</div>`,
            `<div class="big num">`,
            `${g.g.toFixed(2)} g</div>`,
            `</div>`,
        ].join(''),
        [
            `<div style="text-align:right">`,
            `<div class="tiny sub">Estimated value</div>`,
            `<div class="mid2 num">${formatMoney(g.val)}</div>`,
        ].join(''),
        [
            `<div class="small ${g.val >= g.inv ? 'pos' : 'neg'}">`,
            `${formatMoneyShort(gain, { plus: true })} (${formatPercentSigned((gain / g.inv) * 100)})</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Rest of the totals card: the 24K rate (with an edit button) and the 22K / 18K rates. Closes the card. */
function goldRateRows(rateSet) {
    const source = rateSet ? ' · ' + escapeHtml(appState.goldRate.src) : '';
    const button = rateSet
        ? '₹' + formatNumber(appState.goldRate.k24) + '/g · Edit'
        : 'Not set · Enter today’s rate';
    const purity = rateSet
        ? [
              `<div class="row small">`,
              `<span class="sub">22K · 18K (by purity)</span>`,
              `<span class="num">₹${formatNumber(goldRate(22))} · ₹${formatNumber(goldRate(18))}`,
              `</span>`,
              `</div>`,
          ].join('')
        : '';
    return [
        `<div class="row small" style="margin-top:8px"><span class="sub">24K rate${source}</span>`,
        `<button class="lnk" data-act="goldRate">${button}</button></div>${purity}</div>`,
    ].join('');
}

/** One holding row: type, weight and purity, purchase details, value and return. */
function goldHoldingRow(goldHolding) {
    return listItem({
        icon: actionChip('gem', '#C2872B'),
        t1:
            escapeHtml(goldHolding.type) +
            ' · ' +
            goldHolding.g +
            ' g · ' +
            goldHolding.karat +
            'K',
        t2:
            'Bought ' +
            dateLabel(goldHolding.date) +
            ' for ' +
            formatMoney(goldHolding.price) +
            (goldHolding.note ? ' · ' + escapeHtml(goldHolding.note) : ''),
        rt: `<span class="num">${formatMoney(goldHolding.val)}</span>`,
        rt2: `<span class="${goldHolding.gain >= 0 ? 'pos' : 'neg'}">${formatPercentSigned(goldHolding.ret)}</span>`,
        act: 'editGold',
        ds: `data-id="${goldHolding.id}"`,
    });
}

/** The "Holdings" heading and list. */
function goldHoldingsList(g) {
    return `<div class="sh">Holdings</div><div class="list">${g.h.map(goldHoldingRow).join('')}</div>`;
}

/** Note on how the estimated value is worked out and why resale is lower. */
function goldValueNote() {
    return noteBox(
        'Estimated value = weight × purity × today’s rate. Actual resale is usually lower: jewellers deduct making charges and 2–10% on buy-back.',
        'scale',
    );
}

/** Body of the Gold screen once there is gold: totals, rates, holdings and a note. */
function goldBody(g, rateSet) {
    // The sections are joined with a newline and a space, exactly as the old single template did.
    return [goldTotalsHead(g), goldRateRows(rateSet), goldHoldingsList(g), goldValueNote()].join(
        '\n ',
    );
}

screens.gold = () => {
    const g = goldSummary();
    if (!g.h.length)
        return {
            title: 'Gold',
            sub: goldSub(),
            right: goldAddButton(),
            body: goldEmptyBody(),
        };
    const rateSet = isDemo() || /^Entered/.test(appState.goldRate.src || '');
    return {
        title: 'Gold',
        sub: goldSub(),
        right: goldAddButton(),
        body: goldBody(g, rateSet),
    };
};

/** Sheet body for the 24K gold rate (demo mode adds a button to simulate an update). */
function goldRateBody() {
    const simulate = isDemo()
        ? '<button class="btn sec" data-act="goldSim">' +
          iconSvg('refresh-cw') +
          ' Simulate a rate update</button>'
        : '';
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">`,
            `<label>`,
            `<span>24K per gram</span>`,
            `<input id="gr" type="number" inputmode="numeric" value="${appState.goldRate.k24}">`,
            `</label>`,
            `</div>`,
            `</div>`,
        ].join(''),
        [
            `<p`,
            ` class="hint">Enter today’s 24K rate from your jeweller or a published rate. 22K and 18K are calculated from purity.</p>`,
            `${simulate}`,
        ].join(''),
    ].join('');
}

actions.goldRate = () =>
    sheet({
        title: 'Gold rate',
        ok: 'Save',
        body: goldRateBody(),
        onOk(sheetBody) {
            const v = +fieldValue(sheetBody, '#gr');
            if (!(v > 1000 && v < 100000))
                return showFormError(
                    sheetBody,
                    'Enter a rate between ₹1,000 and ₹1,00,000 per gram.',
                );
            appState.goldRate = {
                k24: v,
                at: TODAY_KEY,
                src: 'Entered by you on ' + dateLabel(TODAY_KEY),
            };
            saveState();
            rerender();
            toast('Gold rate updated');
        },
    });

actions.goldSim = () => {
    appState.goldRate = {
        k24: Math.round(appState.goldRate.k24 * (1 + (Math.random() - 0.45) * 0.02)),
        at: TODAY_KEY,
        src: 'Simulated update ' + new Date().toTimeString().slice(0, 5),
    };
    saveState();
    closeSheet();
    rerender();
    toast('Gold rate updated (simulated)');
};

/** Sheet body for adding or editing a gold holding. */
function goldFormBody(goldHolding, isNew) {
    const types = GOLD_TYPES.map(
        (t) => `<option ${t == goldHolding.type ? 'selected' : ''}>${t}</option>`,
    ).join('');
    const purity = [24, 22, 18]
        .map((k) =>
            [
                `<option value="${k}" ${k == goldHolding.karat ? 'selected' : ''}>`,
                `${k}K (${((k / 24) * 100).toFixed(1)}%)</option>`,
            ].join(''),
        )
        .join('');
    const remove = isNew
        ? ''
        : `<button class="btn danger" data-act="delGold" data-id="${goldHolding.id}">Delete holding</button>`;
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
        `<label><span>Type</span><select id="gt">${types}</select></label>`,
        `<label><span>Purity</span><select id="gk">${purity}</select></label>`,
        [
            `<label>`,
            `<span>Weight (g)</span>`,
            `<input id="gg" type="number" step="0.01" inputmode="decimal" value="${goldHolding.g}">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>Price paid ₹</span>`,
            `<input id="gp" type="number" inputmode="numeric" value="${goldHolding.price}">`,
            `</label>`,
        ].join(''),
        `<label><span>Bought on</span><input id="gd" type="date" value="${goldHolding.date}" max="${TODAY_KEY}"></label>`,
        `<label><span>Note</span><input id="gn" value="${escapeHtml(goldHolding.note)}" placeholder="Optional"></label>`,
        `</div></div>${remove}`,
    ].join('');
}

function goldForm(x) {
    const isNew = !x;
    x = x || { type: '24K gold', karat: 24, g: '', price: '', date: TODAY_KEY, note: '' };
    sheet({
        title: isNew ? 'Add gold' : 'Edit gold',
        ok: 'Save',
        body: goldFormBody(x, isNew),
        onOk(sheetBody) {
            const g = +fieldValue(sheetBody, '#gg');
            const pr = +fieldValue(sheetBody, '#gp');
            if (!(g > 0)) return showFormError(sheetBody, 'Enter the weight in grams.');
            if (!(pr > 0)) return showFormError(sheetBody, 'Enter the price you paid.');
            const o = {
                type: fieldValue(sheetBody, '#gt'),
                karat: +fieldValue(sheetBody, '#gk'),
                g,
                price: pr,
                date: fieldValue(sheetBody, '#gd') || TODAY_KEY,
                note: fieldValue(sheetBody, '#gn'),
            };
            if (isNew) appState.gold.push({ id: generateId('g'), ...o });
            else Object.assign(findById(appState.gold, x.id), o);
            logAudit(isNew ? 'Added gold' : 'Edited gold', o.type + ' ' + g + 'g');
            saveState();
            rerender();
            toast('Gold holding saved');
        },
    });
}

actions.addGold = () => {
    if (openSheets.length) closeSheet();
    goldForm();
};

actions.editGold = (dataset) => goldForm(findById(appState.gold, dataset.id));

actions.delGold = async (dataset) => {
    if (
        !(await confirmDialog(
            'Delete this holding?',
            'It will be removed from your net worth.',
            'Delete',
            true,
        ))
    )
        return;
    appState.gold = appState.gold.filter((goldHolding) => goldHolding.id != dataset.id);
    saveState();
    closeSheet();
    rerender();
    toast('Holding deleted');
};
