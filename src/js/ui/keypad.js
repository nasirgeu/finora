/**
 * Amount keypad
 *
 * A number pad docked under the transaction sheet on touch screens: whole rupees, no system keyboard.
 * It writes into the same amount field the form reads, so validation and previews work as before.
 */

const KEYPAD_MAX_DIGITS = 9;
const KEYPAD_CLEAR_MS = 500;
const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'];

/** True on phones and tablets; a desktop keeps typing on its own keyboard. */
function usesKeypad() {
	return matchMedia('(pointer: coarse)').matches;
}

/** The amount after a key press: at most nine digits and no leading zero. */
function keypadValue(value, key) {
	if (key === 'del') return value.slice(0, -1);
	const next = (value + key).replace(/^0+/, '');
	return next.length > KEYPAD_MAX_DIGITS ? value : next;
}

function keypadMarkup() {
	const keys = KEYPAD_KEYS.map((key) =>
		key === 'del'
			? '<button type="button" data-n="del" aria-label="Delete. Hold to clear">⌫</button>'
			: `<button type="button" data-n="${key}">${key}</button>`,
	).join('');
	return [
		'<div class="kpbar"><button type="button" class="lnk" data-n="done">Done</button></div>',
		`<div class="kpkeys">${keys}</div>`,
	].join('');
}

/** Puts the pad under the sheet. It shows while the amount is in use and hides for any other field. */
function attachKeypad(sheetElement, sheetBody, field) {
	if (!usesKeypad()) return;
	field.setAttribute('inputmode', 'none');
	const pad = document.createElement('div');
	pad.className = 'kpad';
	pad.setAttribute('role', 'group');
	pad.setAttribute('aria-label', 'Amount keypad');
	pad.innerHTML = keypadMarkup();
	sheetElement.appendChild(pad);
	const write = (value) => {
		field.value = value;
		field.dispatchEvent(new Event('input', { bubbles: true }));
	};
	let hold = 0;
	const release = () => clearTimeout(hold);
	pad.addEventListener('pointerdown', (event) => {
		const key = event.target.closest('[data-n]');
		if (!key) return;
		event.preventDefault(); // the amount field keeps the focus
		if (key.dataset.n !== 'del') return;
		hold = setTimeout(() => {
			write('');
			haptic();
		}, KEYPAD_CLEAR_MS);
	});
	['pointerup', 'pointerleave', 'pointercancel'].forEach((type) =>
		pad.addEventListener(type, release),
	);
	pad.addEventListener('click', (event) => {
		const key = event.target.closest('[data-n]');
		if (!key) return;
		if (key.dataset.n === 'done') {
			pad.hidden = true;
			return;
		}
		haptic();
		write(keypadValue(field.value, key.dataset.n));
	});
	sheetBody.addEventListener('focusin', (event) => {
		if (event.target === field) pad.hidden = false;
		else if (event.target.matches('input, textarea, select')) pad.hidden = true;
	});
	field.addEventListener('click', () => (pad.hidden = false));
}
