/**
 * Sheets, dialogs and toasts
 *
 * The only modal is sheet(). Also confirm dialogs, toasts with undo and inline form
 * errors.
 */

let openSheets = [];

/** The sheet itself: grab handle, header with Cancel / title / OK, and the body. */
function sheetMarkup(o) {
	return [
		[
			`<div class="sheet ${o.full ? 'full' : ''}" role="dialog" aria-label="${escapeHtml(o.title)}">`,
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
			`<span>${escapeHtml(o.title)}</span>`,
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
	phoneElement.appendChild(ov);
	openSheets.push(ov);
	const sb = ov.querySelector('.sb');
	sb.addEventListener('keydown', numKey);
	sb.addEventListener('input', numIn);
	sb.querySelectorAll('input[type=number]').forEach(numInit);
	const sh2 = ov.querySelector('.sh2');
	sb.addEventListener('scroll', () => sh2.classList.toggle('sc', sb.scrollTop > 2), {
		passive: true,
	});
	ov.addEventListener('click', (event) => {
		if (event.target == ov) dismissSheet(ov);
		const x = event.target.closest('[data-x]');
		if (!x) return;
		if (x.dataset.x === 'cancel') dismissSheet(ov);
		else if (x.dataset.x === 'ok') {
			const ne = numCheck(sb);
			if (ne) {
				showFormError(sb, ne);
				return;
			}
			const r = o.onOk ? o.onOk(sb, ov) : true;
			if (r !== false) closeSheet(ov);
		}
	});
	o.mount && o.mount(sb, ov);
	const f = sb.querySelector('[autofocus]');
	if (f) setTimeout(() => f.focus(), 350);
	return ov;
}

/** Closes a sheet the owner is backing out of, asking first when `overlay.dirty()` says it was changed. */
function dismissSheet(overlay) {
	if (!overlay.dirty || !overlay.dirty()) {
		closeSheet(overlay);
		return;
	}
	confirmDialog(
		'Discard changes?',
		'What you entered will not be saved.',
		'Discard',
		true,
		'Keep editing',
	).then((discard) => discard && closeSheet(overlay));
}

function closeSheet(overlay) {
	overlay = overlay || openSheets[openSheets.length - 1];
	if (!overlay) return;
	openSheets = openSheets.filter((x) => x != overlay);
	const sh = overlay.querySelector('.sheet');
	overlay.style.pointerEvents = 'none'; // a second tap while it slides away must not save twice
	overlay.style.transition = 'opacity .24s ease';
	overlay.style.opacity = '0';
	if (sh) {
		sh.style.transition = 'transform .24s cubic-bezier(.4,0,1,1)';
		sh.style.transform = 'translateY(100%)';
	}
	setTimeout(() => overlay.remove(), 240);
}

function confirmDialog(title, msg, ok = 'OK', danger, cancel = 'Cancel') {
	return new Promise((res) => {
		const d = document.createElement('div');
		d.className = 'dlg';
		d.innerHTML = [
			`<div role="alertdialog">`,
			`<h3>${escapeHtml(title)}</h3>`,
			`<p>${msg}</p>`,
			`<div class="bt">`,
			cancel ? `<button data-r="0">${escapeHtml(cancel)}</button>` : '',
			`<button data-r="1" class="${danger ? 'd' : ''}">`,
			escapeHtml(ok),
			`</button>`,
			`</div>`,
			`</div>`,
		].join('');
		phoneElement.appendChild(d);
		d.addEventListener('click', (event) => {
			const b = event.target.closest('[data-r]');
			if (b) {
				d.remove();
				res(b.dataset.r == '1');
			}
		});
	});
}

let toastTimer = 0;

const TOAST_PLAIN_MS = 2600;
const TOAST_UNDO_MS = 5000;
const TOAST_OFFER_MS = 30000;

/**
 * A short message at the bottom of the screen. With `action` it also has a button (default "Undo").
 * An Undo toast only reacts to its button, so a stray tap cannot undo anything. Any other action
 * (for example "Update now") is offered for longer and the whole toast is the button.
 */
function toast(message, action, icon = 'circle-check', label = 'Undo') {
	phoneElement.querySelectorAll('.toast').forEach((old) => old.remove());
	const element = document.createElement('div');
	element.className = 'toast';
	element.setAttribute('role', 'status');
	const button = action ? `<button>${escapeHtml(label)}</button>` : '';
	element.innerHTML = `${iconSvg(icon)}<span>${escapeHtml(message)}</span>${button}`;
	phoneElement.appendChild(element);
	toastSwipe(element);
	const wholeToastIsButton = action && label !== 'Undo';
	if (action) {
		const run = () => {
			action();
			element.remove();
		};
		if (wholeToastIsButton) {
			element.classList.add('offer');
			element.onclick = run;
		} else {
			element.querySelector('button').onclick = run;
		}
	}
	clearTimeout(toastTimer);
	const duration = !action ? TOAST_PLAIN_MS : wholeToastIsButton ? TOAST_OFFER_MS : TOAST_UNDO_MS;
	toastTimer = setTimeout(() => element.remove(), duration);
}

/** A swipe down or to the side puts the toast away early. */
function toastSwipe(element) {
	let start = null;
	element.addEventListener('pointerdown', (event) => {
		start = { x: event.clientX, y: event.clientY };
	});
	element.addEventListener('pointerup', (event) => {
		if (!start) return;
		const isSwipe = event.clientY - start.y > 24 || Math.abs(event.clientX - start.x) > 60;
		start = null;
		if (isSwipe) element.remove();
	});
}

function fieldValue(root, sel) {
	const e = root.querySelector(sel);
	return e ? e.value.trim() : '';
}

function showFormError(root, msg) {
	const e = root.querySelector('.err');
	if (e) {
		e.textContent = msg;
		e.style.display = msg ? 'block' : 'none';
	}
	return false;
}
