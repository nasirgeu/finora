/**
 * Stocks and ETFs
 *
 * Holdings with manually entered prices.
 */

/** Says when the prices were last updated, or that they have not been entered yet. */
function stocksPriceStatus() {
    if (isDemo())
        return 'Prices updated ' + escapeHtml(appState.stockAt || '—') + ' · simulated, not live';
    if (appState.stockAt)
        return 'Prices as of ' + escapeHtml(appState.stockAt) + ' · entered by you';
    return 'Prices not updated yet · tap ↻ to enter them';
}

/** Card with the portfolio's market value, gain and the price status line. */
function stocksSummaryCard(val, inv) {
    return [
        `<div class="card"><div class="tiny sub">Market value</div><div class="big num">${formatMoney(val)}</div>`,
        [
            `<div class="small ${val >= inv ? 'pos' : 'neg'}">`,
            `${formatMoneyShort(val - inv, { plus: true })} (${formatPercentSigned(((val - inv) / inv) * 100)}) on ${formatMoneyShort(inv)} invested</div>`,
        ].join(''),
        [
            `<div class="tiny sub" style="margin-top:6px">`,
            `${iconSvg('clock', '')} ${stocksPriceStatus()}`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** One holding row: name and type, quantity and prices, value and gain. */
function stockRow(holding) {
    const growth = holding.date
        ? ' · CAGR ' + formatPercent(cagr(holding.inv, holding.val, holding.date))
        : '';
    return listItem({
        icon: actionChip('trending-up', holding.type === 'ETF' ? '#0FA3B1' : '#3A7BD5'),
        t1: escapeHtml(holding.name) + ' <span class="pill">' + holding.type + '</span>',
        t2:
            holding.qty +
            ' × avg ₹' +
            formatNumber(holding.avg) +
            ' · now ₹' +
            formatNumber(holding.price) +
            growth,
        rt: formatMoney(holding.val),
        rt2: `<span class="${holding.val >= holding.inv ? 'pos' : 'neg'}">${formatMoneyShort(holding.val - holding.inv, { plus: true })}</span>`,
        act: 'editStock',
        ds: `data-id="${holding.id}"`,
    });
}

/** Summary card and the list of holdings, joined with a newline and a space as the old template did. */
function stocksHoldings(H, val, inv) {
    return [
        stocksSummaryCard(val, inv),
        `<div class="list">${H.map(stockRow).join('')}</div>`,
    ].join('\n ');
}

/** Note that prices are typed in by the owner. */
function stocksNote() {
    return noteBox(
        'Brokers don’t offer a free personal API, so Finora never fetches prices. Tap the pencil to enter today’s prices.',
        'info',
    );
}

/** What the screen shows when there are no holdings. */
function stocksEmptyState() {
    return (
        emptyView('trending-up', 'No stocks or ETFs yet', 'Add shares or ETFs you hold.') +
        `<button class="btn" data-act="addStock">${iconSvg('plus')} Add a holding</button>`
    );
}

/** Header buttons: update prices (a refresh in demo mode) and add a holding. */
function stocksHeaderButtons() {
    return [
        [
            `<button class="nbtn" data-act="${isDemo() ? 'stkRefresh' : 'stkUpdate'}" aria-label="Update prices">`,
            iconSvg(isDemo() ? 'refresh-cw' : 'pencil'),
            `</button>`,
        ].join(''),
        [
            `<button class="nbtn" data-act="addStock" aria-label="Add" style="margin-left:6px">${iconSvg('plus')}</button>`,
        ].join(''),
    ].join('');
}

screens.stocks = () => {
    const H = appState.stocks.map((holding) => ({
        ...holding,
        inv: holding.qty * holding.avg,
        val: holding.qty * holding.price,
    }));
    const inv = sumBy(H, (x) => x.inv);
    const val = sumBy(H, (x) => x.val);
    return {
        title: 'Stocks and ETFs',
        sub: 'Prices entered by you',
        right: stocksHeaderButtons(),
        body: H.length ? stocksHoldings(H, val, inv) + stocksNote() : stocksEmptyState(),
    };
};

/** Sheet body for entering prices: one number field per holding. */
function stockPricesBody() {
    const fields = appState.stocks
        .map((holding) =>
            [
                `<label>`,
                `<span>${escapeHtml(holding.name)}</span>`,
                `<input data-sp="${holding.id}" type="number" step="0.01" inputmode="decimal" value="${holding.price}">`,
                `</label>`,
            ].join(''),
        )
        .join('');
    return [
        [
            `<div class="err" style="display:none">`,
            `</div>`,
            `<div class="form">`,
            `<div class="fl">${fields}</div>`,
            `</div>`,
        ].join(''),
        [
            `<p`,
            ` class="hint">Enter each holding’s latest price. Finora uses exactly what you enter and never fetches prices.</p>`,
        ].join(''),
    ].join('');
}

actions.stkUpdate = () => {
    if (!appState.stocks.length) {
        toast('Add a holding first');
        return;
    }
    sheet({
        title: 'Update prices',
        ok: 'Save',
        body: stockPricesBody(),
        onOk(sheetBody) {
            const ins = [...sheetBody.querySelectorAll('[data-sp]')];
            if (ins.some((i) => !(+i.value > 0)))
                return showFormError(sheetBody, 'A price must be a number above 0.');
            ins.forEach((i) => {
                findById(appState.stocks, i.dataset.sp).price = +i.value;
            });
            appState.stockAt = dateLabel(TODAY_KEY);
            logAudit('Updated stock prices', ins.length + ' holdings');
            saveState();
            rerender();
            toast('Prices saved');
        },
    });
};

actions.stkRefresh = () => {
    const R = Math.random;
    appState.stocks.forEach(
        (holding) =>
            (holding.price =
                Math.round(holding.price * (1 + (R() + R() + R() - 1.5) * 0.02) * 10) / 10),
    );
    const d = new Date();
    appState.stockAt =
        relativeDayLabel(TODAY_KEY) + ', ' + d.getHours() + ':' + padTwoDigits(d.getMinutes());
    saveState();
    rerender();
    toast('Prices refreshed (simulated)', null, 'refresh-cw');
};

/** Sheet body for adding or editing a stock or ETF holding. */
function stockFormBody(holding, isNew) {
    const types = ['Stock', 'ETF']
        .map((t) => `<option ${t == holding.type ? 'selected' : ''}>${t}</option>`)
        .join('');
    const remove = isNew
        ? ''
        : `<button class="btn danger" data-act="delStock" data-id="${holding.id}">Delete</button>`;
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
        `<label><span>Type</span><select id="st">${types}</select></label>`,
        `<label><span>Name</span><input id="sn" value="${escapeHtml(holding.name)}" placeholder="Nifty BeES"></label>`,
        `<label><span>Quantity</span><input id="sq2" type="number" value="${holding.qty}"></label>`,
        `<label><span>Avg price ₹</span><input id="sav" type="number" value="${holding.avg}"></label>`,
        `<label><span>Current price ₹</span><input id="spr" type="number" value="${holding.price}"></label>`,
        [
            `<label>`,
            `<span>Bought on</span>`,
            `<input id="sdt" type="date" value="${holding.date || TODAY_KEY}" max="${TODAY_KEY}">`,
            `</label>`,
        ].join(''),
        `</div></div>${remove}`,
    ].join('');
}

function stockForm(x) {
    const isNew = !x;
    x = x || { name: '', qty: '', avg: '', price: '', type: 'Stock' };
    sheet({
        title: isNew ? 'Add holding' : 'Edit holding',
        ok: 'Save',
        body: stockFormBody(x, isNew),
        onOk(sheetBody) {
            const holding = {
                type: fieldValue(sheetBody, '#st'),
                name: fieldValue(sheetBody, '#sn'),
                qty: +fieldValue(sheetBody, '#sq2'),
                avg: +fieldValue(sheetBody, '#sav'),
                price: +fieldValue(sheetBody, '#spr'),
                date: fieldValue(sheetBody, '#sdt') || TODAY_KEY,
            };
            if (!holding.name || !(holding.qty > 0) || !(holding.avg > 0) || !(holding.price > 0))
                return showFormError(sheetBody, 'Fill in name, quantity and both prices.');
            if (isNew) appState.stocks.push({ id: generateId('k'), ...holding });
            else Object.assign(findById(appState.stocks, x.id), holding);
            saveState();
            rerender();
            toast('Holding saved');
        },
    });
}

actions.addStock = () => {
    if (openSheets.length) closeSheet();
    stockForm();
};

actions.editStock = (dataset) => stockForm(findById(appState.stocks, dataset.id));

actions.delStock = (dataset) => {
    appState.stocks = appState.stocks.filter((holding) => holding.id != dataset.id);
    saveState();
    closeSheet();
    rerender();
    toast('Deleted');
};
