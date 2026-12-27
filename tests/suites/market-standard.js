// market-standard.js — Transactions filters, add-transaction shortcuts and automatic reminders
const { chromium } = require('playwright');
let fail = 0;
const ok = (condition, message) => {
	if (!condition) fail++;
	console.log(condition ? 'ok  ' : 'FAIL', message);
};

/** Local date as 'YYYY-MM-DD'. */
const iso = (d) =>
	d.getFullYear() +
	'-' +
	String(d.getMonth() + 1).padStart(2, '0') +
	'-' +
	String(d.getDate()).padStart(2, '0');

(async () => {
	const browser = await chromium.launch();
	const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('file://' + process.cwd() + '/index.html#demo');
	await page.waitForTimeout(500);
	for (let i = 0; i < 3; i++) {
		await page.click('#obn');
		await page.waitForTimeout(60);
	}
	await page.waitForTimeout(800);
	await page.evaluate(() =>
		document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e)),
	);

	const now = new Date();
	const lastMonthFrom = iso(new Date(now.getFullYear(), now.getMonth() - 1, 1));
	const lastMonthTo = iso(new Date(now.getFullYear(), now.getMonth(), 0));
	const shown = () =>
		page.evaluate(() => {
			const m = document.querySelector('#txl').textContent.match(/([\d,]+) transaction/);
			return m ? +m[1].replace(/,/g, '') : -1;
		});
	const openList = async () => {
		await page.evaluate(() => {
			document.querySelectorAll('.ov,.dlg').forEach((e) => e.parentNode.removeChild(e));
			FIN.goToTab('txns', 'txns', {});
		});
		await page.waitForTimeout(300);
	};

	// ---------- Filters ----------
	await openList();
	const total = await page.evaluate(() => FIN.state().txns.length);
	ok((await shown()) === total, 'list starts unfiltered (' + total + ')');

	await page.evaluate(() => FIN.actions.txfilt());
	await page.waitForTimeout(300);
	await page.click('[data-rng]:has-text("Last month")');
	await page.fill('#fmin', '500');
	await page.waitForTimeout(150);
	const expectedRange = await page.evaluate(
		([from, to]) =>
			FIN.state().txns.filter((t) => t.date >= from && t.date <= to && t.amt >= 500).length,
		[lastMonthFrom, lastMonthTo],
	);
	ok(
		(await page.inputValue('#ff')) === lastMonthFrom &&
			(await page.inputValue('#ft')) === lastMonthTo,
		'Last month fills the two dates (' + lastMonthFrom + ' to ' + lastMonthTo + ')',
	);
	ok(
		(await page.textContent('.ov [data-x=ok]')) ===
			'Show ' + expectedRange.toLocaleString('en-IN'),
		'the button shows the live number of results (' + expectedRange + ')',
	);
	ok(
		await page.evaluate(
			() => document.querySelector('[data-rng].on').textContent === 'Last month',
		),
		'the chosen date shortcut is highlighted',
	);
	await page.click('.ov [data-x=ok]');
	await page.waitForTimeout(300);
	ok((await shown()) === expectedRange, 'applying shows exactly those transactions');
	const chips = await page.evaluate(() =>
		[...document.querySelectorAll('[data-act="txrm"]')].map((c) => c.textContent.trim()),
	);
	ok(
		chips.includes('Last month') && chips.some((c) => /^Over ₹500/.test(c)),
		'each applied filter shows as a removable chip: ' + chips.join(' | '),
	);
	ok(
		await page.evaluate(() =>
			/Filters\s*·\s*2/.test(document.querySelector('[data-act="txfilt"]').textContent),
		),
		'the Filters button counts the date range and the amount range',
	);

	await page.click('[data-act="txrm"][data-k="amount"]');
	await page.waitForTimeout(250);
	const expectedDateOnly = await page.evaluate(
		([from, to]) => FIN.state().txns.filter((t) => t.date >= from && t.date <= to).length,
		[lastMonthFrom, lastMonthTo],
	);
	ok((await shown()) === expectedDateOnly, 'removing the amount chip keeps the date filter');
	await page.click('[data-act="txclrall"]');
	await page.waitForTimeout(250);
	ok(
		(await shown()) === total && (await page.$$('[data-act="txrm"]')).length === 0,
		'Clear all brings every transaction back and removes the chips',
	);

	// Account filter also matches the account a transfer goes to
	const target = await page.evaluate(() => {
		const to = FIN.state().txns.find((t) => t.to && !String(t.to).includes(':'));
		return to ? to.to : null;
	});
	if (target) {
		const expectedAccount = await page.evaluate(
			(id) => FIN.state().txns.filter((t) => t.acct === id || t.to === id).length,
			target,
		);
		const accountOnly = await page.evaluate(
			(id) => FIN.state().txns.filter((t) => t.acct === id).length,
			target,
		);
		await page.evaluate(() => FIN.actions.txfilt());
		await page.waitForTimeout(250);
		await page.click(`[data-fk="accts"][data-fv="${target}"]`);
		await page.click('.ov [data-x=ok]');
		await page.waitForTimeout(250);
		ok(
			(await shown()) === expectedAccount && expectedAccount > accountOnly,
			'an account filter includes transfers into it (' +
				accountOnly +
				' + ' +
				(expectedAccount - accountOnly) +
				')',
		);
		await page.click('[data-act="txclrall"]');
		await page.waitForTimeout(200);
	} else ok(false, 'demo data has a transfer to an account');

	// Tags
	await page.evaluate(() => {
		FIN.state().txns[0].tags = ['zztag'];
		FIN.state().txns[1].tags = ['zztag', 'other'];
	});
	await openList();
	await page.evaluate(() => FIN.actions.txfilt());
	await page.waitForTimeout(250);
	ok(
		(await page.$('[data-fk="tags"][data-fv="zztag"]')) !== null,
		'tags used on transactions appear as filter chips',
	);
	await page.click('[data-fk="tags"][data-fv="zztag"]');
	ok(
		(await page.textContent('.ov [data-x=ok]')) === 'Show 2',
		'the tag filter counts matching transactions',
	);
	await page.click('.ov [data-x=ok]');
	await page.waitForTimeout(250);
	ok((await shown()) === 2, 'applying the tag shows both');
	await page.click('[data-act="txclrall"]');
	await page.waitForTimeout(200);

	// A dismissed sheet changes nothing; a wrong range is refused; Reset clears
	await page.evaluate(() => FIN.actions.txfilt());
	await page.waitForTimeout(250);
	await page.click('[data-fk="cats"]:has-text("Shopping")');
	await page.evaluate(() =>
		document.querySelectorAll('.ov').forEach((e) => e.parentNode.removeChild(e)),
	);
	await openList();
	ok(
		(await shown()) === total && (await page.$$('[data-act="txrm"]')).length === 0,
		'closing the sheet without Show leaves the list as it was',
	);
	await page.evaluate(() => FIN.actions.txfilt());
	await page.waitForTimeout(250);
	await page.fill('#fmin', '900');
	await page.fill('#fmax', '100');
	await page.click('.ov [data-x=ok]');
	await page.waitForTimeout(200);
	ok(
		(await page.$('.ov')) !== null && /minimum/i.test(await page.textContent('.ov .err')),
		'a minimum above the maximum is refused inline and the sheet stays open',
	);
	await page.fill('#fmax', '');
	await page.fill('#ff', '2026-12-31');
	await page.fill('#ft', '2026-01-01');
	await page.click('.ov [data-x=ok]');
	await page.waitForTimeout(200);
	ok(
		/start date/i.test(await page.textContent('.ov .err')),
		'a start date after the end date is refused too',
	);
	await page.fill('#ft', '');
	await page.fill('#ff', '');
	await page.fill('#fmin', '');
	await page.click('[data-fk="cats"]:has-text("Shopping")');
	await page.click('.ov [data-x=ok]');
	await page.waitForTimeout(250);
	const expectedShopping = await page.evaluate(
		() => FIN.state().txns.filter((t) => FIN.mainCategoryOfTx(t) === 'Shopping').length,
	);
	ok(
		(await shown()) === expectedShopping,
		'category filter matches the category (' + expectedShopping + ')',
	);
	await page.evaluate(() => FIN.actions.txfilt());
	await page.waitForTimeout(250);
	await page.click('.ov [data-x=cancel]');
	await page.waitForTimeout(250);
	ok(
		(await shown()) === total && (await page.$$('[data-act="txrm"]')).length === 0,
		'Reset in the sheet takes every filter off',
	);

	// ---------- Add transaction ----------
	await openList();
	await page.evaluate(() => FIN.actions.add());
	await page.waitForTimeout(350);
	const quick = await page.evaluate(() =>
		[...document.querySelectorAll('#fcqw [data-qc]')].map((c) => c.textContent),
	);
	ok(
		quick.length >= 1 && quick.length <= 6,
		'most used categories are offered as quick chips: ' + quick.join(', '),
	);
	const pick = quick[quick.length - 1];
	await page.click(`#fcqw [data-qc="${pick.replace(/"/g, '&quot;')}"]`);
	ok(
		(await page.inputValue('#fc')) === pick &&
			(await page.evaluate(() => document.querySelector('#fcqw .on').textContent)) === pick,
		'tapping a quick category picks it (' + pick + ')',
	);
	const yesterday = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
	await page.click('#fdq [data-dq]:has-text("Yesterday")');
	ok((await page.inputValue('#fd')) === yesterday, 'Yesterday sets the date to ' + yesterday);
	await page.click('#fdq [data-dq]:has-text("Today")');
	ok((await page.inputValue('#fd')) === iso(now), 'Today sets it back');
	await page.fill('#fa', '125000');
	ok(
		(await page.textContent('#fap')) === '₹1,25,000',
		'the amount is repeated in Indian grouping',
	);
	await page.fill('#fa', '420');
	ok((await page.textContent('#fap')) === '', 'small amounts are not repeated');

	// a category picked by hand is not overridden by autofill; a fresh form is filled completely
	await page.fill('#fm', 'Zz something');
	await page.dispatchEvent('#fm', 'change');
	ok(
		(await page.inputValue('#fc')) === pick,
		'a hand-picked category is kept when the title changes',
	);
	await page.evaluate(() =>
		document.querySelectorAll('.ov').forEach((e) => e.parentNode.removeChild(e)),
	);
	await page.evaluate(() => FIN.actions.add());
	await page.waitForTimeout(300);

	const known = await page.evaluate(() => {
		const t = FIN.state().txns.find((x) => x.type === 'expense' && x.mer && x.amt > 0);
		return { mer: t.mer, amt: t.amt, acct: t.acct, cat: FIN.mainCategoryOfTx(t) };
	});
	await page.fill('#fa', '');
	await page.fill('#fm', known.mer);
	await page.dispatchEvent('#fm', 'change');
	const latest = await page.evaluate((mer) => {
		const t = FIN.state().txns.find(
			(x) =>
				x.type === 'expense' &&
				x.mer.toLowerCase().replace(/[^a-z0-9]/g, '') ===
					mer.toLowerCase().replace(/[^a-z0-9]/g, ''),
		);
		return { amt: t.amt, acct: t.acct, cat: FIN.mainCategoryOfTx(t) };
	}, known.mer);
	ok(
		(await page.inputValue('#fa')) === String(latest.amt) &&
			(await page.inputValue('#fac')) === latest.acct &&
			(await page.inputValue('#fc')) === latest.cat,
		'a title used before fills amount, account and category from its last entry',
	);
	await page.fill('#fa', '77');
	await page.fill('#fm', known.mer + ' ');
	await page.dispatchEvent('#fm', 'change');
	ok((await page.inputValue('#fa')) === '77', 'an amount you typed is never overwritten');

	const countBefore = await page.evaluate(() => FIN.state().txns.length);
	await page.fill('#fm', 'Zz market test one');
	await page.fill('#fa', '321');
	await page.click('#fsm');
	await page.waitForTimeout(400);
	const afterAnother = await page.evaluate(() => ({
		open: !!document.querySelector('.ov #fa'),
		amount: document.querySelector('#fa') && document.querySelector('#fa').value,
		title: document.querySelector('#fm') && document.querySelector('#fm').value,
		count: FIN.state().txns.length,
		saved: FIN.state().txns.find((t) => t.mer === 'Zz market test one'),
	}));
	ok(
		afterAnother.count === countBefore + 1 &&
			afterAnother.saved &&
			afterAnother.saved.amt === 321,
		'Save & add another saves the entry',
	);
	ok(
		afterAnother.open && afterAnother.amount === '' && afterAnother.title === '',
		'and leaves a cleared form open',
	);
	await page.click('#fsm');
	await page.waitForTimeout(200);
	ok(
		(await page.evaluate(() => FIN.state().txns.length)) === countBefore + 1 &&
			/amount/i.test(await page.textContent('.ov .err')),
		'an empty form is not saved and shows the error',
	);
	await page.fill('#fm', 'Zz market test two');
	await page.fill('#fa', '654');
	await page.click('.ov [data-x=ok]');
	await page.waitForTimeout(400);
	ok(
		(await page.evaluate(() => FIN.state().txns.length)) === countBefore + 2 &&
			!(await page.evaluate(() => !!document.querySelector('.ov #fa'))),
		'the normal Save still saves once and closes the form',
	);
	await page.evaluate(() => FIN.actions.edit({ id: FIN.state().txns[0].id }));
	await page.waitForTimeout(300);
	ok(
		(await page.$('#fsm')) === null && (await page.$('#fcqw')) !== null,
		'editing has no Save & add another button',
	);
	await page.evaluate(() =>
		document.querySelectorAll('.ov').forEach((e) => e.parentNode.removeChild(e)),
	);

	// ---------- Added for you ----------
	const salaryDays = () =>
		page.evaluate(() => {
			const from = new Date().toISOString().slice(0, 10);
			const to = new Date(Date.now() + 70 * 86400000).toISOString().slice(0, 10);
			return FIN.calc
				.upcoming(from, to)
				.filter((e) => e.kind === 'Salary')
				.map((e) => +e.d.slice(8));
		});
	const usual = await page.evaluate(() => FIN.calc.usualSalaryDay());
	ok(
		usual > 0 && (await salaryDays()).length > 0,
		'the salary reminder follows the usual credit day (' + usual + ')',
	);
	ok(
		(await salaryDays()).every((d) => d === usual),
		'every month shows it on that day',
	);
	await page.evaluate(() => {
		FIN.state().set.salaryDay = 5;
	});
	ok(
		(await page.evaluate(() => FIN.calc.salaryExpectedDay())) === 5 &&
			(await salaryDays()).every((d) => d === 5),
		'a day you choose wins (the 5th)',
	);
	await page.evaluate(() => {
		FIN.state().set.salaryDay = 0;
	});
	ok((await salaryDays()).length === 0, 'turning it off removes the reminder');
	await page.evaluate(() => {
		delete FIN.state().set.salaryDay;
	});
	ok(
		(await salaryDays()).every((d) => d === usual) && (await salaryDays()).length > 0,
		'and removing the choice follows the credits again',
	);
	await page.evaluate(() => {
		FIN.state().txns = FIN.state().txns.filter(
			(t) =>
				!(
					t.type === 'income' &&
					(t.cat === 'Salary' || t.sal || /\bsalary\b/i.test(t.mer || ''))
				),
		);
	});
	ok(
		(await page.evaluate(() => FIN.calc.usualSalaryDay())) === 0 &&
			(await salaryDays()).length === 0,
		'with no salary credits there is nothing to guess, so no reminder',
	);

	await page.evaluate(() => FIN.goToTab('more', 'reminders', {}));
	await page.waitForTimeout(300);
	ok(
		await page.evaluate(() =>
			/Added for you/.test(document.querySelector('.scr:last-child').textContent),
		),
		'Reminders lists the ones Finora adds so they can be changed',
	);
	await page.evaluate(() => FIN.actions.editSalRem());
	await page.waitForTimeout(300);
	await page.selectOption('#srd', '12');
	await page.click('.ov [data-x=ok]');
	await page.waitForTimeout(250);
	ok(
		(await page.evaluate(() => FIN.state().set.salaryDay)) === 12 &&
			(await salaryDays()).every((d) => d === 12),
		'the salary day sheet saves the chosen day',
	);

	const marchEvents = () =>
		page.evaluate(() => {
			const from = new Date().toISOString().slice(0, 10);
			const to = new Date(Date.now() + 400 * 86400000).toISOString().slice(0, 10);
			return FIN.calc.upcoming(from, to).filter((e) => e.kind === 'PPF').length;
		});
	ok(
		(await page.evaluate(() => FIN.calc.ppfInUse())) && (await marchEvents()) > 0,
		'PPF deadline shows when you have PPF',
	);
	await page.evaluate(() => {
		FIN.state().set.ppfRem = false;
	});
	ok((await marchEvents()) === 0, 'and can be switched off');
	await page.evaluate(() => {
		const s = FIN.state();
		delete s.set.ppfRem;
		s.ppf = { ...s.ppf, bal0: 0, manual: null };
		s.txns = s.txns.filter((t) => t.to !== 'ppf');
	});
	ok(
		!(await page.evaluate(() => FIN.calc.ppfInUse())) && (await marchEvents()) === 0,
		'no PPF reminder without any PPF',
	);

	// ---- Create button: a tap adds a transaction, a long press opens Quick add
	const closeOverlays = () =>
		page.evaluate(() => document.querySelectorAll('.ov,.dlg').forEach((e) => e.remove()));
	const sheetTitle = () =>
		page.evaluate(() => (document.querySelector('.sheet .sh2 span')?.textContent || '').trim());
	await closeOverlays();
	await page.evaluate(() => FIN.goToTab('home'));
	await page.waitForTimeout(400);
	const fab = await (await page.$('.fab')).boundingBox();
	const holdFab = async (ms) => {
		await page.mouse.move(fab.x + fab.width / 2, fab.y + fab.height / 2);
		await page.mouse.down();
		await page.waitForTimeout(ms);
		await page.mouse.up();
		await page.waitForTimeout(700);
	};
	await holdFab(80);
	ok((await sheetTitle()) === 'Add transaction', 'a short tap on + opens Add transaction');
	await closeOverlays();
	await holdFab(650);
	ok((await sheetTitle()) === 'Quick add', 'holding + opens the Quick add menu');
	ok(
		(await page.$$eval('.sheet [data-q]', (rows) => rows.map((r) => r.dataset.q))).join() ===
			'expense,income,transfer,import',
		'Quick add offers expense, income, transfer and import',
	);
	await page.click('.sheet [data-q="income"]');
	await page.waitForTimeout(900);
	ok(
		(await sheetTitle()) === 'Add transaction' &&
			(await page.evaluate(() =>
				document.querySelector('.sheet .seg .on')?.textContent.trim(),
			)) === 'Income',
		'Quick add › Income opens the form on Income',
	);
	await closeOverlays();
	await holdFab(650);
	await page.click('.sheet [data-q="import"]');
	await page.waitForTimeout(900);
	ok(
		await page.evaluate(
			() => !!document.querySelector('.body') && !document.querySelector('.sheet'),
		),
		'Quick add › Import a statement goes to the import screen',
	);
	await page.evaluate(() => FIN.goToTab('txns'));
	await page.waitForTimeout(400);
	const wraps = await page.evaluate(() => {
		const t1 = document.querySelector('.body .li .t1');
		const cs = getComputedStyle(t1);
		return cs.whiteSpace !== 'nowrap' && cs.webkitLineClamp === '2';
	});
	ok(wraps, 'a long row title wraps to two lines instead of being cut off');

	ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
	await browser.close();
	console.log(
		fail
			? '\nMARKET-STANDARD CHECKS FAILED (' + fail + ')'
			: '\nALL MARKET-STANDARD CHECKS PASSED',
	);
	process.exit(fail ? 1 : 0);
})();
