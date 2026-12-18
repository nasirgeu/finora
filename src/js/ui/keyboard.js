/**
 * On-screen keyboard
 *
 * The ONLY place that handles the iOS keyboard: sizes the shell to the visual viewport.
 */

/* ===== Keyboard-aware viewport — the ONLY place that handles the iOS keyboard =====
   In a Home Screen app iOS does not resize the page for the keyboard; only visualViewport shrinks.
   So: when a field is focused and the visual viewport is much shorter than the window, body gets .kb and
   --vvh/--vvt (visible height/offset). The app shell (.phone) is sized to that, so sheets, the chat composer and
   every scroll area end exactly above the keyboard. The tab bar and Create button are hidden meanwhile. */
const isTextField = (e) =>
    e &&
    (e.tagName === 'TEXTAREA' ||
        e.tagName === 'SELECT' ||
        (e.tagName === 'INPUT' &&
            !/^(checkbox|radio|button|submit|range|file|color)$/.test(e.type)) ||
        e.isContentEditable);

function syncKeyboard() {
    const vv = window.visualViewport;
    const R = document.documentElement;
    const B = document.body;
    if (!B) return;
    const full = B.classList.contains('full');
    const gap = vv ? Math.round(innerHeight - vv.height) : 0;
    const open = !!(vv && full && gap > 110 && isTextField(document.activeElement));
    if (open) {
        if (vv.offsetTop > 0 || scrollY > 0) scrollTo(0, 0);
        R.style.setProperty('--vvh', Math.round(vv.height) + 'px');
        R.style.setProperty('--vvt', Math.round(vv.offsetTop) + 'px');
    } else {
        R.style.removeProperty('--vvh');
        R.style.removeProperty('--vvt');
    }
    if (B.classList.contains('kb') !== open) {
        B.classList.toggle('kb', open);
        if (open) setTimeout(revealFocusedField, 60);
    }
}

function revealFocusedField() {
    const e = document.activeElement;
    if (!isTextField(e) || e.closest('.cfoc')) return;
    try {
        e.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (_) {
        e.scrollIntoView();
    }
}

function initKeyboard() {
    const vv = window.visualViewport;
    if (vv) {
        vv.addEventListener('resize', syncKeyboard);
        vv.addEventListener('scroll', syncKeyboard);
    }
    document.addEventListener('focusin', (event) => {
        const t = event.target;
        if (t.tagName === 'INPUT' && t.type === 'number' && !t.getAttribute('inputmode'))
            t.inputMode = 'decimal';
        if (t.tagName === 'INPUT' && !t.getAttribute('enterkeyhint'))
            t.enterKeyHint = /search|q$|^gq$/i.test((t.getAttribute('aria-label') || '') + t.id)
                ? 'search'
                : 'done';
        setTimeout(syncKeyboard, 120);
        setTimeout(() => {
            syncKeyboard();
            revealFocusedField();
        }, 420);
    });
    document.addEventListener('focusout', () => setTimeout(syncKeyboard, 80));
    /* tap outside a field dismisses the keyboard, like native iOS */
    document.addEventListener(
        'touchstart',
        (event) => {
            const a = document.activeElement;
            if (
                isTextField(a) &&
                !event.target.closest('input,textarea,select,label,button,.cfoc,[contenteditable]')
            )
                a.blur();
        },
        { passive: true },
    );
}
