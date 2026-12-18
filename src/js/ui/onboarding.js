/**
 * Onboarding
 *
 * The welcome pages shown on first launch.
 */

/** One welcome page: icon, title, text, progress dots and the Continue / Skip buttons. */
function onboardingPage(p, i, count) {
    const dots = Array.from(
        { length: count },
        (_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`,
    ).join('');
    return [
        [
            `<div class="art">`,
            `<div style="width:120px;height:120px;border-radius:34px;background:var(--grad);display:grid;place-items:center;color:#fff">${iconSvg(p[0], '')}</div>`,
            `</div>`,
        ].join(''),
        `<h1 class="lt" style="text-align:center">${p[1]}</h1>`,
        [
            `<p class="sub" style="text-align:center;font-size:16px;line-height:1.5;margin:0 0 28px">${p[2]}</p>`,
        ].join(''),
        `<div class="steps" style="width:80px;margin:0 auto 22px">${dots}</div>`,
        `<button class="btn" id="obn">${i < 2 ? 'Continue' : 'Start using Finora'}</button>`,
        [
            `<button class="btn plain" id="obs" style="margin-top:8px;background:none">${i < 2 ? 'Skip' : ''}</button>`,
        ].join(''),
    ].join('');
}

function onboard() {
    const pages = [
        [
            'wallet',
            'Welcome to Finora',
            'Your salary, spending, investments and loans in one private place, in rupees.',
        ],
        [
            'shield-check',
            'Private by design',
            'Everything stays on this device — no bank logins, no servers, no ads. Removing the app deletes its data, so Finora will remind you to back up.',
        ],
        [
            'file-up',
            'Start with your own data',
            'Import a bank, Paytm or card statement (PDF, Excel or CSV), or add your first transaction. Nothing is pre-filled.',
        ],
    ];
    let i = 0;
    const d = document.createElement('div');
    d.className = 'ob';
    phoneElement.appendChild(d);
    const draw = () => {
        const p = pages[i];
        d.innerHTML = onboardingPage(p, i, pages.length);
        d.querySelector('.art svg') &&
            (d.querySelector('.art svg').style.cssText = 'width:56px;height:56px;stroke-width:1.6');
        d.querySelector('#obn').onclick = () => {
            if (i < 2) {
                i++;
                draw();
            } else fin();
        };
        d.querySelector('#obs').onclick = fin;
    };
    const fin = () => {
        appState.set.onboarded = true;
        saveState();
        d.remove();
        setTimeout(backupNudge, 700);
    };
    draw();
}
