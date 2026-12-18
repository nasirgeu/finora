/**
 * Credit cards
 *
 * Cards with dues, statements and card payment.
 */

screens.cards = () => ({
    title: 'Credit cards',
    sub: 'No credit score or bureau data is accessed.',
    right: `<button class="nbtn" data-act="addCard" aria-label="Add card">${iconSvg('plus')}</button>`,
    body: cardsEmptyState() + appState.cards.map(cardPanel).join('') + cardsSpendingChart(),
});

function cardsEmptyState() {
    if (appState.cards.length) return '';
    return emptyView('credit-card', 'No cards yet', 'Add a credit card to track dues and rewards.');
}

/** One card: the coloured card face, then a panel with limit use, statement details and payments. */
function cardPanel(c) {
    const ci = cardInfo(c);
    const pays = appState.txns.filter((transaction) => transaction.to == c.id).slice(0, 6);
    // The parts are joined with a newline and a space, exactly as the old single template did.
    return (
        [
            cardFace(c, ci),
            cardUsageHead(c, ci),
            cardStatementRows(c, ci),
            `<div class="tiny sub" style="margin-top:6px">${escapeHtml(c.benefits)}</div>`,
            cardSpentThisMonth(c),
            cardPaymentHistory(pays),
            cardButtons(c, ci),
        ].join('\n ') + '</div>'
    );
}

/** The coloured card graphic with the bank, outstanding amount, name and last four digits. */
function cardFace(c, ci) {
    return [
        [
            `<div style="border-radius:18px;padding:16px;color:#fff;background:linear-gradient(135deg,${c.color},#0a0f1a);margin-bottom:12px;aspect-ratio:1.7;display:flex;flex-direction:column;justify-content:space-between">`,
        ].join(''),
        `<div class="flex" style="justify-content:space-between"><b>${escapeHtml(c.bank)}</b>${iconSvg('nfc')}</div>`,
        [
            `<div>`,
            `<div style="font-size:12px;opacity:.7">Outstanding</div>`,
            `<div class="big num" style="color:#fff">${formatMoney(ci.out)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="flex" style="justify-content:space-between;font-size:13px">`,
            `<span>${escapeHtml(c.name)}</span>`,
            `<span>•••• ${c.last}`,
            `</span>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Opens the card's panel: how much of the limit is used, with a bar and a healthy-use hint. */
function cardUsageHead(c, ci) {
    return [
        [
            `<div class="card">`,
            `<div class="flex small" style="justify-content:space-between;margin-bottom:5px">`,
            `<span>Credit used ${formatPercent(ci.util, 0)}`,
            `</span>`,
            `<span class="sub">Limit ${formatMoneyShort(c.limit)}`,
            `</span>`,
            `</div>`,
        ].join(''),
        `${progressBar(ci.util, ci.util > 30 ? 'var(--warn)' : 'var(--acc)')}`,
        [
            `<div class="tiny sub"`,
            ` style="margin-top:4px">Keeping use under 30% of the limit is generally considered healthy.</div>`,
        ].join(''),
    ].join('');
}

/** Label/value rows: available limit, billing and due dates, statement, unbilled, rewards and fee. */
function cardStatementRows(c, ci) {
    const billing =
        c.bill == 1
            ? '1st (statement closes month-end)'
            : c.bill + ordinalSuffix(c.bill) + ' of each month';
    const due = ci.stm
        ? dateLabel(ci.due) + ' · ' + daysBetween(TODAY_KEY, ci.due) + ' days'
        : 'Paid';
    return [
        [
            `<div class="row" style="margin-top:6px">`,
            `<span>Available limit</span>`,
            `<b class="num pos">${formatMoney(ci.avail)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><span>Billing date</span><b>${billing}</b></div>`,
        `<div class="row"><span>Statement balance</span><b class="num">${formatMoney(ci.stm)}</b></div>`,
        [
            `<div class="row">`,
            `<span>Minimum due (estimate: 5%, min ₹200)</span>`,
            `<b class="num">${formatMoney(ci.min)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><span>Due date</span><b>${due}</b></div>`,
        `<div class="row"><span>Unbilled (next statement)</span><b class="num">${formatMoney(ci.unb)}</b></div>`,
        [
            `<div class="row">`,
            `<span>Rewards earned, last 12 months</span>`,
            `<b class="num pos">${formatMoney(ci.rewards)}</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><span>Annual fee</span><b>${cardAnnualFee(c, ci)}</b></div>`,
    ].join('');
}

function cardAnnualFee(c, ci) {
    if (!c.fee) return 'Free';
    const waiver = c.waive
        ? ` · waived at ${formatMoneyShort(c.waive)} spend (${Math.round((ci.yr / c.waive) * 100)}% there)`
        : '';
    return formatMoney(c.fee) + waiver;
}

/** Bars of this month's spending on the card by category, or nothing when there is none. */
function cardSpentThisMonth(c) {
    const byc = {};
    appState.txns
        .filter(
            (transaction) =>
                transaction.acct == c.id &&
                transaction.type === 'expense' &&
                monthKeyOf(transaction.date) == CURRENT_MONTH_KEY,
        )
        .forEach((t) => (byc[t.cat] = (byc[t.cat] || 0) + t.amt));
    if (!Object.keys(byc).length) return '';
    const bars = horizontalBars(
        Object.entries(byc)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => ({ label: k, val: v, col: categoryIcon(k)[1], dot: 1 })),
    );
    return `<div class="sh" style="margin-left:0">Spent this month</div>${bars}`;
}

function cardPaymentHistory(pays) {
    const rows = pays.length
        ? pays
              .map((t) =>
                  [
                      `<div class="row small">`,
                      `<span>`,
                      `${dateLabel(t.date)} · from ${escapeHtml(accountName(t.acct))}`,
                      `</span>`,
                      `<b class="num">${formatMoney(t.amt)}</b>`,
                      `</div>`,
                  ].join(''),
              )
              .join('')
        : '<div class="small sub">No payments yet</div>';
    return `<div class="sh" style="margin-left:0">Payment history</div>${rows}`;
}

/** Pay (only when a statement is due) and Edit buttons; the trailing div closes the panel's own card. */
function cardButtons(c, ci) {
    const pay =
        ci.stm > 0
            ? [
                  `<button class="btn" data-act="payCard" data-id="${c.id}">Pay ${formatMoneyShort(ci.stm, { show: true })}`,
                  `</button>`,
              ].join('')
            : '<span></span>';
    return [
        `<div class="g2" style="margin-top:10px">`,
        `${pay}`,
        `<button class="btn sec" data-act="editCard" data-id="${c.id}">Edit card</button>`,
        `</div>`,
    ].join('');
}

/** Bar chart of each card's spending over the last six months. */
function cardsSpendingChart() {
    const ks = monthlyAggregates().keys.slice(-6);
    const chart = barChart({
        labels: ks.map((k) => MONTH_SHORT_NAMES[+k.slice(5) - 1]),
        series: appState.cards.map((card, i) => ({
            name: card.name,
            col: i ? '#E0673A' : '#1b3a6b',
            vals: ks.map((k) =>
                sumBy(
                    appState.txns.filter(
                        (transaction) =>
                            transaction.acct == card.id &&
                            transaction.type === 'expense' &&
                            monthKeyOf(transaction.date) == k,
                    ),
                    (t) => t.amt,
                ),
            ),
        })),
        h: 130,
    });
    return `<div class="sh">Spending by card · last 6 months</div><div class="card">${chart}</div>`;
}

actions.payCard = async (dataset) => {
    const card = findById(appState.cards, dataset.id);
    const ci = cardInfo(card);
    if (!ci.stm) {
        toast('Nothing due on this card');
        return;
    }
    if (
        !(await confirmDialog(
            'Pay card bill?',
            `${formatMoney(ci.stm, { show: true })} from ${escapeHtml(accountName(appState.accounts.find((account) => account.kind === 'Bank')?.id || ''))} to ${escapeHtml(card.name)}. This records a transfer; it does not move real money.`,
            'Record payment',
        ))
    )
        return;
    const t = {
        id: generateId('t'),
        type: 'transfer',
        amt: ci.stm,
        mer: card.name + ' bill payment',
        cat: 'Card payment',
        acct: (appState.accounts.find((account) => account.kind === 'Bank') || appState.accounts[0])
            .id,
        to: card.id,
        method: 'Bank transfer',
        date: TODAY_KEY,
        time: new Date().toTimeString().slice(0, 5),
        tags: [],
        note: '',
        ref: '',
        src: 'manual',
    };
    t.fp = fingerprintOf(t);
    appState.txns.unshift(t);
    logAudit('Paid card bill', card.name + ' ' + ci.stm);
    saveState();
    if (openSheets.length) closeSheet();
    rerender();
    toast('Card payment recorded');
};
