/**
 * Quick actions on the Create button
 *
 * Press and hold the + button for a small menu with the four things added most often: an expense, income,
 * a transfer, or a statement to import. A short tap still opens the Add transaction form.
 */

const QUICK_ACTION_HOLD_MS = 450;
/** Moving the finger further than this (in pixels) while holding means it is a scroll or a swipe, not a hold. */
const QUICK_ACTION_SLOP = 10;
/** The click that ends a hold must not tap whatever the menu put under the finger. */
const QUICK_ACTION_CLICK_GUARD_MS = 500;
/** Only a click this close (in pixels) to where the finger was lifted is the end of the hold. */
const QUICK_ACTION_CLICK_RADIUS = 48;

const QUICK_ACTIONS = [
	['expense', 'arrow-up-right', 'Expense', 'Something you spent'],
	['income', 'briefcase', 'Income', 'Salary, interest or a refund'],
	['transfer', 'arrow-left-right', 'Transfer', 'Between your accounts, or into an investment'],
	['import', 'file-up', 'Import a statement', 'CSV, Excel or PDF from your bank'],
];

const quickHold = { timer: null, x: 0, y: 0, fired: false, guardUntil: 0, upX: 0, upY: 0 };

function quickActionRows() {
	return QUICK_ACTIONS.map(([key, icon, title, hint]) =>
		listItem({
			icon: actionChip(icon),
			t1: title,
			t2: hint,
			act: 'quickAdd',
			ds: `data-q="${key}"`,
			chev: 1,
		}),
	).join('');
}

function openQuickActions() {
	sheet({
		title: 'Quick add',
		ok: 'Done',
		nocancel: true,
		body: `<div class="list">${quickActionRows()}</div>`,
	});
}

actions.quickAdd = (dataset) => {
	closeSheet();
	// Wait for the menu to slide away before the next screen opens
	setTimeout(() => {
		if (dataset.q === 'import') return goToTab('more', 'import');
		txForm({ ...blankTxDraft(), type: dataset.q });
	}, 320);
};

function cancelQuickHold() {
	clearTimeout(quickHold.timer);
	quickHold.timer = null;
}

function onQuickPointerDown(event) {
	if (!event.target.closest || !event.target.closest('.fab')) return;
	quickHold.x = event.clientX;
	quickHold.y = event.clientY;
	quickHold.fired = false;
	cancelQuickHold();
	quickHold.timer = setTimeout(() => {
		quickHold.fired = true;
		openQuickActions();
	}, QUICK_ACTION_HOLD_MS);
}

function onQuickPointerMove(event) {
	if (!quickHold.timer) return;
	const moved = Math.hypot(event.clientX - quickHold.x, event.clientY - quickHold.y);
	if (moved > QUICK_ACTION_SLOP) cancelQuickHold();
}

function onQuickPointerEnd(event) {
	cancelQuickHold();
	if (quickHold.fired) {
		quickHold.guardUntil = Date.now() + QUICK_ACTION_CLICK_GUARD_MS;
		quickHold.upX = event.clientX;
		quickHold.upY = event.clientY;
	}
	quickHold.fired = false;
}

/** Swallows the click that follows a hold, so it neither adds a transaction nor dismisses the new menu. */
function onQuickClickGuard(event) {
	if (Date.now() >= quickHold.guardUntil) return;
	const away = Math.hypot(event.clientX - quickHold.upX, event.clientY - quickHold.upY);
	if (away > QUICK_ACTION_CLICK_RADIUS) return;
	event.stopPropagation();
	event.preventDefault();
}

function initQuickActions() {
	document.addEventListener('pointerdown', onQuickPointerDown);
	document.addEventListener('pointermove', onQuickPointerMove);
	document.addEventListener('pointerup', onQuickPointerEnd);
	document.addEventListener('pointercancel', onQuickPointerEnd);
	document.addEventListener('click', onQuickClickGuard, true);
}
