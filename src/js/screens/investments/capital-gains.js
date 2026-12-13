/**
 * Capital gains
 *
 * Realised gains from fund holdings using the tax rules.
 */

/** Every purchase lot of every fund, with its gain if sold today and whether it is long-term (over a year). */
function capgainsLots() {
  const out = [];
  FUNDDEF.forEach(f => {
    const h = fundHold(f.id);
    h.lots.forEach(l => {
      const age = ddiff(l.date, TD);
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
      `<div class="v pos">${M(lt)}</div>`,
      `</div>`,
    ].join(''),
    [
      `<div class="stat">`,
      `<div class="l">Short-term</div>`,
      `<div class="v ${st >= 0 ? 'pos' : 'neg'}">`,
      `${M(st)}`,
      `</div>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Card with the unrealised gains, the LTCG exemption and the tax if everything were sold. */
function capgainsCard(lt, st, ex) {
  return [
    [
      `<div class="card" style="margin-top:12px">`,
      `<div class="row">`,
      `<span>Realised gains this year</span>`,
      `<b>₹0</b>`,
      `</div>`,
    ].join(''),
    `<div class="row"><span>Unrealised LTCG</span><b class="num">${M(lt)}</b></div>`,
    [
      `<div class="row">`,
      `<span>LTCG exemption available</span>`,
      `<b class="num">${M(TAXRULES.ltcgEx)}</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row">`,
      `<span>Tax if all LTCG sold (12.5%)</span>`,
      `<b class="num">${M(Math.max(0, lt - ex) * TAXRULES.ltcg * 1.04)}</b>`,
      `</div>`,
    ].join(''),
    [
      `<div class="row">`,
      `<span>Tax if all STCG sold (20%)</span>`,
      `<b class="num">${M(Math.max(0, st) * TAXRULES.stcg * 1.04)}</b>`,
      `</div>`,
      `</div>`,
    ].join(''),
  ].join('');
}

/** Tip about harvesting long-term gains, with the tax-rules version and a not-advice disclaimer. */
function capgainsTip() {
  return note(
    'Tip: selling up to ' +
      M(TAXRULES.ltcgEx, { show: true }) +
      ' of long-term gains each year and reinvesting (“harvesting”) keeps them tax-free. Rules: ' +
      TAXRULES.ver +
      '. Verify current rules before acting; this is not tax advice.',
    'receipt-indian-rupee'
  );
}

/** One fund row: its long-term and short-term gains. */
function capgainsFundRow(f, out) {
  const o = out.filter(x => x.f == f.name);
  const lt = sum(
    o.filter(x => x.lt),
    x => x.g
  );
  const st = sum(
    o.filter(x => !x.lt),
    x => x.g
  );
  return li({
    icon: ibd('chart-line', f.col),
    t1: esc(f.name),
    t2: 'LT ' + MS(lt) + ' · ST ' + MS(st),
    cls: '',
  });
}

/** The "By fund" heading and list. */
function capgainsByFund(out) {
  return [
    `<div class="sh">By fund</div>`,
    `<div class="list">`,
    FUNDDEF.map(f => capgainsFundRow(f, out)).join(''),
    `</div>`,
  ].join('');
}

SC.capgains = () => {
  const out = capgainsLots();
  const lt = sum(
    out.filter(x => x.lt),
    x => x.g
  );
  const st = sum(
    out.filter(x => !x.lt),
    x => x.g
  );
  const ex = Math.min(TAXRULES.ltcgEx, Math.max(0, lt));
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
