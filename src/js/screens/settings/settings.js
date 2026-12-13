/**
 * Settings
 *
 * Theme, layout, passcode, Face ID, budget day and other switches.
 */

SC.settings = () => {
  const s = S.set;
  const row = (t, ctl, sub) =>
    [
      `<div class="li noic">`,
      `<div class="mid">`,
      `<div class="t1">${t}</div>`,
      sub ? `<div class="t2">${sub}</div>` : '',
      `</div>`,
      `${ctl}`,
      `</div>`,
    ].join('');
  const sel = (k, opts, v) =>
    [
      `<select class="inp" style="width:auto;color:var(--acc);font-size:15px" data-ch="setSel" data-k="${k}">`,
      opts
        .map(
          ([a, b]) =>
            `<option value="${a}" ${String(a) == String(v) ? 'selected' : ''}>${b}</option>`
        )
        .join(''),
      `</select>`,
    ].join('');
  const scr = (() => {
    try {
      const p = document.querySelector('.phone');
      const r = p ? p.getBoundingClientRect() : { height: 0 };
      const pr = document.createElement('div');
      pr.style.cssText =
        'position:fixed;bottom:0;height:env(safe-area-inset-bottom);visibility:hidden';
      document.body.appendChild(pr);
      const sb = pr.getBoundingClientRect().height;
      pr.remove();
      return `window ${innerWidth}×${innerHeight} · screen ${screen.width}×${screen.height} · app ${Math.round(r.height)} · bottom inset ${sb} · ${navigator.standalone || matchMedia('(display-mode: standalone)').matches ? 'Home Screen app' : 'browser'}`;
    } catch (e) {
      return 'unavailable';
    }
  })();
  return {
    title: 'Settings',
    body: [
      `<div class="sh">Your name</div>`,
      `<div class="list">`,
      `<div class="li noic">`,
      `<div class="mid">`,
      `<input id="snm" data-in="setName" value="${esc(S.set.name || '')}" placeholder="Shown on your profile" maxlength="40" style="width:100%;border:0;background:none;font:inherit;color:inherit;outline:0" aria-label="Your name">`,
      `</div>`,
      `</div>`,
      `</div>`,
      `<div class="sh">Categories</div>`,
      `<div class="list">`,
      li({
        icon: ibx('tag', '#5145CD'),
        t1: 'My categories',
        t2: ((S.catsX || []).length || 'None yet') + ((S.catsX || []).length ? ' of your own' : ''),
        go: 'cats',
        chev: 1,
      }),
      `</div>`,
      `<div class="sh">Default account</div>`,
      `<div class="list">`,
      `${row(
        'New entries use',
        sel(
          'defAcct',
          (S.accounts || []).map(a => [a.id, esc(a.name)]),
          defAcct()
        ),
        'Used for new transactions, SIPs, FDs and income. SBI is picked automatically if you have it.'
      )}`,
      `</div>`,
      `<div class="sh">Appearance</div>`,
      `<div class="list">`,
      `${row(
        'Theme',
        sel(
          'theme',
          [
            ['system', 'System'],
            ['light', 'Light'],
            ['dark', 'Dark'],
          ],
          s.theme
        )
      )}`,
      `${row(
        'On a computer, show',
        sel(
          'view',
          [
            ['phone', 'iPhone frame'],
            ['auto', 'Sidebar layout'],
          ],
          s.view || 'phone'
        )
      )}`,
      `${row('Hide balances', toggle('setTg', s.hide, 'data-k="hide"'), 'Shows ₹ •••• until you tap the eye')}`,
      `</div>`,
      `<div class="sh">Overall progress</div>`,
      `<div class="list">`,
      `${row(
        'Start counting from',
        sel(
          'trackFrom',
          (() => {
            const o = [];
            for (let i = -12; i <= 12; i++) {
              const k = addM(CURM, i);
              o.push([k, mlong(k)]);
            }
            if (!o.some(x => x[0] == (S.set.trackFrom || '2027-01')))
              o.push([S.set.trackFrom || '2027-01', mlong(S.set.trackFrom || '2027-01')]);
            return o;
          })(),
          S.set.trackFrom || '2027-01'
        ),
        'Home’s Overall Progress adds up your savings from this month on.'
      )}`,
      `</div>\n <div class="sh">Money</div>`,
      `<div class="list">`,
      `${row('Currency', '<span class="sub">INR (₹)</span>')}`,
      `${row(
        'Number format',
        sel(
          'fmt',
          [
            ['in', '1,00,000 (lakh)'],
            ['intl', '100,000'],
          ],
          s.fmt
        )
      )}`,
      `${row(
        'Financial year starts',
        sel(
          'fyStart',
          [
            [4, 'April'],
            [1, 'January'],
          ],
          s.fyStart
        ),
        'Used in reports. Tax always uses April–March.'
      )}`,
      `${row(
        'Budget month starts on',
        sel(
          'budDay',
          Array.from({ length: 28 }, (_, i) => [i + 1, 'Day ' + (i + 1)]),
          s.budDay
        ),
        'Set it to your salary day'
      )}`,
      `${row(
        'Savings target',
        sel(
          'saveRate',
          [
            [0, 'None'],
            [10, '10%'],
            [15, '15%'],
            [20, '20%'],
            [25, '25%'],
            [30, '30%'],
          ],
          s.saveRate
        ),
        'Reserved before Safe to spend'
      )}`,
      `</div>\n <div class="sh">Security</div>`,
      `<div class="list">`,
      `${row('App lock', toggle('setTg', s.lock, 'data-k="lock"'), 'Ask for Face ID or passcode when Finora opens')}`,
      `${bioAvail() ? row('Face ID', s.bio ? `<button class="btn sm danger" data-act="bioOff">Turn off</button>` : `<button class="btn sm" data-act="bioOn">Set up</button>`, s.bio ? 'On · uses this iPhone’s Face ID' : 'Use your face instead of the passcode') : row('Face ID', '<span class="sub small">Home Screen app only</span>', 'Face ID works when Finora is opened from its Home Screen icon, not inside Safari.')}`,
      `${row(
        'Auto-lock',
        sel(
          'auto',
          [
            [0, 'Immediately'],
            [0.5, 'After 30 seconds'],
            [1, 'After 1 minute'],
            [5, 'After 5 minutes'],
            [15, 'After 15 minutes'],
          ],
          s.auto
        )
      )}`,
      li({
        t1: s.pinSet ? 'Change passcode' : 'Set a passcode',
        act: 'chPin',
        cls: 'noic',
        chev: 1,
      }),
      li({ t1: 'Lock now', act: 'lockNow', cls: 'noic', chev: 1 }),
      `</div>\n <div class="sh">Data</div>`,
      `<div class="list">`,
      li({ icon: ibx('database-backup', '#3E9B5B'), t1: 'Backup and restore', go: 'backup' }),
      li({ icon: ibx('file-down', '#3A7BD5'), t1: 'Export data', go: 'reports' }),
      li({ icon: ibx('history', '#8E8E93'), t1: 'Audit history', go: 'audit' }),
      li({ icon: ibx('wand-sparkles', '#A25BD0'), t1: 'Rules', go: 'rules' }),
      li({
        icon: ibx('trash-2', '#c8352c'),
        t1: '<span class="neg">Delete all data</span>',
        act: 'delAll',
      }),
      `</div>\n <div class="sh">About</div>`,
      `<div class="list">`,
      `<div class="li noic">`,
      `<div class="mid">`,
      `<div class="small sub" style="user-select:text">Screen check: ${scr}`,
      `</div>`,
      `</div>`,
      `</div>`,
      `${row('Finora version', '<span class="sub">' + APPVER + '</span>', 'Private personal finance for India')}`,
      `${row('Privacy', '<span class="sub small">On this iPhone only</span>', 'No accounts, servers, analytics or ads. Your data never leaves this device unless you export it.')}`,
      `${row('What Finora does', '<span class="sub small">See Privacy</span>', 'Prices, NAVs and gold rates are the ones you enter. Finora never fetches them, reads your SMS or sends alerts while closed.')}`,
      `</div>\n <p class="tiny sub" style="text-align:center;margin-top:14px">Finora · ${S.txns.length.toLocaleString('en-IN')} transactions since ${mlong(S.start)}`,
      `</p>`,
    ].join(''),
  };
};

I.setName = el => {
  S.set.name = el.value.slice(0, 40);
  save();
};

I.setSel = el => {
  const k = el.dataset.k;
  let v = el.value;
  if (['fyStart', 'budDay', 'saveRate', 'auto'].includes(k)) v = +v;
  if (k == 'auto') S.set.auto = v;
  S.set[k] = v;
  save();
  if (k == 'theme') applyTheme();
  if (k == 'view') setLayout();
  toast('Saved');
  rr();
};

A.bioOn = async () => {
  if (!S.set.pinSet) {
    if (!(await setPinFlow(false))) return;
  }
  try {
    await bioSetup();
    rr();
    toast('Face ID is on. Finora will ask for it when it opens.', null, 'scan-face');
  } catch (e) {
    ask(
      'Face ID wasn’t set up',
      e && e.name == 'NotAllowedError'
        ? 'It was cancelled. Try again and look at your iPhone when asked.'
        : 'This iPhone or browser didn’t allow it. Make sure Face ID is set up in iPhone Settings and that Finora is opened from its Home Screen icon.',
      'OK',
      false,
      ''
    );
  }
};

A.bioOff = async () => {
  if (
    !(await ask(
      'Turn off Face ID?',
      'Finora will use your passcode instead. You can also delete the “Finora app lock” passkey in iPhone Settings → Passwords.',
      'Turn off',
      true
    ))
  )
    return;
  S.set.bio = null;
  save();
  rr();
  toast('Face ID off');
};

A.setTg = (d, el) => {
  if (d.k == 'lock' && el.checked && !S.set.pinSet) {
    el.checked = false;
    setPinFlow();
    return;
  }
  if (d.k == 'lock' && !el.checked) {
    el.checked = true;
    verifyPad({ sub: 'Confirm to turn off App lock' }).then(ok => {
      if (ok) {
        S.set.lock = false;
        save();
        el.checked = false;
        toast('App lock off');
      }
    });
    return;
  }
  S.set[d.k] = el.checked;
  save();
  toast(el.checked ? 'On' : 'Off');
};

// PIN
A.chPin = () => changePin();
