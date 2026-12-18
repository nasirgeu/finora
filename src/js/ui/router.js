/**
 * Router
 *
 * Five tab stacks, push / pop / re-render, and screen transitions.
 */

function topOfStack(t = currentTab) {
    const s = tabStacks[t];
    return s[s.length - 1];
}

/** Navigation bar (title row, or back button and small title) and the scrolling body of one screen. */
function screenMarkup(r, hd, hasBack, prev) {
    const barClass = hd ? 'hd' : r.large === false ? 'small' : '';
    const back = hasBack
        ? [
              `<button class="bk" data-act="back" aria-label="Back">`,
              iconSvg('chevron-left'),
              `<span>${escapeHtml(prev || 'Back')}</span>`,
              `</button>`,
          ].join('')
        : '';
    const title = hd
        ? `<h1 class="lt">${escapeHtml(r.title)}</h1>`
        : `${back}<div class="t">${escapeHtml(r.title)}</div>`;
    const bigTitle = r.large === false || hd ? '' : `<h1 class="lt">${escapeHtml(r.title)}</h1>`;
    const sub = r.sub ? `<p class="ltsub">${r.sub}</p>` : '';
    return [
        `<div class="nb ${barClass}">${title}<div class="sp"></div>${r.right || ''}</div>`,
        [
            `<div class="body">`,
            `<div class="wrap ${r.wide ? 'wide' : ''}">`,
            `${bigTitle}${sub}${r.body}`,
            `</div>`,
            `</div>`,
        ].join(''),
    ].join('');
}

function renderScreen(dir) {
    const st = tabStacks[currentTab];
    const top = st[st.length - 1];
    let r;
    try {
        r = screens[top.s](top.p || {});
    } catch (error) {
        console.error(error);
        r = {
            title: 'Something went wrong',
            body: noteBox(
                'This screen hit an error: ' +
                    escapeHtml(error.message) +
                    '. Go back and try again.',
                'triangle-alert',
            ),
        };
    }
    top.title = r.title;
    const prev = st.length > 1 ? st[st.length - 2].title : '';
    const el = document.createElement('div');
    el.className = 'scr' + (dir ? ' ' + dir : '');
    const hd = st.length === 1 && r.large !== false; // top-level screens: title and actions share one header row
    el.innerHTML = screenMarkup(r, hd, st.length > 1, prev);
    const old = [...stageElement.children];
    stageElement.appendChild(el);
    if (dir === 'in' || dir === 'back') {
        setTimeout(() => old.forEach((o) => o.remove()), 340);
    } else old.forEach((o) => o.remove());
    const body = el.querySelector('.body');
    const nb = el.querySelector('.nb');
    if (!dir && top.scroll) body.scrollTop = top.scroll;
    if (hd) {
        const f = () => nb.classList.toggle('sc', body.scrollTop > 2);
        body.addEventListener('scroll', f, { passive: true });
        f();
    } else if (r.large !== false) {
        const f = () => nb.classList.toggle('small', body.scrollTop > 38);
        body.addEventListener('scroll', f, { passive: true });
        f();
    }
    body.addEventListener(
        'scroll',
        () => {
            top.scroll = body.scrollTop;
        },
        { passive: true },
    );
    r.mount && r.mount(el);
    document
        .querySelectorAll('.tab')
        .forEach((b) => b.classList.toggle('on', b.dataset.t == currentTab));
    const sd = document.querySelector('.side .demo');
    if (sd) sd.style.display = isDemo() ? '' : 'none';
    const ts = top.s;
    document
        .querySelectorAll('.side [data-s]')
        .forEach((b) =>
            b.classList.toggle(
                'on',
                b.dataset.t == currentTab &&
                    (b.dataset.s == ts || (st.length > 1 && b.dataset.s == st[1].s)),
            ),
        );
}

const screenEnterHooks = {};

function navigate(s, p) {
    screenEnterHooks[s] && screenEnterHooks[s]();
    const st = tabStacks[currentTab];
    st.push({ s, p });
    renderScreen('in');
}

function goBack() {
    const st = tabStacks[currentTab];
    if (st.length > 1) {
        st.pop();
        renderScreen('back');
    }
}

function switchTab(t) {
    if (t == currentTab) {
        if (tabStacks[t].length > 1) {
            tabStacks[t].length = 1;
            renderScreen('back');
        } else {
            const b = stageElement.querySelector('.body');
            b && b.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
    }
    currentTab = t;
    renderScreen('fade');
}

function rerender() {
    renderScreen('');
}

function goToTab(t, s, p) {
    s && screenEnterHooks[s] && screenEnterHooks[s]();
    currentTab = t;
    tabStacks[t].length = 1;
    if (s && s != tabStacks[t][0].s) tabStacks[t].push({ s, p });
    renderScreen('fade');
}
