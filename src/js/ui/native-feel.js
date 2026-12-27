/**
 * Native feel
 *
 * Haptics, press feedback, pull to refresh and edge-swipe back.
 */

// Native feel: haptics (iOS 17.4+ switch trick, best effort), edge-swipe back, pull to refresh
let hapticElement = null;

function haptic() {
	if (appState && appState.set.haptics === false) return;
	try {
		if (!hapticElement || !hapticElement.isConnected) {
			const l = document.createElement('label');
			l.className = 'hap';
			l.innerHTML = '<input type="checkbox" switch tabindex="-1" aria-hidden="true">';
			document.body.appendChild(l);
			hapticElement = l;
		}
		hapticElement.click();
	} catch (error) {}
}

const SWIPE_TRAY_PX = 160;
const SWIPE_DELETE_PX = 200;

/** The row whose Edit / Delete buttons are showing, if any. */
let openSwipeRow = null;

/** Light tap feedback on tab bar, create button, switches, segmented controls and back. */
function hapticOnTap(event) {
	if (
		event.target.closest &&
		event.target.closest(
			'.tab,.fab,.tg,.cz .li,.seg button,[data-act=back],.ch [data-act],[data-qc],[data-dq]',
		)
	)
		haptic();
}

/**
 * Touch gestures, all sharing the state below:
 *  - sheet drag: pull a sheet's handle/header down to dismiss it
 *  - row swipe: swipe a transaction row left for Edit / Delete (further deletes, with undo), right to duplicate
 *  - edge swipe: swipe from the left edge to go back
 *  - pull to refresh: pull a screen down from the top to re-render it and check for updates
 * Each gesture is null while idle, or an object describing the one in progress.
 */
const touchGesture = {
	sw: null, // edge swipe (back) in progress
	pt: null, // pull to refresh in progress
	shd: null, // sheet drag in progress
	rw: null, // row swipe in progress
};

function phoneEl() {
	return document.getElementById('ph');
}

function gestureBusy() {
	return openSheets.length || appLocked || document.querySelector('.dlg,.ob');
}

/** A finger went down: decide which gesture (if any) may start. */
function onTouchStart(event) {
	touchGesture.shd = null;
	touchGesture.rw = null;
	if (startSheetDrag(event)) return;
	startRowSwipe(event);
	if (event.touches.length !== 1 || gestureBusy()) {
		touchGesture.sw = touchGesture.pt = null;
		return;
	}
	startEdgeSwipeOrPull(event);
}

/** On a sheet: drag the handle/header (or pull down when scrolled to the top) to dismiss. True if the touch was on a sheet. */
function startSheetDrag(event) {
	const shEl = event.target.closest && event.target.closest('.sheet');
	if (!(shEl && event.touches.length === 1 && openSheets.length)) return false;
	const sb = shEl.querySelector('.sb');
	const t = event.touches[0];
	const head = event.target.closest('.grab,.sh2');
	if (
		(head ||
			(sb && sb.scrollTop <= 0 && !event.target.closest('input,textarea,select,.dlg'))) &&
		!shEl.closest('.dlg')
	) {
		touchGesture.shd = {
			y: t.clientY,
			x: t.clientX,
			el: shEl,
			dy: 0,
			on: false,
			t: Date.now(),
		};
	}
	touchGesture.sw = touchGesture.pt = null;
	return true;
}

/** On a transaction row: a left swipe may start (it deletes the row, with undo). */
function startRowSwipe(event) {
	const row = event.target.closest && event.target.closest('.li[data-s=txn]');
	if (openSwipeRow) {
		if (event.target.closest('.swd')) return; // a tap on Edit or Delete
		closeOpenRow(row === openSwipeRow);
		return;
	}
	if (row && event.touches.length === 1 && !gestureBusy() && !selectMode) {
		touchGesture.rw = {
			x: event.touches[0].clientX,
			y: event.touches[0].clientY,
			el: row,
			dx: 0,
			on: false,
		};
	}
}

/** Puts the opened row back. When the touch is on that row itself, its tap only closes it. */
function closeOpenRow(isSameRow) {
	const row = openSwipeRow;
	openSwipeRow = null;
	if (!row.isConnected) return;
	settleRow(row);
	if (!isSameRow) return;
	row.style.pointerEvents = 'none';
	setTimeout(() => (row.style.pointerEvents = ''), 350);
}

/** Slides a swiped row home and removes the buttons behind it. */
function settleRow(row) {
	row.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
	row.style.transform = 'translateX(0)';
	setTimeout(() => {
		row.querySelectorAll('.swd, .swr').forEach((extra) => extra.remove());
		row.style.transition = '';
		row.style.transform = '';
		row.style.pointerEvents = '';
		row.style.zIndex = '';
	}, 210);
}

/** The transaction a row shows, or undefined. */
function rowTransaction(row) {
	let id = '';
	try {
		id = JSON.parse(row.dataset.p || '{}').id;
	} catch (error) {}
	return appState.txns.find((transaction) => transaction.id == id);
}

/** Adds the buttons that show behind a row while it is dragged: Edit / Delete on the right, Duplicate on the left. */
function addSwipeButtons(row) {
	const transaction = rowTransaction(row);
	const id = transaction ? transaction.id : '';
	const tray = document.createElement('span');
	tray.className = 'swd';
	tray.innerHTML = [
		`<button data-act="swipeEdit" data-id="${id}">${iconSvg('pencil')}Edit</button>`,
		`<button data-act="swipeDelete" data-id="${id}">${iconSvg('trash-2')}Delete</button>`,
	].join('');
	const copy = document.createElement('span');
	copy.className = 'swr';
	copy.innerHTML = iconSvg('copy') + 'Duplicate';
	row.append(tray, copy);
	return tray;
}

/** Near the left edge of a pushed screen: swipe back. Otherwise, at the top of a screen: pull to refresh. */
function startEdgeSwipeOrPull(event) {
	const t = event.touches[0];
	const P = phoneEl();
	if (!P) return;
	const r = P.getBoundingClientRect();
	const st = tabStacks[currentTab];
	touchGesture.sw = null;
	touchGesture.pt = null;
	if (t.clientX - r.left <= 22 && st.length > 1 && !document.body.classList.contains('desk')) {
		const el = stageElement.lastElementChild;
		if (el)
			touchGesture.sw = { x: t.clientX, y: t.clientY, el, dx: 0, on: false, t: Date.now() };
	} else {
		const body = event.target.closest && event.target.closest('.scr .body');
		if (body && body.scrollTop <= 0 && !event.target.closest('input,textarea,select,.cfoc'))
			touchGesture.pt = { y: t.clientY, x: t.clientX, body, dy: 0, on: false };
	}
}

/** The finger moved: advance whichever gesture is in progress. */
function onTouchMove(event) {
	const t = event.touches[0];
	if (touchGesture.shd) {
		moveSheetDrag(t);
		return;
	}
	if (touchGesture.rw && moveRowSwipe(t)) return;
	if (touchGesture.sw) {
		moveEdgeSwipe(t);
		return;
	}
	if (touchGesture.pt) movePull(t);
}

function moveSheetDrag(t) {
	const shd = touchGesture.shd;
	const dy = t.clientY - shd.y;
	if (!shd.on) {
		if (dy > 8 && Math.abs(t.clientX - shd.x) < dy) shd.on = true;
		else if (dy < -8) {
			touchGesture.shd = null;
		}
	}
	if (touchGesture.shd && touchGesture.shd.on) {
		shd.dy = Math.max(0, dy);
		shd.el.style.transition = 'none';
		shd.el.style.transform = 'translateY(' + shd.dy + 'px)';
	}
}

/** Moves the row with the finger and reveals the Delete label. True once the swipe is active. */
function moveRowSwipe(t) {
	const rw = touchGesture.rw;
	const dx = t.clientX - rw.x;
	const dy = t.clientY - rw.y;
	if (!rw.on) {
		// a swipe to the right starts away from the left edge, which belongs to "back"
		const isAcross =
			dx < -12 || (dx > 12 && rw.x - phoneEl().getBoundingClientRect().left > 36);
		if (isAcross && Math.abs(dy) < Math.abs(dx) * 0.6) {
			rw.on = true;
			rw.el.style.position = 'relative';
			rw.el.style.transition = 'none';
			rw.el.style.zIndex = 2;
			rw.sd = addSwipeButtons(rw.el);
			touchGesture.pt = touchGesture.sw = null;
		} else if (Math.abs(dy) > 10) {
			touchGesture.rw = null;
		}
	}
	if (touchGesture.rw && touchGesture.rw.on) {
		rw.dx = dx;
		rw.el.style.transform = 'translateX(' + rw.dx + 'px)';
		rw.sd.classList.toggle('full', dx < -SWIPE_DELETE_PX);
		rw.el.style.pointerEvents = 'none';
		return true;
	}
	return false;
}

function moveEdgeSwipe(t) {
	const sw = touchGesture.sw;
	const dx = t.clientX - sw.x;
	const dy = t.clientY - sw.y;
	if (!sw.on) {
		if (dx > 10 && Math.abs(dy) < dx * 0.7) {
			sw.on = true;
			sw.el.style.transition = 'none';
			sw.el.style.boxShadow = '-10px 0 30px rgba(0,0,0,.18)';
		} else if (Math.abs(dy) > 14) {
			touchGesture.sw = null;
			return;
		}
	}
	if (touchGesture.sw && touchGesture.sw.on) {
		sw.dx = Math.max(0, dx);
		sw.el.style.transform = 'translateX(' + sw.dx + 'px)';
	}
}

/** Shows and stretches the refresh indicator at the top while the screen is pulled down. */
function movePull(t) {
	const pt = touchGesture.pt;
	const dy = t.clientY - pt.y;
	if (!pt.on && dy > 8 && Math.abs(t.clientX - pt.x) < dy && pt.body.scrollTop <= 0) pt.on = true;
	if (pt.on) {
		pt.dy = Math.min(dy, 110);
		let el = document.getElementById('ptr');
		if (!el) {
			el = document.createElement('div');
			el.id = 'ptr';
			el.innerHTML = '<span>' + iconSvg('refresh-cw') + '</span>';
			phoneEl().appendChild(el);
		}
		el.className = 'on';
		el.style.height = Math.max(0, pt.dy * 0.6) + 'px';
		el.firstChild.style.transform = 'rotate(' + pt.dy * 3 + 'deg)';
	}
}

/** The finger lifted or the touch was cancelled: finish or cancel the gesture. */
function onTouchEnd() {
	if (touchGesture.shd) {
		endSheetDrag();
		return;
	}
	if (touchGesture.rw) endRowSwipe();
	if (touchGesture.sw && touchGesture.sw.on) endEdgeSwipe();
	touchGesture.sw = null;
	if (touchGesture.pt) endPull();
}

/** Closes the sheet if it was dragged far or fast enough, otherwise springs it back. */
function endSheetDrag() {
	const s = touchGesture.shd;
	touchGesture.shd = null;
	if (!s.on) return;
	const go = s.dy > 110 || (s.dy > 40 && Date.now() - s.t < 220);
	s.el.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
	// a changed form springs back and asks, instead of leaving the screen first
	const overlay = s.el.closest('.ov');
	const asks = go && overlay && overlay.dirty && overlay.dirty();
	if (asks) dismissSheet(overlay);
	if (go && !asks) {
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

/** What a finished row swipe does: open the buttons, delete, duplicate or spring back. */
function endRowSwipe() {
	const r = touchGesture.rw;
	touchGesture.rw = null;
	if (!r.on) return;
	const el = r.el;
	const transaction = rowTransaction(el);
	el.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
	const isWide = Math.abs(r.dx) > SWIPE_TRAY_PX / 2;
	if (!transaction || !isWide) {
		settleRow(el);
		return;
	}
	if (transaction.fam) {
		toast('Edit this one from Family', null, 'info');
		settleRow(el);
		return;
	}
	if (r.dx > 0) {
		haptic();
		settleRow(el);
		actions.dupTx({ id: transaction.id });
		return;
	}
	if (r.dx < -SWIPE_DELETE_PX) {
		el.style.transform = 'translateX(-110%)';
		haptic();
		setTimeout(() => deleteSwipedTransaction(transaction), 170);
		return;
	}
	el.style.transform = 'translateX(-' + SWIPE_TRAY_PX + 'px)';
	el.style.pointerEvents = '';
	openSwipeRow = el;
}

actions.swipeEdit = (dataset) => {
	if (openSwipeRow) closeOpenRow(false);
	actions.edit(dataset);
};

actions.swipeDelete = (dataset) => {
	openSwipeRow = null;
	const transaction = appState.txns.find((x) => x.id == dataset.id);
	if (!transaction) return;
	haptic();
	deleteSwipedTransaction(transaction);
};

/** Removes a transaction after a swipe and offers Undo. */
function deleteSwipedTransaction(t) {
	const i = appState.txns.indexOf(t);
	if (i < 0) return;
	appState.txns.splice(i, 1);
	logAudit('Deleted transaction', t.mer + ' ' + t.amt);
	saveState();
	rerender();
	toast('Transaction deleted', () => {
		appState.txns.splice(i, 0, t);
		sortTransactions(appState);
		logAudit('Restored transaction', t.mer);
		saveState();
		rerender();
	});
}

/** Goes back one screen if the edge swipe went far or fast enough, otherwise springs the screen back. */
function endEdgeSwipe() {
	const sw = touchGesture.sw;
	const w = phoneEl().getBoundingClientRect().width;
	const el = sw.el;
	const go = sw.dx > w * 0.33 || (sw.dx > 40 && Date.now() - sw.t < 260);
	el.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
	if (go) {
		el.style.transform = 'translateX(100%)';
		haptic();
		setTimeout(() => {
			const st = tabStacks[currentTab];
			if (st.length > 1) {
				st.pop();
				renderScreen('');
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

/** Refreshes the screen (and checks for an app update) if pulled far enough, otherwise removes the indicator. */
function endPull() {
	const pt = touchGesture.pt;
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
						.then((r) => r && r.update())
						.catch(() => {});
			} catch (error) {}
			setTimeout(() => {
				rerender();
				const x = document.getElementById('ptr');
				x && x.remove();
			}, 520);
		} else {
			el.remove();
		}
	}
	touchGesture.pt = null;
}

function nativeInit() {
	document.addEventListener('click', hapticOnTap, true);
	document.addEventListener('touchstart', onTouchStart, { passive: true });
	document.addEventListener('touchmove', onTouchMove, { passive: true });
	document.addEventListener('touchend', onTouchEnd, { passive: true });
	document.addEventListener('touchcancel', onTouchEnd, { passive: true });
}
