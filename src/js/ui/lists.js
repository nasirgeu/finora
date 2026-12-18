/**
 * List rows
 *
 * Generic list row and the transaction row.
 */

/** A list row: icon, title and subtitle, a right-hand value and a chevron; it is tappable with `go` or `act`. */
function listItem(o) {
    const attrs = o.go ? navAttrs(o.go, o.p) : o.act ? `data-act="${o.act}" ${o.ds || ''}` : '';
    const sub = o.t2 ? `<div class="t2">${o.t2}</div>` : '';
    const right =
        o.rt !== undefined
            ? `<div class="rt">${o.rt}${o.rt2 ? `<div class="t2">${o.rt2}</div>` : ''}</div>`
            : '';
    const chevron = o.go || o.chev ? iconSvg('chevron-right', 'chev') : '';
    return [
        `<div class="li ${o.act || o.go ? 'tap' : ''} ${o.cls || ''}" ${attrs}>${o.icon || ''}`,
        `<div class="mid"><div class="t1">${o.t1}</div>${sub}</div>${right}${chevron}</div>`,
    ].join('');
}

function accountName(id) {
    if (!id) return '';
    if (id.startsWith('mf:')) return findById(FUND_DEFINITIONS, id.slice(3))?.name || 'Mutual fund';
    if (id == 'ppf') return 'PPF';
    if (id.startsWith('fd:')) return 'Fixed deposit';
    if (id.startsWith('gold:')) return 'Gold';
    if (id.startsWith('loan:')) return 'Loan';
    if (id.startsWith('asset:')) return 'Vehicle';
    return (findById(appState.accounts, id) || findById(appState.cards, id) || { name: id }).name;
}

let selectMode = false;

const selectedIds = new Set();

function transactionRow(t, o = {}) {
    if (selectMode && !o.nosel) {
        const on = selectedIds.has(t.id);
        return listItem({
            icon: `<span class="sel ${on ? 'on' : ''}">${on ? iconSvg('check') : ''}</span>`,
            t1: escapeHtml(t.mer),
            t2: dateLabelShort(t.date) + ' · ' + escapeHtml(mainCategoryOfTx(t)),
            rt: `<span class="num">${t.type == 'income' ? '+' : t.type == 'expense' ? '−' : ''}${formatMoney(t.amt)}</span>`,
            act: 'txSel',
            ds: `data-id="${t.id}"`,
        });
    }
    const sign = t.type == 'income' ? '+' : t.type == 'expense' ? '−' : '';
    const cls = t.type == 'income' ? 'pos' : '';
    return listItem({
        icon: categoryChip(t.cat),
        t1: escapeHtml(t.mer),
        t2:
            (o.date !== false ? relativeDayLabel(t.date) + ' · ' : '') +
            escapeHtml(t.type == 'transfer' ? '→ ' + accountName(t.to) : mainCategoryOfTx(t)) +
            ' · ' +
            escapeHtml(t.method),
        rt: `<span class="num ${cls}">${appState.set.hide ? '₹ ••••' : sign + '₹' + formatNumber(t.amt)}</span>`,
        rt2:
            t.src == 'sms' || t.src == 'voice' || t.src == 'receipt'
                ? `<span class="pill a">${t.src == 'sms' ? 'SMS' : t.src == 'voice' ? 'Voice' : 'Receipt'}</span>`
                : '',
        go: 'txn',
        p: { id: t.id },
    });
}
