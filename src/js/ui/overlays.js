/**
 * Sheets, dialogs and toasts
 *
 * The only modal is sheet(). Also confirm dialogs, toasts with undo and inline form
 * errors.
 */

let SHEETS = [];

/** The sheet itself: grab handle, header with Cancel / title / OK, and the body. */
function sheetMarkup(o) {
  return [
    [
      `<div class="sheet ${o.full ? 'full' : ''}" role="dialog" aria-label="${esc(o.title)}">`,
      `<div class="grab">`,
      `</div>`,
    ].join(''),
    [
      `<div class="sh2">`,
      `<button class="lnk" data-x="cancel" ${o.nocancel ? 'style="visibility:hidden"' : ''}>`,
      `${o.cancel || 'Cancel'}`,
      `</button>`,
    ].join(''),
    [
      `<span>${esc(o.title)}</span>`,
      `<button class="lnk b" data-x="ok" ${o.ok ? '' : 'style="visibility:hidden"'}>`,
      `${o.ok || 'Done'}`,
      `</button>`,
      `</div>`,
    ].join(''),
    `<div class="sb">${o.body}</div></div>`,
  ].join('');
}

function sheet(o) {
  const ov = document.createElement('div');
  ov.className = 'ov';
  ov.innerHTML = sheetMarkup(o);
  PH.appendChild(ov);
  SHEETS.push(ov);
  const sb = ov.querySelector('.sb');
  sb.addEventListener('keydown', numKey);
  sb.addEventListener('input', numIn);
  sb.querySelectorAll('input[type=number]').forEach(numInit);
  const sh2 = ov.querySelector('.sh2');
  sb.addEventListener('scroll', () => sh2.classList.toggle('sc', sb.scrollTop > 2), {
    passive: true,
  });
  ov.addEventListener('click', e => {
    if (e.target == ov) closeSheet(ov);
    const x = e.target.closest('[data-x]');
    if (!x) return;
    if (x.dataset.x == 'cancel') closeSheet(ov);
    else if (x.dataset.x == 'ok') {
      const ne = numCheck(sb);
      if (ne) {
        ferr(sb, ne);
        return;
      }
      const r = o.onOk ? o.onOk(sb, ov) : true;
      if (r !== false) closeSheet(ov);
    }
  });
  o.mount && o.mount(sb, ov);
  icons();
  const f = sb.querySelector('[autofocus]');
  if (f) setTimeout(() => f.focus(), 350);
  return ov;
}

function closeSheet(ov) {
  ov = ov || SHEETS[SHEETS.length - 1];
  if (!ov) return;
  SHEETS = SHEETS.filter(x => x != ov);
  const sh = ov.querySelector('.sheet');
  ov.style.transition = 'opacity .24s ease';
  ov.style.opacity = '0';
  if (sh) {
    sh.style.transition = 'transform .24s cubic-bezier(.4,0,1,1)';
    sh.style.transform = 'translateY(100%)';
  }
  setTimeout(() => ov.remove(), 240);
}

function ask(title, msg, ok = 'OK', danger, cancel = 'Cancel') {
  return new Promise(res => {
    const d = document.createElement('div');
    d.className = 'dlg';
    d.innerHTML = [
      `<div role="alertdialog">`,
      `<h3>${esc(title)}</h3>`,
      `<p>${msg}</p>`,
      `<div class="bt">`,
      cancel ? `<button data-r="0">${esc(cancel)}</button>` : '',
      `<button data-r="1" class="${danger ? 'd' : ''}">`,
      esc(ok),
      `</button>`,
      `</div>`,
      `</div>`,
    ].join('');
    PH.appendChild(d);
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-r]');
      if (b) {
        d.remove();
        res(b.dataset.r == '1');
      }
    });
  });
}

let TT = 0;

function toast(msg, undo, icn = 'circle-check', label = 'Undo') {
  PH.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.innerHTML = `${ic(icn)}<span>${esc(msg)}</span>${undo ? '<button>' + esc(label) + '</button>' : ''}`;
  PH.appendChild(t);
  icons();
  if (undo)
    t.querySelector('button').onclick = () => {
      undo();
      t.remove();
    };
  clearTimeout(TT);
  TT = setTimeout(() => t.remove(), undo ? (label == 'Undo' ? 5000 : 12000) : 2600);
}

function fv(root, sel) {
  const e = root.querySelector(sel);
  return e ? e.value.trim() : '';
}

function ferr(root, msg) {
  const e = root.querySelector('.err');
  if (e) {
    e.textContent = msg;
    e.style.display = msg ? 'block' : 'none';
  }
  return false;
}
