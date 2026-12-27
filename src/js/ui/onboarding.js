/**
 * Onboarding
 *
 * The two welcome steps on a first launch: what Finora is, then an optional monthly budget.
 */

/** The icon tile, heading and text at the top of a step. */
function onboardingIntro(icon, title, text) {
	return [
		`<div class="art"><div class="obmark">${iconSvg(icon, '')}</div></div>`,
		`<h1 class="lt" style="text-align:center">${title}</h1>`,
		`<p class="sub obtext">${text}</p>`,
	].join('');
}

/** Progress dots and the main and secondary buttons. */
function onboardingButtons(step, main, other) {
	const dots = [0, 1].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
	return [
		`<div class="steps" style="width:52px;margin:0 auto 18px">${dots}</div>`,
		`<button class="btn" id="obn">${main}</button>`,
		`<button class="btn plain" id="obs" style="margin-top:8px;background:none">${other}</button>`,
	].join('');
}

const ONBOARDING_STEPS = [
	() =>
		[
			onboardingIntro(
				'wallet',
				'Welcome to Finora',
				'Your salary, spending, investments and loans in one private place. No account and no sign-up: everything stays on this device, and removing the app deletes it, so back up now and then.',
			),
			'<div class="list"><div class="li"><div class="mid"><div class="t1">Currency</div></div><div class="rt">₹ Indian rupee</div></div></div>',
			onboardingButtons(0, 'Continue', 'Skip'),
		].join(''),
	() =>
		[
			onboardingIntro(
				'gauge',
				'A monthly budget?',
				'Optional. Home shows how you are pacing against it, and you can change it any time.',
			),
			'<input class="amtin num" id="obb" type="number" inputmode="numeric" min="0" step="1" placeholder="₹0" aria-label="Monthly budget">',
			onboardingButtons(1, 'Get started', 'Skip for now'),
		].join(''),
];

function onboard() {
	let step = 0;
	const d = document.createElement('div');
	d.className = 'ob';
	phoneElement.appendChild(d);
	const finish = (budget) => {
		appState.set.onboarded = true;
		appState.set.seenLook = true;
		if (budget >= 1) appState.set.monthBudget = Math.round(budget);
		saveState();
		d.remove();
		rerender();
		setTimeout(backupNudge, 700);
	};
	const draw = () => {
		d.innerHTML = ONBOARDING_STEPS[step]();
		d.querySelector('#obn').onclick = () => {
			if (step === 0) {
				step = 1;
				draw();
			} else finish(parseFloat(d.querySelector('#obb').value) || 0);
		};
		d.querySelector('#obs').onclick = () => finish(0);
	};
	draw();
}
