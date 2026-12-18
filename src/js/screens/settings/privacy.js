/**
 * Privacy
 *
 * What is stored where, in plain words.
 */

// What Finora does with the owner's data: icon, colour, title and explanation.
const PRIVACY_HANDLED = [
    [
        'smartphone',
        'var(--pos)',
        'Stored on this phone only',
        'In this app’s storage. Never sent anywhere.',
    ],
    [
        'list-checks',
        'var(--pos)',
        'Worked out on your phone',
        'Balances, budgets, returns, tax and loans are calculated here.',
    ],
    [
        'file-up',
        'var(--pos)',
        'Statements are read here',
        'CSV, Excel and PDF files never leave your phone.',
    ],
    [
        'key-round',
        'var(--pos)',
        'Encrypted backups',
        'Add a password when you export and the file is AES-256 encrypted.',
    ],
];

// Limits the owner should know about.
const PRIVACY_LIMITS = [
    [
        'lock',
        'var(--warn)',
        'The lock keeps people out of the app',
        'It does not encrypt the data stored on the phone.',
    ],
    [
        'pencil',
        'var(--warn)',
        'Prices are the ones you enter',
        'NAVs, share prices and the gold rate are never fetched.',
    ],
    [
        'message-square',
        'var(--warn)',
        'Bank SMS can be pasted, not read',
        'A web app has no access to your messages.',
    ],
    [
        'bell-off',
        'var(--warn)',
        'No alerts while closed',
        'Reminders and budget warnings show inside Finora only.',
    ],
    [
        'trash-2',
        'var(--warn)',
        'Removing the app deletes its data',
        'iPhone gives no warning, so keep a recent backup.',
    ],
];

/** One row of a privacy list: an icon chip, a title and a one-line explanation. */
function privacyRow([ico, col, t, s]) {
    return listItem({ icon: actionChip(ico, col), t1: t, t2: s });
}

/** The reassurance card at the top: shield, headline and a short promise. */
function privacyHeroCard() {
    return [
        [
            `<div class="card" style="text-align:center">`,
            `<span class="ib" style="width:56px;height:56px;border-radius:16px;margin:0 auto 8px;background:#635BFF">${iconSvg('shield-check')}</span>`,
        ].join(''),
        `<b style="font-size:17px">Your data stays with you</b>`,
        [
            `<p class="small sub"`,
            ` style="margin:6px 0 0;line-height:1.5">Finora has no account, no server and no analytics. Nothing is uploaded unless you export it.</p>`,
            `</div>`,
        ].join(''),
    ].join('');
}

/** A heading followed by a list of privacy rows. */
function privacyList(title, rows) {
    return `<div class="sh">${title}</div><div class="list">${rows.map(privacyRow).join('')}</div>`;
}

/** Lock now and hide balances. */
function privacyControls() {
    const lock = listItem({
        icon: actionChip('lock', '#1b3a6b'),
        t1: 'Lock now',
        act: 'lockNow',
        chev: 1,
    });
    const hide = listItem({
        icon: actionChip('eye-off', '#8E8E93'),
        t1: 'Hide balances',
        rt: toggleSwitch('setTg', appState.set.hide, 'data-k="hide"'),
        cls: '',
    });
    return `<div class="sh">Controls</div><div class="list">${lock}${hide}</div>`;
}

screens.privacy = () => ({
    title: 'Privacy and security',
    // The sections are joined with a newline and a space, exactly as the old single template did.
    body: [
        privacyHeroCard(),
        privacyList('How your data is handled', PRIVACY_HANDLED),
        privacyList('Good to know', PRIVACY_LIMITS),
        privacyControls(),
    ].join('\n '),
});
