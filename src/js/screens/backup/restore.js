/**
 * Restore and merge
 *
 * Replace (with undo) or merge a backup; corrupt files are rejected untouched.
 */

async function restore(o) {
  const st = o && o.finora == 'backup' ? o.state : null;
  const ok =
    st &&
    st.v == 1 &&
    Array.isArray(st.txns) &&
    Array.isArray(st.accounts) &&
    st.set &&
    st.txns.every(t => t && t.id && t.date && isFinite(t.amt));
  const bad = ok ? st.txns.filter(t => txErr(t)).length : 0;
  if (ok && bad) {
    ask(
      'Can’t restore',
      'This backup has ' +
        bad +
        ' invalid transaction' +
        (bad > 1 ? 's' : '') +
        ' (zero, negative or oversized amounts, or bad dates). Nothing was changed.',
      'OK',
      false,
      ''
    );
    return;
  }
  if (!ok) {
    ask(
      'Can’t restore',
      'This file is missing required data or is from an incompatible version. Nothing was changed.',
      'OK',
      false,
      ''
    );
    return;
  }
  const mode = await new Promise(res => {
    let done = false;
    const fin = v => {
      if (!done) {
        done = true;
        res(v);
      }
    };
    const ov = sheet({
      title: 'Restore backup',
      ok: 'Continue',
      body: [
        `<div class="err" style="display:none">`,
        `</div>`,
        `<p class="hint" style="margin:0 0 10px">Backup from ${esc(o.at)} · ${st.txns.length.toLocaleString('en-IN')} transactions.</p>`,
        `<div class="list">`,
        `<label class="li">`,
        `<div class="mid">`,
        `<div class="t1">Merge (recommended)</div>`,
        `<div class="t2">Keeps what you have and adds only what is missing. Duplicates are skipped.</div>`,
        `</div>`,
        `<input type="radio" name="rmode" value="merge" checked>`,
        `</label>`,
        `<label class="li">`,
        `<div class="mid">`,
        `<div class="t1">Replace everything</div>`,
        `<div`,
        ` class="t2">Your current data is swapped for the backup. A copy of it is kept so you can undo.</div>`,
        `</div>`,
        `<input type="radio" name="rmode" value="replace">`,
        `</label>`,
        `</div>`,
      ].join(''),
      onOk(sb) {
        fin(sb.querySelector('input[name=rmode]:checked').value);
      },
    });
    const mo = new MutationObserver(() => {
      if (!document.body.contains(ov)) {
        mo.disconnect();
        fin(null);
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  });
  if (!mode) return;
  let next;
  let msg;
  if (mode == 'replace') {
    next = keepSec(migrate(JSON.parse(JSON.stringify(st))));
    msg = `Your current data (${S.txns.length.toLocaleString('en-IN')} transactions) will be replaced by the backup (${st.txns.length.toLocaleString('en-IN')}). A copy of today's data is kept so you can undo.`;
  } else {
    const r = mergeState(S, st);
    next = r.state;
    msg = `Will add ${r.added.txns} transaction${r.added.txns == 1 ? '' : 's'} and ${r.added.other} other record${r.added.other == 1 ? '' : 's'}. Skipping ${r.skipped.txns} duplicate transaction${r.skipped.txns == 1 ? '' : 's'} and ${r.skipped.other} record${r.skipped.other == 1 ? '' : 's'} you already have. Nothing you have now is removed.`;
    if (!r.added.txns && !r.added.other) {
      ask('Nothing to merge', 'Everything in this backup is already in Finora.', 'OK', false, '');
      return;
    }
  }
  if (
    !(await ask(
      mode == 'replace' ? 'Replace all data?' : 'Merge backup?',
      msg,
      mode == 'replace' ? 'Replace' : 'Merge',
      mode == 'replace'
    ))
  )
    return;
  const prev = JSON.stringify(S);
  await idbSetK('prev', prev);
  localStorage.setItem('finora.prevAt', TD);
  S = next;
  CACHE = null;
  applyTax();
  buildNav();
  audit(mode == 'replace' ? 'Restored backup (replace)' : 'Restored backup (merge)', o.at);
  save();
  applyTheme();
  goTab('home');
  toast(mode == 'replace' ? 'Backup restored' : 'Backup merged', () => undoRestore(prev));
}

function undoRestore(prev) {
  S = keepSec(migrate(JSON.parse(prev)));
  CACHE = null;
  applyTax();
  buildNav();
  audit('Undid restore', '');
  save();
  applyTheme();
  goTab('home');
  toast('Previous data brought back');
}

A.undoRestore = async () => {
  const prev = await idbGetK('prev');
  if (!prev) {
    toast('Nothing to undo', null, 'info');
    localStorage.removeItem('finora.prevAt');
    return;
  }
  if (
    !(await ask(
      'Undo last restore?',
      'Finora will go back to the data you had just before the last restore. Anything added since will be lost.',
      'Undo restore',
      true
    ))
  )
    return;
  undoRestore(prev);
};

/* Merge a backup into the current data without removing or changing anything that exists. */
const MERGE_ARR = [
  'given',
  'cfunds',
  'accounts',
  'cards',
  'loans',
  'budgets',
  'goals',
  'sips',
  'fds',
  'gold',
  'stocks',
  'recurring',
  'reminders',
  'insurance',
  'rules',
  'otherAssets',
  'otherLiabs',
];

function mergeState(cur, bk) {
  const out = JSON.parse(JSON.stringify(cur));
  const B = JSON.parse(JSON.stringify(migrate(JSON.parse(JSON.stringify(bk)))));
  out.catsX = out.catsX || [];
  (B.catsX || []).forEach(c => {
    if (!out.catsX.some(x => x.name == c.name)) out.catsX.push(c);
  });
  const add = { txns: 0, other: 0 };
  const skip = { txns: 0, other: 0 };
  const keyOf = o => (o && o.id != null ? 'id:' + o.id : 'j:' + JSON.stringify(o));
  MERGE_ARR.forEach(k => {
    if (!Array.isArray(B[k])) return;
    out[k] = out[k] || [];
    const have = new Set(out[k].map(keyOf));
    const names =
      k == 'accounts' || k == 'cards' ? new Set(out[k].map(x => normMer(x.name))) : null;
    B[k].forEach(x => {
      if (have.has(keyOf(x)) || (names && names.has(normMer(x.name)))) {
        skip.other++;
        return;
      }
      out[k].push(x);
      have.add(keyOf(x));
      add.other++;
    });
  });
  if (Array.isArray(B.sal)) {
    const m = new Set(out.sal.map(s => s.m));
    B.sal.forEach(s => {
      if (m.has(s.m)) {
        skip.other++;
        return;
      }
      out.sal.push(s);
      add.other++;
    });
    out.sal.sort((a, b) => a.m.localeCompare(b.m));
  }
  const ids = new Set(out.txns.map(t => t.id));
  const fps = new Set(out.txns.map(t => t.fp).filter(Boolean));
  const refs = new Set(
    out.txns.map(t => (t.ref && t.acct ? t.acct + '|' + t.ref : '')).filter(Boolean)
  );
  const loose = new Set(
    out.txns.map(t => [t.acct, t.date, t.amt, t.type, normMer(t.mer)].join('|'))
  );
  B.txns.forEach(t => {
    const lk = [t.acct, t.date, t.amt, t.type, normMer(t.mer)].join('|');
    if (
      ids.has(t.id) ||
      (t.fp && fps.has(t.fp)) ||
      (t.ref && refs.has(t.acct + '|' + t.ref)) ||
      loose.has(lk)
    ) {
      skip.txns++;
      return;
    }
    out.txns.push(t);
    ids.add(t.id);
    if (t.fp) fps.add(t.fp);
    loose.add(lk);
    add.txns++;
  });
  out.txns.sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
  const have = new Set(out.accounts.map(a => a.id));
  out.txns.forEach(t => {
    [t.acct, t.to].forEach(id => {
      if (id && !have.has(id) && B.accounts.some(a => a.id == id)) {
        out.accounts.push(B.accounts.find(a => a.id == id));
        have.add(id);
      }
    });
  });
  if (B.learn) {
    out.learn = out.learn || {};
    Object.keys(B.learn).forEach(k => {
      if (!out.learn[k]) out.learn[k] = B.learn[k];
    });
  }
  out.empty = false;
  return { state: out, added: add, skipped: skip };
}
