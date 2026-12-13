/**
 * App shell
 *
 * Navigation items, layout mode (phone / framed / sidebar), theme and screen fitting.
 */

const NAV = [
  ['Dashboard', 'house', 'home', 'home'],
  ['Transactions', 'list', 'txns', 'txns'],
  ['Income', 'briefcase', 'more', 'salary'],
  ['Investments', 'chart-pie', 'inv', 'inv'],
  ['Loans', 'hand-coins', 'more', 'loans'],
  ['Net worth', 'scale', 'more', 'networth'],
  ['Analytics', 'chart-column', 'an', 'an'],
  ['Credit cards', 'credit-card', 'more', 'cards'],
  ['Accounts', 'landmark', 'more', 'accounts'],
  ['Import center', 'file-up', 'more', 'import'],
  ['Reports', 'file-chart-column', 'more', 'reports'],
  ['Settings', 'settings', 'more', 'settings'],
];

// Measure the real top inset once: if iOS draws the status bar above the page (standalone 'default' bar) the page must not pad for it again
/* Home Screen app: iOS can report a window shorter than the screen. Measure it and let the shell fill the real screen height (portrait only). */
function fitScreen() {
  const B = document.body;
  if (!B) return;
  const sa = !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
  const full = B.classList.contains('full');
  const gap = screen.height - innerHeight;
  B.classList.toggle('sa', sa && full);
  B.classList.toggle(
    'short',
    sa && full && matchMedia('(orientation:portrait)').matches && gap > 24 && gap < 120
  );
}

function fitInsets() {
  if (!document.body) return;
  const pr = document.createElement('div');
  pr.style.cssText =
    'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top)';
  document.body.appendChild(pr);
  const top = parseFloat(getComputedStyle(pr).paddingTop) || 0;
  pr.remove();
  const under = top > 0;
  /* env() is only non-zero when content really sits under the status bar / Dynamic Island */ document.documentElement.style.setProperty(
    '--sat',
    (under ? top : 0) + 'px'
  );
}

function setLayout() {
  fitInsets();
  const w = window.innerWidth;
  const desk = w >= 760 && S && S.set.view != 'phone';
  const was = document.body.classList.contains('desk');
  document.body.classList.toggle('desk', desk);
  document.body.classList.toggle('full', w < 760);
  document.body.classList.toggle('framed', w >= 760 && !desk);
  fitScreen();
  if (STAGE && was != desk) rr();
}

function shell() {
  document.body.innerHTML = [
    `<button class="vbtn" data-vw="auto">`,
    `${ic('panel-left')} Sidebar view</button>`,
    `<div class="phone" id="ph">`,
    `<aside class="side" aria-label="Sections">`,
    `<div class="logo">`,
    `<span class="lg">${ic('wallet')}</span>`,
    `<b>Finora</b>`,
    `<span class="demo" style="margin-left:auto">Demo</span>`,
    `</div>`,
    `<button class="btn" data-act="add" style="margin:4px 0 10px">`,
    `${ic('plus')} Add transaction</button>`,
    `<nav>`,
    NAV.map(([l, i, t, s]) =>
      [
        `<button class="sn" data-act="goTab" data-t="${t}" data-s="${s}" data-p="{}">`,
        ic(i),
        `<span>${l}</span>`,
        `</button>`,
      ].join('')
    ).join(''),
    `</nav>`,
    `<div class="sfoot">`,
    `<button class="sn" data-act="viewPhone">`,
    ic('smartphone'),
    `<span>iPhone view</span>`,
    `</button>`,
    `<button class="sn" data-act="lockNow">`,
    ic('lock'),
    `<span>Lock</span>`,
    `</button>`,
    `</div>`,
    `</aside>`,
    `<div class="phone-in">`,
    `<div class="sbar" aria-hidden="true">`,
    `<span id="clk">`,
    `</span>`,
    `<span class="isl">`,
    `</span>`,
    `<span class="r">`,
    `${ic('signal')}${ic('wifi')}${ic('battery-full')}`,
    `</span>`,
    `</div>`,
    `<div class="stage" id="stage">`,
    `</div>\n <nav class="tabbar" aria-label="Main">`,
    TABS.slice(0, 2)
      .map(
        t =>
          `<button class="tab" data-t="${t[0]}" data-act="tab">${ic(t[2])}<span>${t[1]}</span></button>`
      )
      .join(''),
    `<button class="fab" data-act="add" aria-label="Add transaction">${ic('plus')}</button>`,
    TABS.slice(2)
      .map(
        t =>
          `<button class="tab" data-t="${t[0]}" data-act="tab">${ic(t[2])}<span>${t[1]}</span></button>`
      )
      .join(''),
    `</nav>`,
    `<div class="tip" id="tip">`,
    `</div>`,
    `</div>`,
    `</div>`,
  ].join('');
  PH = document.getElementById('ph');
  STAGE = document.getElementById('stage');
  setLayout();
  window.addEventListener('pageshow', () => {
    try {
      setLayout();
    } catch (e) {}
  });
  window.addEventListener('resize', setLayout);
  kbInit();
  addEventListener('pageshow', setLayout);
  addEventListener('orientationchange', () => setTimeout(setLayout, 300));
  [300, 1200, 3000].forEach(t => setTimeout(fitInsets, t));
  document.querySelector('.vbtn').onclick = () => {
    S.set.view = 'auto';
    save();
    setLayout();
  };
  const clk = () => {
    const d = new Date();
    document.getElementById('clk').textContent = d.getHours() + ':' + pad(d.getMinutes());
  };
  clk();
  setInterval(clk, 20000);
  PH.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a || !PH.contains(a)) return;
    if (a.tagName == 'INPUT' && a.type == 'checkbox') {
    } else if (a.tagName == 'SELECT' || a.tagName == 'INPUT') return;
    const f = A[a.dataset.act];
    if (f) {
      f(a.dataset, a, e);
    } else console.warn('no action', a.dataset.act);
  });
  PH.addEventListener('input', e => {
    const a = e.target.closest('[data-in]');
    if (a && I[a.dataset.in]) I[a.dataset.in](a, e);
  });
  PH.addEventListener('change', e => {
    const a = e.target.closest('[data-ch]');
    if (a && I[a.dataset.ch]) I[a.dataset.ch](a, e);
  });
  const tip = document.getElementById('tip');
  const showTip = e => {
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) {
      tip.style.display = 'none';
      return;
    }
    const r = el.getBoundingClientRect();
    const pr = tip.parentElement.getBoundingClientRect();
    tip.textContent = el.dataset.tip;
    tip.style.display = 'block';
    let x = r.left + r.width / 2 - pr.left;
    x = clamp(x, tip.offsetWidth / 2 + 6, pr.width - tip.offsetWidth / 2 - 6);
    tip.style.left = x + 'px';
    tip.style.top = r.top - pr.top - 4 + 'px';
  };
  PH.addEventListener('pointerover', showTip);
  PH.addEventListener('pointerdown', showTip);
  PH.addEventListener('pointerout', e => {
    if (e.target.closest && e.target.closest('[data-tip]') && e.pointerType == 'mouse')
      tip.style.display = 'none';
  });
  PH.addEventListener('scroll', () => (tip.style.display = 'none'), true);
  document.addEventListener('keydown', e => {
    if (e.key == 'Escape') {
      const d = PH.querySelector('.dlg');
      if (d) return;
      if (SHEETS.length) closeSheet();
    }
  });
}

function applyTheme() {
  const t = S.set.theme;
  const r = document.documentElement;
  if (t == 'system') {
    PH.removeAttribute('data-mode');
    r.removeAttribute('data-theme');
  } else {
    PH.dataset.mode = t;
    r.dataset.theme = t;
  }
}

A.tab = d => tab(d.t);

A.back = () => back();

A.go = d => {
  if (SHEETS.length) closeSheet();
  go(d.s, JSON.parse(d.p || '{}'));
};

A.goTab = d => {
  if (SHEETS.length) closeSheet();
  goTab(d.t, d.s == d.t ? undefined : d.s, JSON.parse(d.p || '{}'));
};

A.viewPhone = () => {
  S.set.view = 'phone';
  save();
  setLayout();
  toast('iPhone view · use “Sidebar view” at the top right for the wide layout');
};
