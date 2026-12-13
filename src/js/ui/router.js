/**
 * Router
 *
 * Five tab stacks, push / pop / re-render, and screen transitions.
 */

function topOf(t = CUR) {
  const s = STK[t];
  return s[s.length - 1];
}

/** Navigation bar (title row, or back button and small title) and the scrolling body of one screen. */
function screenMarkup(r, hd, hasBack, prev) {
  const barClass = hd ? 'hd' : r.large === false ? 'small' : '';
  const back = hasBack
    ? [
        `<button class="bk" data-act="back" aria-label="Back">`,
        ic('chevron-left'),
        `<span>${esc(prev || 'Back')}</span>`,
        `</button>`,
      ].join('')
    : '';
  const title = hd
    ? `<h1 class="lt">${esc(r.title)}</h1>`
    : `${back}<div class="t">${esc(r.title)}</div>`;
  const bigTitle = r.large === false || hd ? '' : `<h1 class="lt">${esc(r.title)}</h1>`;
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

function render(dir) {
  const st = STK[CUR];
  const top = st[st.length - 1];
  let r;
  try {
    r = SC[top.s](top.p || {});
  } catch (e) {
    console.error(e);
    r = {
      title: 'Something went wrong',
      body: note(
        'This screen hit an error: ' + esc(e.message) + '. Go back and try again.',
        'triangle-alert'
      ),
    };
  }
  top.title = r.title;
  const prev = st.length > 1 ? st[st.length - 2].title : '';
  const el = document.createElement('div');
  el.className = 'scr' + (dir ? ' ' + dir : '');
  const hd = st.length == 1 && r.large !== false; // top-level screens: title and actions share one header row
  el.innerHTML = screenMarkup(r, hd, st.length > 1, prev);
  const old = [...STAGE.children];
  STAGE.appendChild(el);
  if (dir == 'in' || dir == 'back') {
    setTimeout(() => old.forEach(o => o.remove()), 340);
  } else old.forEach(o => o.remove());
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
    { passive: true }
  );
  r.mount && r.mount(el);
  icons();
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.t == CUR));
  const sd = document.querySelector('.side .demo');
  if (sd) sd.style.display = isDemo() ? '' : 'none';
  const ts = top.s;
  document
    .querySelectorAll('.side [data-s]')
    .forEach(b =>
      b.classList.toggle(
        'on',
        b.dataset.t == CUR && (b.dataset.s == ts || (st.length > 1 && b.dataset.s == st[1].s))
      )
    );
}

const ONGO = {};

function go(s, p) {
  ONGO[s] && ONGO[s]();
  const st = STK[CUR];
  st.push({ s, p });
  render('in');
}

function back() {
  const st = STK[CUR];
  if (st.length > 1) {
    st.pop();
    render('back');
  }
}

function tab(t) {
  if (t == CUR) {
    if (STK[t].length > 1) {
      STK[t].length = 1;
      render('back');
    } else {
      const b = STAGE.querySelector('.body');
      b && b.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return;
  }
  CUR = t;
  render('fade');
}

function rr() {
  render('');
}

function goTab(t, s, p) {
  s && ONGO[s] && ONGO[s]();
  CUR = t;
  STK[t].length = 1;
  if (s && s != STK[t][0].s) STK[t].push({ s, p });
  render('fade');
}
