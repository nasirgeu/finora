/**
 * CSV statement parser
 *
 * Parses CSV, guesses column mapping, dates and amounts.
 */

function parseCSV(txt) {
  const rows = [];
  let r = [];
  let c = '';
  let q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) {
      if (ch == '"') {
        if (txt[i + 1] == '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += ch;
    } else if (ch == '"') q = true;
    else if (ch == ',') {
      r.push(c);
      c = '';
    } else if (ch == '\n' || ch == '\r') {
      if (ch == '\r' && txt[i + 1] == '\n') i++;
      r.push(c);
      c = '';
      if (r.some(x => x.trim())) rows.push(r.map(x => x.trim()));
      r = [];
    } else c += ch;
  }
  if (c || r.length) {
    r.push(c);
    if (r.some(x => x.trim())) rows.push(r.map(x => x.trim()));
  }
  return rows;
}

function guessMap(h) {
  const f = re => h.findIndex(x => re.test(x));
  return {
    date: f(/date/i),
    desc: f(/narration|detail|description|particular|remark/i),
    amt: f(/^amount|amount$|amount \(/i),
    wd: f(/withdraw|debit/i),
    dep: f(/deposit|credit/i),
    ref: f(/ref/i),
    dc: f(/^type$|dr\/cr|cr\/dr/i),
  };
}

function pDate(s) {
  s = String(s).trim();
  let m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m) return (m[3].length == 2 ? '20' + m[3] : m[3]) + '-' + pad(m[2]) + '-' + pad(m[1]);
  m = s.match(/^(\d{1,2})[ \-]([A-Za-z]{3})[a-z]*[ \-,]*(\d{2,4})$/);
  if (m) {
    const mi = MN.findIndex(x => x.toLowerCase() == m[2].toLowerCase());
    if (mi >= 0)
      return (m[3].length == 2 ? '20' + m[3] : m[3]) + '-' + pad(mi + 1) + '-' + pad(m[1]);
  }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  return '';
}

function pAmt(s) {
  const n = parseFloat(String(s).replace(/[^0-9.\-]/g, ''));
  return isFinite(n) ? n : NaN;
}

function impParse() {
  const h = IMP.rows[0];
  const mp = IMP.map;
  const acct = IMP.acct;
  const seen = {};
  return IMP.rows.slice(1).map((r, i) => {
    let type = 'expense';
    let amt = NaN;
    if (mp.amt >= 0) {
      const raw = r[mp.amt] || '';
      amt = pAmt(raw);
      if (/^\s*\+|cr\b/i.test(raw) || (mp.dc >= 0 && /^cr/i.test(r[mp.dc] || ''))) type = 'income';
      else if (amt < 0 || /^\s*-/.test(raw)) type = 'expense';
      amt = Math.abs(amt);
    } else {
      const w = pAmt(r[mp.wd]);
      const dp = pAmt(r[mp.dep]);
      if (w > 0) {
        amt = w;
      } else if (dp > 0) {
        amt = dp;
        type = 'income';
      }
    }
    const date = pDate(r[mp.date] || '');
    let mer = (r[mp.desc] || '').replace(/^(Paid to|Received from|UPI[-\/])\s*/i, '').trim();
    const ref = mp.ref >= 0 ? (String(r[mp.ref] || '').match(/\d{9,}/) || [''])[0] : '';
    const st = r.join(' ');
    const fail = /failed/i.test(st);
    const ok = validDate(date) && Math.round(amt) >= 1 && amt <= MAXAMT && mer && !fail;
    const sg = suggestCat(mer, type);
    const isCard = S.cards.some(c => c.id == acct);
    const row = {
      i,
      date,
      cap: String(r[mp.desc] || '').trim(),
      amt: Math.round(amt),
      type,
      mer,
      ref,
      acct,
      method: isCard
        ? 'Credit card'
        : IMP.file.kind == 'pdf'
          ? 'Paytm'
          : ref
            ? 'UPI'
            : 'Bank transfer',
      cat: sg.cat,
      by: sg.by,
      review: !!sg.review,
      ok,
      err: !validDate(date)
        ? 'Unreadable date'
        : !(Math.round(amt) >= 1 && amt <= MAXAMT)
          ? 'Unreadable amount'
          : fail
            ? 'Failed payment'
            : '',
    };
    if (ok) {
      const ex = S.txns.find(
        t =>
          (t.acct == acct || t.to == acct) &&
          normMer(t.mer) == normMer(mer) &&
          t.amt == row.amt &&
          t.date == date
      );
      if (type == 'income' && ex) row.type = ex.type;
      let fp = ref
        ? 'ref:' + ref
        : 'fp:' + hash([acct, date, row.amt, type, normMer(mer)].join('|'));
      seen[fp] = (seen[fp] || 0) + 1;
      if (seen[fp] > 1) fp += '#' + seen[fp];
      row.fp = fp;
      const exact =
        S.txns.find(t => t.fp == fp) ||
        (!ref &&
          S.txns.find(
            t =>
              (t.acct == acct || t.to == acct) &&
              t.amt == row.amt &&
              t.date == date &&
              normMer(t.mer) == normMer(mer)
          ));
      const fd = !exact && findDup({ type, amt: row.amt, date, acct, to: '', mer, ref });
      const fuzzy = fd && fd.tx;
      row.st = exact ? 'dup' : fuzzy ? 'maybe' : 'new';
      row.match = exact || fuzzy;
      row.inc = row.st == 'new';
    } else row.st = 'fail';
    return row;
  });
}
