/**
 * PPF and EPF
 *
 * Balances, deposits and manual balance override.
 */

/** Start of the PPF balance card: balance (calculated or entered) and interest accrued so far. The card stays open. */
function ppfBalanceHead(c, bal) {
    const label = appState.ppf.manual
        ? 'Balance (entered ' + dateLabel(appState.ppf.manual.d) + ')'
        : 'Calculated balance';
    return [
        `<div class="card"><div class="tiny sub">${label}</div><div class="big num">${formatMoney(bal)}</div>`,
        `<div class="small sub">+ ${formatMoney(c.accr)} interest accrued this year, credited on 31 March</div>`,
    ].join('');
}

/** Rest of the PPF card: this year's contribution against the 1.5 lakh limit. Closes the card. */
function ppfContributionLimit(c, fy) {
    const left =
        c.fyc >= 150000
            ? 'Yearly limit reached'
            : formatMoney(150000 - c.fyc) +
              ' more allowed this year · deposit by the 5th to earn that month’s interest';
    return [
        [
            `<div style="margin:12px 0 4px" class="flex small">`,
            `<span class="grow">`,
            `${financialYearLabel(fy)} contribution</span>`,
            `<b class="num">`,
            `${formatMoney(c.fyc)} / ₹1,50,000</b>`,
            `</div>`,
        ].join(''),
        `${progressBar(c.fyc / 1500)}<div class="tiny sub" style="margin-top:4px">${left}</div></div>`,
    ].join('');
}

/** Two tiles: when the PPF was opened and when it matures. */
function ppfDateTiles(yrsLeft) {
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Opened</div>`,
            `<div class="v">${dateLabel(appState.ppf.opened)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Matures</div>`,
            `<div class="v">${dateLabel(appState.ppf.maturity)}</div>`,
            `<div class="tiny sub">`,
            `${yrsLeft.toFixed(1)} years left</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** One financial-year row of the PPF history; accrued interest is starred. */
function ppfHistoryRow(h) {
    return [
        `<tr>`,
        `<td>${financialYearLabel(h.fy).replace('FY ', '')}</td>`,
        `<td>${formatMoneyShort(h.open)}</td>`,
        `<td>${formatMoneyShort(h.contrib)}</td>`,
        `<td>`,
        `${formatMoneyShort(h.int)}${h.accr ? '*' : ''}`,
        `</td>`,
        `<td>${formatMoneyShort(h.close)}</td>`,
        `</tr>`,
    ].join('');
}

/** The "Contribution history" heading and table, latest year first. */
function ppfHistoryTable(c) {
    const rows = c.hist.slice().reverse().map(ppfHistoryRow).join('');
    return [
        [
            `<div class="sh">Contribution history</div>`,
            `<div class="card" style="padding:8px 12px">`,
            `<table class="tb">`,
            `<thead>`,
            `<tr>`,
            `<th>Year</th>`,
            `<th>Opening</th>`,
            `<th>Deposit</th>`,
            `<th>Interest</th>`,
            `<th>Closing</th>`,
            `</tr>`,
            `</thead>`,
        ].join(''),
        [
            `<tbody>${rows}</tbody>`,
            `</table>`,
            `<div class="tiny sub" style="padding:6px 0">* accrued, not yet credited</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Add-deposit and update-balance buttons, with a note on where PPF balances come from. */
function ppfActions() {
    return [
        [
            `<div class="g2">`,
            `<button class="btn sec" data-act="ppfAdd">`,
            `${iconSvg('plus')}Add deposit</button>`,
            `<button class="btn sec" data-act="ppfBal">`,
            `${iconSvg('pencil')}Update balance</button>`,
            `</div>`,
        ].join(''),
        [
            `<p class="hint"`,
            ` style="margin-top:12px">There is no official API for PPF balances. Update from your bank or post office passbook; Finora adds deposits recorded after that date.</p>`,
        ].join(''),
    ].join('');
}

screens.ppf = () => {
    const c = calculatePpf();
    const bal = ppfBalance();
    const fy = financialYearOf(CURRENT_MONTH_KEY);
    const yrsLeft = daysBetween(TODAY_KEY, appState.ppf.maturity) / 365;
    return {
        title: 'PPF',
        sub:
            'Public Provident Fund · ' +
            appState.ppf.rate +
            '% (rate set quarterly by the government)',
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            ppfBalanceHead(c, bal),
            ppfContributionLimit(c, fy),
            ppfDateTiles(yrsLeft),
            ppfHistoryTable(c),
            ppfActions(),
        ].join('\n '),
    };
};

actions.ppfAdd = () =>
    txForm(
        {
            type: 'transfer',
            amt: '',
            mer: 'PPF deposit',
            cat: 'Investment',
            acct: appState.ppf.acct,
            to: 'ppf',
            method: 'Bank transfer',
            date: TODAY_KEY,
            time: '10:00',
            tags: [],
            note: '',
        },
        'PPF deposit',
    );

actions.ppfBal = () => manualBal('PPF', appState.ppf);

actions.epfBal = () => manualBal('EPF', appState.epf);

/** Sheet body for entering a PPF / EPF balance; offers a way back to the calculated balance. */
function manualBalBody(n, obj) {
    const clear = obj.manual
        ? `<button class="btn plain" data-act="clrMan" data-n="${n}">Use calculated balance instead</button>`
        : '';
    return [
        `<div class="err" style="display:none"></div><div class="form"><div class="fl">`,
        [
            `<label>`,
            `<span>Balance ₹</span>`,
            `<input id="mb" type="number" value="${Math.round(n === 'PPF' ? ppfBalance() : epfBalance())}">`,
            `</label>`,
        ].join(''),
        [
            `<label>`,
            `<span>As of</span>`,
            `<input id="md" type="date" value="${TODAY_KEY}" max="${TODAY_KEY}">`,
            `</label>`,
            `</div>`,
            `</div>`,
            `${clear}`,
        ].join(''),
    ].join('');
}

function manualBal(n, obj) {
    sheet({
        title: 'Update ' + n + ' balance',
        ok: 'Save',
        body: manualBalBody(n, obj),
        onOk(sheetBody) {
            const b = +fieldValue(sheetBody, '#mb');
            if (!(b >= 0)) return showFormError(sheetBody, 'Enter a balance.');
            obj.manual = { bal: b, d: fieldValue(sheetBody, '#md') || TODAY_KEY };
            logAudit('Updated ' + n + ' balance', String(b));
            saveState();
            rerender();
            toast(n + ' balance updated');
        },
    });
}

actions.clrMan = (dataset) => {
    (dataset.n === 'PPF' ? appState.ppf : appState.epf).manual = null;
    saveState();
    closeSheet();
    rerender();
    toast('Using calculated balance');
};

/** The EPF balance card: balance (calculated or entered) and the employer. */
function epfBalanceCard(bal) {
    const label = appState.epf.manual
        ? 'Balance (entered ' + dateLabel(appState.epf.manual.d) + ')'
        : 'Calculated from your payslips';
    return [
        `<div class="card"><div class="tiny sub">${label}</div><div class="big num">${formatMoney(bal)}</div>`,
        `<div class="small sub">${escapeHtml(appState.epf.employer)}</div></div>`,
    ].join('');
}

/** Three tiles with this month's EPF contributions, and how the employer's 12% splits. */
function epfMonthlyContribution(c) {
    return [
        `<div class="sh">Monthly contribution</div><div class="g3">`,
        `<div class="stat"><div class="l">You (12%)</div><div class="v">${formatMoney(c.monthly.emp)}</div></div>`,
        [
            `<div class="stat">`,
            `<div class="l">Employer to EPF</div>`,
            `<div class="v">${formatMoney(c.monthly.er)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Employer to EPS</div>`,
            `<div class="v">${formatMoney(c.monthly.eps)}</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
        [
            `<p class="hint"`,
            ` style="margin-top:8px">Your employer’s 12% splits into 3.67% to EPF and 8.33% to the pension scheme (EPS, capped). Only EPF counts in this balance.</p>`,
        ].join(''),
    ].join('');
}

/** One financial-year row of the EPF history; interest not yet credited shows a dash. */
function epfHistoryRow(h) {
    return [
        `<tr>`,
        `<td>${financialYearLabel(h.fy).replace('FY ', '')}</td>`,
        `<td>${formatMoneyShort(h.emp)}</td>`,
        `<td>${formatMoneyShort(h.er)}</td>`,
        `<td>${h.accr ? '—' : formatMoneyShort(h.int)}</td>`,
        `<td>${formatMoneyShort(h.close)}</td>`,
        `</tr>`,
    ].join('');
}

/** The "Yearly history" heading and table, latest year first. */
function epfHistoryTable(c) {
    const rows = c.hist.slice().reverse().map(epfHistoryRow).join('');
    return [
        [
            `<div class="sh">Yearly history</div>`,
            `<div class="card" style="padding:8px 12px">`,
            `<table class="tb">`,
            `<thead>`,
            `<tr>`,
            `<th>Year</th>`,
            `<th>You</th>`,
            `<th>Employer</th>`,
            `<th>Interest</th>`,
            `<th>Closing</th>`,
            `</tr>`,
            `</thead>`,
        ].join(''),
        `<tbody>${rows}</tbody></table></div>`,
    ].join('');
}

/** Line chart of the EPF balance at the end of each financial year. */
function epfBalanceChart(c) {
    const chart = lineChart({
        labels: c.hist.map((h) => financialYearLabel(h.fy).replace('FY ', '')),
        series: [
            { name: 'EPF balance', col: '#D14D86', vals: c.hist.map((h) => h.close), area: true },
        ],
        h: 120,
    });
    return `<div class="card">${chart}</div>`;
}

/** Update-balance button, with a note that Finora has no EPFO connection. */
function epfActions() {
    return [
        `<button class="btn sec" data-act="epfBal">${iconSvg('pencil')}Update balance from passbook</button>`,
        [
            `<p class="hint"`,
            ` style="margin-top:12px">Finora has no EPFO connection. Download your passbook from the EPFO member portal and enter the balance here.</p>`,
        ].join(''),
    ].join('');
}

screens.epf = () => {
    const c = calculateEpf();
    const bal = epfBalance();
    return {
        title: 'EPF',
        sub:
            'Employees’ Provident Fund · ' +
            appState.epf.rate +
            '% · UAN ' +
            escapeHtml(appState.epf.uan),
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            epfBalanceCard(bal),
            epfMonthlyContribution(c),
            epfHistoryTable(c),
            epfBalanceChart(c),
            epfActions(),
        ].join('\n '),
    };
};
