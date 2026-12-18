/**
 * Settings
 *
 * Theme, layout, passcode, Face ID, budget day and other switches.
 */

/** One settings row: title, the control on the right and an optional explanation underneath. */
function settingRow(t, ctl, sub) {
    return [
        `<div class="li noic">`,
        `<div class="mid">`,
        `<div class="t1">${t}</div>`,
        sub ? `<div class="t2">${sub}</div>` : '',
        `</div>`,
        `${ctl}`,
        `</div>`,
    ].join('');
}

/** A drop-down for setting `k`: opts are [value, label] pairs and `v` is the current value. */
function settingSelect(k, opts, v) {
    const options = opts
        .map(
            ([a, b]) =>
                `<option value="${a}" ${String(a) == String(v) ? 'selected' : ''}>${b}</option>`,
        )
        .join('');
    return [
        `<select class="inp" style="width:auto;color:var(--acc);font-size:15px" data-ch="setSel" data-k="${k}">`,
        `${options}`,
        `</select>`,
    ].join('');
}

// Choices offered by the drop-downs, as [value, label] pairs.
const SETTING_THEMES = [
    ['system', 'System'],
    ['light', 'Light'],
    ['dark', 'Dark'],
];
const SETTING_VIEWS = [
    ['phone', 'iPhone frame'],
    ['auto', 'Sidebar layout'],
];
const SETTING_FORMATS = [
    ['in', '1,00,000 (lakh)'],
    ['intl', '100,000'],
];
const SETTING_FY_STARTS = [
    [4, 'April'],
    [1, 'January'],
];
const SETTING_BUDGET_DAYS = Array.from({ length: 28 }, (_, i) => [i + 1, 'Day ' + (i + 1)]);
const SETTING_SAVE_RATES = [
    [0, 'None'],
    [10, '10%'],
    [15, '15%'],
    [20, '20%'],
    [25, '25%'],
    [30, '30%'],
];
const SETTING_AUTO_LOCKS = [
    [0, 'Immediately'],
    [0.5, 'After 30 seconds'],
    [1, 'After 1 minute'],
    [5, 'After 5 minutes'],
    [15, 'After 15 minutes'],
];

/** One line describing the window, screen and safe-area sizes, to help debug layout on a phone. */
function screenCheckText() {
    try {
        const p = document.querySelector('.phone');
        const r = p ? p.getBoundingClientRect() : { height: 0 };
        const pr = document.createElement('div');
        pr.style.cssText =
            'position:fixed;bottom:0;height:env(safe-area-inset-bottom);visibility:hidden';
        document.body.appendChild(pr);
        const sb = pr.getBoundingClientRect().height;
        pr.remove();
        const mode =
            navigator.standalone || matchMedia('(display-mode: standalone)').matches
                ? 'Home Screen app'
                : 'browser';
        return [
            `window ${innerWidth}×${innerHeight} · screen ${screen.width}×${screen.height}`,
            ` · app ${Math.round(r.height)} · bottom inset ${sb} · ${mode}`,
        ].join('');
    } catch (error) {
        return 'unavailable';
    }
}

/** The name field shown on the profile. */
function settingsNameSection() {
    return [
        `<div class="sh">Your name</div><div class="list"><div class="li noic"><div class="mid">`,
        [
            `<input id="snm" data-in="setName" value="${escapeHtml(appState.set.name || '')}" placeholder="Shown on your profile" maxlength="40" style="width:100%;border:0;background:none;font:inherit;color:inherit;outline:0" aria-label="Your name">`,
        ].join(''),
        `</div></div></div>`,
    ].join('');
}

/** Link to the user-made categories, with how many there are. */
function settingsCategoriesSection() {
    const n = (appState.catsX || []).length;
    const row = listItem({
        icon: actionChip('tag', '#5145CD'),
        t1: 'My categories',
        t2: (n || 'None yet') + (n ? ' of your own' : ''),
        go: 'cats',
        chev: 1,
    });
    return `<div class="sh">Categories</div><div class="list">${row}</div>`;
}

/** The account new entries use by default. */
function settingsDefaultAccountSection() {
    const accounts = (appState.accounts || []).map((account) => [
        account.id,
        escapeHtml(account.name),
    ]);
    const row = settingRow(
        'New entries use',
        settingSelect('defAcct', accounts, defaultAccountId()),
        'Used for new transactions, SIPs, FDs and income. SBI is picked automatically if you have it.',
    );
    return `<div class="sh">Default account</div><div class="list">${row}</div>`;
}

/** Theme, computer layout and the hide-balances switch. */
function settingsAppearanceSection(s) {
    return [
        `<div class="sh">Appearance</div><div class="list">`,
        settingRow('Theme', settingSelect('theme', SETTING_THEMES, s.theme)),
        settingRow('On a computer, show', settingSelect('view', SETTING_VIEWS, s.view || 'phone')),
        settingRow(
            'Hide balances',
            toggleSwitch('setTg', s.hide, 'data-k="hide"'),
            'Shows ₹ •••• until you tap the eye',
        ),
        `</div>`,
    ].join('');
}

/** Months to pick from for "Start counting from": a year either side of today, plus the saved month if outside that range. */
function trackFromOptions() {
    const o = [];
    for (let i = -12; i <= 12; i++) {
        const k = addMonths(CURRENT_MONTH_KEY, i);
        o.push([k, monthLabelLong(k)]);
    }
    if (!o.some((x) => x[0] == (appState.set.trackFrom || '2027-01')))
        o.push([
            appState.set.trackFrom || '2027-01',
            monthLabelLong(appState.set.trackFrom || '2027-01'),
        ]);
    return o;
}

/** The month Home's Overall Progress starts counting from. */
function settingsProgressSection() {
    const row = settingRow(
        'Start counting from',
        settingSelect('trackFrom', trackFromOptions(), appState.set.trackFrom || '2027-01'),
        'Home’s Overall Progress adds up your savings from this month on.',
    );
    return `<div class="sh">Overall progress</div><div class="list">${row}</div>`;
}

/** The first five sections (they run together with no line break between them). */
function settingsTopSections(s) {
    return [
        settingsNameSection(),
        settingsCategoriesSection(),
        settingsDefaultAccountSection(),
        settingsAppearanceSection(s),
        settingsProgressSection(),
    ].join('');
}

/** Currency, number format, financial year, budget month start and savings target. */
function settingsMoneySection(s) {
    return [
        `<div class="sh">Money</div><div class="list">`,
        settingRow('Currency', '<span class="sub">INR (₹)</span>'),
        settingRow('Number format', settingSelect('fmt', SETTING_FORMATS, s.fmt)),
        settingRow(
            'Financial year starts',
            settingSelect('fyStart', SETTING_FY_STARTS, s.fyStart),
            'Used in reports. Tax always uses April–March.',
        ),
        settingRow(
            'Budget month starts on',
            settingSelect('budDay', SETTING_BUDGET_DAYS, s.budDay),
            'Set it to your salary day',
        ),
        settingRow(
            'Savings target',
            settingSelect('saveRate', SETTING_SAVE_RATES, s.saveRate),
            'Reserved before Safe to spend',
        ),
        `</div>`,
    ].join('');
}

/** The Face ID row: set up / turn off where it works, an explanation where it does not. */
function settingsFaceIdRow(s) {
    if (!isBiometricAvailable())
        return settingRow(
            'Face ID',
            '<span class="sub small">Home Screen app only</span>',
            'Face ID works when Finora is opened from its Home Screen icon, not inside Safari.',
        );
    return settingRow(
        'Face ID',
        s.bio
            ? `<button class="btn sm danger" data-act="bioOff">Turn off</button>`
            : `<button class="btn sm" data-act="bioOn">Set up</button>`,
        s.bio ? 'On · uses this iPhone’s Face ID' : 'Use your face instead of the passcode',
    );
}

/** App lock, Face ID, auto-lock, passcode and lock now. */
function settingsSecuritySection(s) {
    return [
        `<div class="sh">Security</div><div class="list">`,
        settingRow(
            'App lock',
            toggleSwitch('setTg', s.lock, 'data-k="lock"'),
            'Ask for Face ID or passcode when Finora opens',
        ),
        settingsFaceIdRow(s),
        settingRow('Auto-lock', settingSelect('auto', SETTING_AUTO_LOCKS, s.auto)),
        listItem({
            t1: s.pinSet ? 'Change passcode' : 'Set a passcode',
            act: 'chPin',
            cls: 'noic',
            chev: 1,
        }),
        listItem({ t1: 'Lock now', act: 'lockNow', cls: 'noic', chev: 1 }),
        `</div>`,
    ].join('');
}

/** Links to backup, export, audit history, rules and delete all data. */
function settingsDataSection() {
    return [
        `<div class="sh">Data</div><div class="list">`,
        listItem({
            icon: actionChip('database-backup', '#3E9B5B'),
            t1: 'Backup and restore',
            go: 'backup',
        }),
        listItem({ icon: actionChip('file-down', '#3A7BD5'), t1: 'Export data', go: 'reports' }),
        listItem({ icon: actionChip('history', '#8E8E93'), t1: 'Audit history', go: 'audit' }),
        listItem({ icon: actionChip('wand-sparkles', '#A25BD0'), t1: 'Rules', go: 'rules' }),
        listItem({
            icon: actionChip('trash-2', '#c8352c'),
            t1: '<span class="neg">Delete all data</span>',
            act: 'delAll',
        }),
        `</div>`,
    ].join('');
}

/** The screen-check line, version, privacy and what Finora does. */
function settingsAboutSection(check) {
    return [
        [
            `<div class="sh">About</div>`,
            `<div class="list">`,
            `<div class="li noic">`,
            `<div class="mid">`,
            `<div class="small sub" style="user-select:text">Screen check: ${check}`,
            `</div>`,
            `</div>`,
            `</div>`,
        ].join(''),
        settingRow(
            'Finora version',
            '<span class="sub">' + APP_VERSION + '</span>',
            'Private personal finance for India',
        ),
        listItem({ t1: 'Check for updates', act: 'checkForUpdate', cls: 'noic', chev: 1 }),
        listItem({ t1: 'Error log', act: 'openErrorLog', cls: 'noic', chev: 1 }),
        settingRow(
            'Privacy',
            '<span class="sub small">On this iPhone only</span>',
            'No accounts, servers, analytics or ads. Your data never leaves this device unless you export it.',
        ),
        settingRow(
            'What Finora does',
            '<span class="sub small">See Privacy</span>',
            'Prices, NAVs and gold rates are the ones you enter. Finora never fetches them, reads your SMS or sends alerts while closed.',
        ),
        `</div>`,
    ].join('');
}

/**
 * "Check for updates": asks the browser to look for a new version of the app files. If one is found
 * it installs by itself and the "Finora has an update" offer appears (see watchForAppUpdates in main.js).
 */
actions.checkForUpdate = async () => {
    const canUpdate = 'serviceWorker' in navigator && location.protocol.startsWith('http');
    if (!canUpdate) {
        toast('Updates are checked in the installed app', null, 'info');
        return;
    }
    toast('Checking for updates…', null, 'refresh-cw');
    try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (!registration) throw new Error('not installed yet');
        await registration.update();
        const foundNewVersion = registration.installing || registration.waiting;
        toast(
            foundNewVersion ? 'Update found, installing…' : 'You have the latest version',
            null,
            foundNewVersion ? 'refresh-cw' : 'circle-check',
        );
    } catch (error) {
        toast('Couldn’t check. Are you online?', null, 'x');
    }
};

/** Footer line: number of transactions and since when. */
function settingsFooter() {
    return [
        `<p class="tiny sub" style="text-align:center;margin-top:14px">Finora · ${appState.txns.length.toLocaleString('en-IN')} transactions since ${monthLabelLong(appState.start)}`,
        `</p>`,
    ].join('');
}

screens.settings = () => {
    const s = appState.set;
    const check = screenCheckText();
    return {
        title: 'Settings',
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            settingsTopSections(s),
            settingsMoneySection(s),
            settingsSecuritySection(s),
            settingsDataSection(),
            settingsAboutSection(check),
            settingsFooter(),
        ].join('\n '),
    };
};

fieldHandlers.setName = (element) => {
    appState.set.name = element.value.slice(0, 40);
    saveState();
};

fieldHandlers.setSel = (element) => {
    const k = element.dataset.k;
    let v = element.value;
    if (['fyStart', 'budDay', 'saveRate', 'auto'].includes(k)) v = +v;
    if (k === 'auto') appState.set.auto = v;
    appState.set[k] = v;
    saveState();
    if (k === 'theme') applyTheme();
    if (k === 'view') setLayout();
    toast('Saved');
    rerender();
};

actions.bioOn = async () => {
    if (!appState.set.pinSet) {
        if (!(await setPinFlow(false))) return;
    }
    try {
        await setUpBiometric();
        rerender();
        toast('Face ID is on. Finora will ask for it when it opens.', null, 'scan-face');
    } catch (error) {
        confirmDialog(
            'Face ID wasn’t set up',
            error && error.name === 'NotAllowedError'
                ? 'It was cancelled. Try again and look at your iPhone when asked.'
                : 'This iPhone or browser didn’t allow it. Make sure Face ID is set up in iPhone Settings and that Finora is opened from its Home Screen icon.',
            'OK',
            false,
            '',
        );
    }
};

actions.bioOff = async () => {
    if (
        !(await confirmDialog(
            'Turn off Face ID?',
            'Finora will use your passcode instead. You can also delete the “Finora app lock” passkey in iPhone Settings → Passwords.',
            'Turn off',
            true,
        ))
    )
        return;
    appState.set.bio = null;
    saveState();
    rerender();
    toast('Face ID off');
};

actions.setTg = (dataset, element) => {
    if (dataset.k === 'lock' && element.checked && !appState.set.pinSet) {
        element.checked = false;
        setPinFlow();
        return;
    }
    if (dataset.k === 'lock' && !element.checked) {
        element.checked = true;
        verifyPad({ sub: 'Confirm to turn off App lock' }).then((ok) => {
            if (ok) {
                appState.set.lock = false;
                saveState();
                element.checked = false;
                toast('App lock off');
            }
        });
        return;
    }
    appState.set[dataset.k] = element.checked;
    saveState();
    toast(element.checked ? 'On' : 'Off');
};

// PIN
actions.chPin = () => changePin();
