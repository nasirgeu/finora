/**
 * Passcode screens
 *
 * Keypad screen plus create, verify, change and forgot-passcode flows.
 */

const PASS_LETTERS = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ'];

/** One digit key (1-9) with its phone letters. */
function passDigitKey(n) {
    return `<button data-k="${n}"><b>${n}</b><small>${PASS_LETTERS[n - 1]}</small></button>`;
}

/** The bottom-left key: a Face ID button when a handler is given, otherwise an invisible spacer. */
function passBioKey(o) {
    return [
        `<button data-k="${o.bio ? 'bio' : 'x'}" class="${o.bio ? '' : 'ghost'}" `,
        o.bio ? 'aria-label="Use Face ID"' : 'tabindex="-1" aria-hidden="true"',
        `>`,
        o.bio ? iconSvg('scan-face') : '',
        `</button>`,
    ].join('');
}

function passDeleteKey() {
    return [
        [
            `<button data-k="del" class="ghost" aria-label="Delete">`,
            `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"`,
            ` stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`,
        ].join(''),
        [
            `<path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z"/>`,
            `<path d="m18 9-6 6"/>`,
            `<path d="m12 9 6 6"/>`,
            `</svg>`,
            `</button>`,
        ].join(''),
    ].join('');
}

/** The whole keypad screen: title, dots for the code length, error line, keys and the optional "Forgot" link. */
function passPadMarkup(o, len) {
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(passDigitKey).join('');
    return [
        [
            `<div class="pkh">`,
            o.cancel ? '<button class="lnk" data-k="cancel">Cancel</button>' : '',
            `</div>`,
            `<div class="pkl">${iconSvg('lock')}</div>`,
        ].join(''),
        [
            `<div class="pkt" id="pkt">${escapeHtml(o.title)}</div>`,
            `<div class="pks" id="pks">${escapeHtml(o.sub || '')}</div>`,
        ].join(''),
        [
            `<div class="dots" id="pkd">${'<i></i>'.repeat(len)}</div>`,
            `<div class="pke" id="pke" role="alert">`,
            `</div>`,
        ].join(''),
        [
            `<div class="keys">`,
            `${digits}${passBioKey(o)}`,
            `<button data-k="0">`,
            `<b>0</b>`,
            `<small>`,
            `</small>`,
            `</button>`,
            passDeleteKey(),
            `</div>`,
        ].join(''),
        `${o.forgot ? '<button class="fg" data-k="forgot">Forgot passcode?</button>' : ''}`,
    ].join('');
}

// Generic keypad screen. onDone(code,api) returns true (done), {next:true} (clear silently), or a string (error: shake + message)
/** What the code that opened a keypad can do with it: set texts, show an error, close it. */
function passPadApi(d, stopKeyboard) {
    const api = {
        el: d,
        err: (t) => {
            const e = d.querySelector('#pke');
            if (e) e.textContent = t || '';
        },
        msg: (t) => {
            const e = d.querySelector('#pks');
            if (e) e.textContent = t || '';
        },
        set(t, s) {
            d.querySelector('#pkt').textContent = t;
            api.msg(s);
        },
        close: () => {
            stopKeyboard();
            d.remove();
        },
    };
    return api;
}

/** Restarts the shake animation on the dots. */
function passPadShake(d) {
    const k = d.querySelector('#pkd');
    k.classList.remove('shake');
    void k.offsetWidth;
    k.classList.add('shake');
}

/** A wrong code: red dots for 0.7 s, a shake and the message under them. */
function passPadWrong(d, api, message) {
    const k = d.querySelector('#pkd');
    k.classList.add('bad');
    passPadShake(d);
    api.err(message);
    setTimeout(() => k.classList.remove('bad'), 700);
}

function passPad(o) {
    const d = document.createElement('div');
    d.className = 'lock pk';
    d.id = o.id || 'lock';
    let code = '';
    let busy = false;
    const len = o.len || 6;
    d.innerHTML = passPadMarkup(o, len);
    const dots = () =>
        d.querySelectorAll('#pkd i').forEach((e, i) => e.classList.toggle('on', i < code.length));
    const api = passPadApi(d, () => document.removeEventListener('keydown', kd));
    const push = async (n) => {
        if (busy || code.length >= len) return;
        if (!code.length) {
            api.err('');
            d.querySelector('#pkd').classList.remove('bad');
        }
        code += n;
        dots();
        if (code.length < len) return;
        busy = true;
        const r = await o.onDone(code, api);
        if (r === true) return;
        code = '';
        dots();
        if (typeof r === 'string') passPadWrong(d, api, r);
        busy = false;
    };
    const key = (k) => {
        if (/^\d$/.test(k)) push(k);
        else if (k === 'del' && !busy) {
            code = code.slice(0, -1);
            dots();
        } else if (k === 'bio' && o.onBio) o.onBio(api);
        else if (k === 'cancel' && o.onCancel) o.onCancel(api);
        else if (k === 'forgot' && o.onForgot) o.onForgot(api);
    };
    const kd = (event) => {
        if (!d.isConnected) {
            document.removeEventListener('keydown', kd);
            return;
        }
        if (/^\d$/.test(event.key)) key(event.key);
        else if (event.key === 'Backspace') key('del');
    };
    d.addEventListener('click', (event) => {
        const b = event.target.closest('[data-k]');
        if (b) key(b.dataset.k);
    });
    document.addEventListener('keydown', kd);
    phoneElement.appendChild(d);
    return api;
}

// Ask for the current passcode (to change it, or to turn App lock off). Resolves true/false.
function verifyPad(o = {}) {
    return new Promise((res) => {
        let fails = 0;
        passPad({
            id: 'lockv',
            title: o.title || 'Enter Passcode',
            sub: o.sub || '',
            len: appState.set.pinLen || 4,
            cancel: true,
            onCancel: (a) => {
                a.close();
                res(false);
            },
            async onDone(c, a) {
                if (Date.now() < lockoutUntil)
                    return (
                        'Too many attempts. Try again in ' +
                        Math.ceil((lockoutUntil - Date.now()) / 1000) +
                        's'
                    );
                if (await pinCheck(c)) {
                    a.close();
                    res(true);
                    return true;
                }
                fails++;
                if (fails >= 5) {
                    lockoutUntil = Date.now() + 30000;
                    return 'Too many attempts. Try again in 30s';
                }
                return 'Wrong passcode. Try again.';
            },
        });
    });
}

// Create a new 6-digit passcode (enter twice). Resolves true when saved, false if cancelled.
function passSetup(o = {}) {
    return new Promise((res) => {
        let first = null;
        const T = o.title || 'Create a Passcode';
        const S1 = o.sub || 'Choose a 6-digit passcode to protect your finances';
        const was = appLocked;
        appLocked = true;
        passPad({
            id: 'lockv',
            title: T,
            sub: S1,
            len: 6,
            cancel: o.cancel,
            onCancel: (a) => {
                a.close();
                appLocked = was;
                res(false);
            },
            async onDone(c, a) {
                if (!first) {
                    if (/^(\d)\1+$/.test(c) || '0123456789'.includes(c) || '9876543210'.includes(c))
                        return 'That’s too easy to guess. Choose another one.';
                    first = c;
                    a.set('Confirm Passcode', 'Enter the same passcode again');
                    return { next: true };
                }
                if (c !== first) {
                    first = null;
                    a.set(T, S1);
                    return 'Passcodes didn’t match. Start again.';
                }
                await pinSave(c);
                a.close();
                appLocked = was;
                res(true);
                return true;
            },
        });
    });
}

// Settings → Set/Change passcode. First time: create one, turn App lock on, then offer Face ID.
function setPinFlow(offerFace = true) {
    return passSetup({
        title: 'Create a Passcode',
        sub: 'Choose a 6-digit passcode to keep Finora private',
        cancel: true,
    }).then((ok) => {
        if (ok) {
            appState.set.lock = true;
            saveState();
            rerender();
            toast('App lock is on');
            if (offerFace) setTimeout(askForBiometric, 900);
        }
        return ok;
    });
}

function changePin() {
    if (!appState.set.pinSet) {
        setPinFlow();
        return;
    }
    verifyPad({ title: 'Enter Current Passcode' })
        .then(
            (ok) =>
                ok &&
                passSetup({
                    title: 'New Passcode',
                    sub: 'Choose a new 6-digit passcode',
                    cancel: true,
                }),
        )
        .then((r) => r && toast('Passcode changed'));
}

function forgotPin() {
    confirmDialog(
        'Forgot your passcode?',
        'Finora can’t recover it, because everything stays on this iPhone. You can erase Finora and start again, then restore from a backup file if you made one.',
        'Erase Finora',
        true,
    ).then((ok) => {
        if (ok)
            confirmDialog(
                'Erase everything?',
                'All Finora data on this iPhone will be deleted. This can’t be undone.',
                'Erase everything',
                true,
            ).then((y) => {
                if (y) {
                    try {
                        localStorage.removeItem(STORAGE_KEY);
                        localStorage.removeItem('finora.prevAt');
                    } catch (error) {}
                    clearErrorLog();
                    idbDel().then(() => location.reload());
                }
            });
    });
}
