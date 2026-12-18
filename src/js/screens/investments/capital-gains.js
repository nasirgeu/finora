/**
 * Capital gains
 *
 * Realised gains from fund holdings using the tax rules.
 */

/** Every purchase lot of every fund, with its gain if sold today and whether it is long-term (over a year). */
function capgainsLots() {
    const out = [];
    FUND_DEFINITIONS.forEach((f) => {
        const h = fundHoldings(f.id);
        h.lots.forEach((l) => {
            const age = daysBetween(l.date, TODAY_KEY);
            const v = l.units * h.nav;
            out.push({ f: f.name, lt: age > 365, g: v - l.amt });
        });
    });
    return out;
}

/** Two tiles: unrealised long-term and short-term gains. */
function capgainsTiles(lt, st) {
    return [
        [
            `<div class="g2">`,
            `<div class="stat">`,
            `<div class="l">Long-term (held > 1 yr)</div>`,
            `<div class="v pos">${formatMoney(lt)}</div>`,
            `</div>`,
        ].join(''),
        [
            `<div class="stat">`,
            `<div class="l">Short-term</div>`,
            `<div class="v ${st >= 0 ? 'pos' : 'neg'}">`,
            `${formatMoney(st)}`,
            `</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Card with the unrealised gains, the LTCG exemption and the tax if everything were sold. */
function capgainsCard(lt, st, error) {
    return [
        [
            `<div class="card" style="margin-top:12px">`,
            `<div class="row">`,
            `<span>Realised gains this year</span>`,
            `<b>₹0</b>`,
            `</div>`,
        ].join(''),
        `<div class="row"><span>Unrealised LTCG</span><b class="num">${formatMoney(lt)}</b></div>`,
        [
            `<div class="row">`,
            `<span>LTCG exemption available</span>`,
            `<b class="num">${formatMoney(TAX_RULES.ltcgEx)}</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row">`,
            `<span>Tax if all LTCG sold (12.5%)</span>`,
            `<b class="num">${formatMoney(Math.max(0, lt - error) * TAX_RULES.ltcg * 1.04)}</b>`,
            `</div>`,
        ].join(''),
        [
            `<div class="row">`,
            `<span>Tax if all STCG sold (20%)</span>`,
            `<b class="num">${formatMoney(Math.max(0, st) * TAX_RULES.stcg * 1.04)}</b>`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** Tip about harvesting long-term gains, with the tax-rules version and a not-advice disclaimer. */
function capgainsTip() {
    return noteBox(
        'Tip: selling up to ' +
            formatMoney(TAX_RULES.ltcgEx, { show: true }) +
            ' of long-term gains each year and reinvesting (“harvesting”) keeps them tax-free. Rules: ' +
            TAX_RULES.ver +
            '. Verify current rules before acting; this is not tax advice.',
        'receipt-indian-rupee',
    );
}

/** One fund row: its long-term and short-term gains. */
function capgainsFundRow(f, out) {
    const o = out.filter((x) => x.f == f.name);
    const lt = sumBy(
        o.filter((x) => x.lt),
        (x) => x.g,
    );
    const st = sumBy(
        o.filter((x) => !x.lt),
        (x) => x.g,
    );
    return listItem({
        icon: dataChip('chart-line', f.col),
        t1: escapeHtml(f.name),
        t2: 'LT ' + formatMoneyShort(lt) + ' · ST ' + formatMoneyShort(st),
        cls: '',
    });
}

/** The "By fund" heading and list. */
function capgainsByFund(out) {
    return [
        `<div class="sh">By fund</div>`,
        `<div class="list">`,
        FUND_DEFINITIONS.map((f) => capgainsFundRow(f, out)).join(''),
        `</div>`,
    ].join('');
}

screens.capgains = () => {
    const out = capgainsLots();
    const lt = sumBy(
        out.filter((x) => x.lt),
        (x) => x.g,
    );
    const st = sumBy(
        out.filter((x) => !x.lt),
        (x) => x.g,
    );
    const ex = Math.min(TAX_RULES.ltcgEx, Math.max(0, lt));
    return {
        title: 'Capital gains',
        sub: 'Equity mutual funds · if sold today',
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            capgainsTiles(lt, st),
            capgainsCard(lt, st, ex),
            capgainsTip(),
            capgainsByFund(out),
        ].join('\n '),
    };
};
