/**
 * Native feel
 *
 * Haptics, press feedback, pull to refresh and edge-swipe back.
 */

// Native feel: haptics (iOS 17.4+ switch trick, best effort), edge-swipe back, pull to refresh
let HAPT = null;

function haptic() {
  try {
    if (!HAPT || !HAPT.isConnected) {
      const l = document.createElement('label');
      l.className = 'hap';
      l.innerHTML = '<input type="checkbox" switch tabindex="-1" aria-hidden="true">';
      document.body.appendChild(l);
      HAPT = l;
    }
    HAPT.click();
  } catch (e) {}
}

/** Light tap feedback on tab bar, create button, switches, segmented controls and back. */
function hapticOnTap(e) {
  if (e.target.closest && e.target.closest('.tab,.fab,.tg,.seg button,[data-act=back]')) haptic();
}

/**
 * Touch gestures, all sharing the state below:
 *  - sheet drag: pull a sheet's handle/header down to dismiss it
 *  - row swipe: swipe a transaction row left to delete it (with undo)
 *  - edge swipe: swipe from the left edge to go back
 *  - pull to refresh: pull a screen down from the top to re-render it and check for updates
 */
function nativeInit() {
  document.addEventListener('click', hapticOnTap, true);

  const ph = () => document.getElementById('ph');
  let sw = null; // edge swipe (back) in progress
  let pt = null; // pull to refresh in progress
  let shd = null; // sheet drag in progress
  let rw = null; // row swipe in progress
  const busy = () => SHEETS.length || LOCKED || document.querySelector('.dlg,.ob');

  /** A finger went down: decide which gesture (if any) may start. */
  function onTouchStart(e) {
    shd = null;
    rw = null;
    /* a sheet: drag the handle/header (or pull down when scrolled to the top) to dismiss */
    const shEl = e.target.closest && e.target.closest('.sheet');
    if (shEl && e.touches.length == 1 && SHEETS.length) {
      const sb = shEl.querySelector('.sb');
      const t = e.touches[0];
      const head = e.target.closest('.grab,.sh2');
      if (
        (head || (sb && sb.scrollTop <= 0 && !e.target.closest('input,textarea,select,.dlg'))) &&
        !shEl.closest('.dlg')
      ) {
        shd = { y: t.clientY, x: t.clientX, el: shEl, dy: 0, on: false, t: Date.now() };
      }
      sw = pt = null;
      return;
    }
    /* a transaction row: swipe left to delete (with undo) */
    const row = e.target.closest && e.target.closest('.li[data-s=txn]');
    if (row && e.touches.length == 1 && !busy() && !SELM) {
      rw = { x: e.touches[0].clientX, y: e.touches[0].clientY, el: row, dx: 0, on: false };
    }
    if (e.touches.length != 1 || busy()) {
      sw = pt = null;
      return;
    }
    const t = e.touches[0];
    const P = ph();
    if (!P) return;
    const r = P.getBoundingClientRect();
    const st = STK[CUR];
    sw = null;
    pt = null;
    if (t.clientX - r.left <= 22 && st.length > 1 && !document.body.classList.contains('desk')) {
      const el = STAGE.lastElementChild;
      if (el) sw = { x: t.clientX, y: t.clientY, el, dx: 0, on: false, t: Date.now() };
    } else {
      const body = e.target.closest && e.target.closest('.scr .body');
      if (body && body.scrollTop <= 0 && !e.target.closest('input,textarea,select,.cfoc'))
        pt = { y: t.clientY, x: t.clientX, body, dy: 0, on: false };
    }
  }

  /** The finger moved: advance whichever gesture is in progress. */
  function onTouchMove(e) {
    const t = e.touches[0];
    if (shd) {
      const dy = t.clientY - shd.y;
      if (!shd.on) {
        if (dy > 8 && Math.abs(t.clientX - shd.x) < dy) shd.on = true;
        else if (dy < -8) {
          shd = null;
        }
      }
      if (shd && shd.on) {
        shd.dy = Math.max(0, dy);
        shd.el.style.transition = 'none';
        shd.el.style.transform = 'translateY(' + shd.dy + 'px)';
      }
      return;
    }
    if (rw) {
      const dx = t.clientX - rw.x;
      const dy = t.clientY - rw.y;
      if (!rw.on) {
        if (dx < -12 && Math.abs(dy) < Math.abs(dx) * 0.6) {
          rw.on = true;
          rw.el.style.position = 'relative';
          rw.el.style.transition = 'none';
          rw.el.style.zIndex = 2;
          const d = document.createElement('span');
          d.className = 'swd';
          d.innerHTML = ic('trash-2') + 'Delete';
          rw.el.appendChild(d);
          rw.sd = d;
          pt = sw = null;
        } else if (Math.abs(dy) > 10) {
          rw = null;
        }
      }
      if (rw && rw.on) {
        rw.dx = Math.min(0, dx);
        rw.el.style.transform = 'translateX(' + rw.dx + 'px)';
        rw.sd.style.opacity = Math.min(1, -rw.dx / 60);
        rw.el.style.pointerEvents = 'none';
        return;
      }
    }
    if (sw) {
      const dx = t.clientX - sw.x;
      const dy = t.clientY - sw.y;
      if (!sw.on) {
        if (dx > 10 && Math.abs(dy) < dx * 0.7) {
          sw.on = true;
          sw.el.style.transition = 'none';
          sw.el.style.boxShadow = '-10px 0 30px rgba(0,0,0,.18)';
        } else if (Math.abs(dy) > 14) {
          sw = null;
          return;
        }
      }
      if (sw && sw.on) {
        sw.dx = Math.max(0, dx);
        sw.el.style.transform = 'translateX(' + sw.dx + 'px)';
      }
      return;
    }
    if (pt) {
      const dy = t.clientY - pt.y;
      if (!pt.on && dy > 8 && Math.abs(t.clientX - pt.x) < dy && pt.body.scrollTop <= 0)
        pt.on = true;
      if (pt.on) {
        pt.dy = Math.min(dy, 110);
        let el = document.getElementById('ptr');
        if (!el) {
          el = document.createElement('div');
          el.id = 'ptr';
          el.innerHTML = '<span>' + ic('refresh-cw') + '</span>';
          ph().appendChild(el);
          icons();
        }
        el.className = 'on';
        el.style.height = Math.max(0, pt.dy * 0.6) + 'px';
        el.firstChild.style.transform = 'rotate(' + pt.dy * 3 + 'deg)';
      }
    }
  }

  /** The finger lifted or the touch was cancelled: finish or cancel the gesture. */
  function onTouchEnd() {
    if (shd) {
      const s = shd;
      shd = null;
      if (s.on) {
        const go = s.dy > 110 || (s.dy > 40 && Date.now() - s.t < 220);
        s.el.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
        if (go) {
          s.el.style.transform = 'translateY(100%)';
          haptic();
          setTimeout(() => {
            const b = s.el.querySelector('[data-x=cancel]');
            if (b) b.click();
          }, 170);
        } else {
          s.el.style.transform = 'translateY(0)';
          setTimeout(() => {
            s.el.style.transition = '';
            s.el.style.transform = '';
          }, 230);
        }
      }
      return;
    }
    if (rw) {
      const r = rw;
      rw = null;
      if (r.on) {
        const el = r.el;
        el.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
        let id = '';
        try {
          id = JSON.parse(el.dataset.p || '{}').id;
        } catch (e) {}
        const t = S.txns.find(x => x.id == id);
        const go = r.dx < -120 && t && !t.fam;
        if (go) {
          el.style.transform = 'translateX(-110%)';
          haptic();
          setTimeout(() => {
            const i = S.txns.indexOf(t);
            if (i < 0) return;
            S.txns.splice(i, 1);
            audit('Deleted transaction', t.mer + ' ' + t.amt);
            save();
            rr();
            toast('Transaction deleted', () => {
              S.txns.splice(i, 0, t);
              sortTx(S);
              audit('Restored transaction', t.mer);
              save();
              rr();
            });
          }, 170);
        } else {
          if (r.dx < -120 && t && t.fam) toast('Edit this one from Family', null, 'info');
          el.style.transform = 'translateX(0)';
          setTimeout(() => {
            el.style.transition = '';
            el.style.transform = '';
            el.style.pointerEvents = '';
            el.style.zIndex = '';
            r.sd && r.sd.remove();
          }, 210);
        }
      }
    }
    if (sw && sw.on) {
      const w = ph().getBoundingClientRect().width;
      const el = sw.el;
      const go = sw.dx > w * 0.33 || (sw.dx > 40 && Date.now() - sw.t < 260);
      el.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
      if (go) {
        el.style.transform = 'translateX(100%)';
        haptic();
        setTimeout(() => {
          const st = STK[CUR];
          if (st.length > 1) {
            st.pop();
            render('');
          }
        }, 190);
      } else {
        el.style.transform = 'translateX(0)';
        setTimeout(() => {
          el.style.transition = '';
          el.style.boxShadow = '';
          el.style.transform = '';
        }, 210);
      }
    }
    sw = null;
    if (pt) {
      const el = document.getElementById('ptr');
      if (pt.on && el) {
        if (pt.dy >= 70) {
          el.className = 'on spin';
          el.style.height = '46px';
          haptic();
          try {
            navigator.serviceWorker &&
              location.protocol.startsWith('http') &&
              navigator.serviceWorker
                .getRegistration()
                .then(r => r && r.update())
                .catch(() => {});
          } catch (e) {}
          setTimeout(() => {
            rr();
            const x = document.getElementById('ptr');
            x && x.remove();
          }, 520);
        } else {
          el.remove();
        }
      }
      pt = null;
    }
  }

  document.addEventListener('touchstart', onTouchStart, { passive: true });
  document.addEventListener('touchmove', onTouchMove, { passive: true });
  document.addEventListener('touchend', onTouchEnd, { passive: true });
  document.addEventListener('touchcancel', onTouchEnd, { passive: true });
}
