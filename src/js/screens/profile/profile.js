/**
 * Profile menu
 *
 * The simplified More / Profile menu.
 */

screens.more = () => {
	const grp = (t, items) =>
		[
			`<div class="sh">${t}</div>`,
			`<div class="list">`,
			items
				.map(([n, i, go, sub]) =>
					listItem({ icon: actionChip(i), t1: n, t2: sub || '', go }),
				)
				.join(''),
			`</div>`,
		].join('');
	return {
		title: 'Profile',
		right: `<button class="nbtn" data-act="lockNow" aria-label="Lock app">${iconSvg('lock')}</button>`,
		body: [
			`<div class="card flex tap" style="gap:12px" ${navAttrs('settings')}>`,
			`<span class="ib"`,
			` style="width:48px;height:48px;border-radius:24px;background:var(--grad);font-weight:700">`,
			appState.set.name && appState.set.name.trim()
				? escapeHtml(
						appState.set.name
							.trim()
							.split(/\s+/)
							.map((w) => w[0])
							.slice(0, 2)
							.join('')
							.toUpperCase(),
					)
				: iconSvg('user'),
			`</span>`,
			`<div class="grow">`,
			`<b>${escapeHtml(appState.set.name || 'Your profile')}</b>`,
			`<div class="small sub">`,
			`${appState.set.name ? 'Personal' : 'Tap to add your name'} · stored on this device only</div>`,
			`</div>`,
			iconSvg('chevron-right', 'chev'),
			`</div>\n <div class="list" style="margin-bottom:14px">`,
			listItem({
				icon: actionChip('circle-plus'),
				t1: 'Update finances',
				t2: 'Add manually or import a statement',
				go: 'update',
			}),
			`</div>\n `,
			`${grp('Money', [
				['Salary and income', 'briefcase', 'salary'],
				['Family', 'hand-coins', 'given', 'Given to family: as saving or as expense'],
				['Net worth', 'scale', 'networth'],
				['Accounts', 'landmark', 'accounts', 'Banks, cash, wallets and cards'],
				['Credit cards', 'credit-card', 'cards'],
				['Loans', 'hand-coins', 'loans'],
			])}`,
			`\n `,
			`${grp('Import', [['Import center', 'file-up', 'import', 'PDF, Excel, CSV, Paytm, cards']])}`,
			`\n `,
			`${grp('Data', [
				['Search everything', 'search', 'search'],
				['Reports and export', 'file-chart-column', 'reports'],
				['Backup and restore', 'database-backup', 'backup'],
				['Audit history', 'history', 'audit'],
				['Privacy and security', 'lock', 'privacy'],
				['Settings', 'settings', 'settings'],
			])}`,
			`\n <p class="tiny sub"`,
			` style="text-align:center;margin-top:16px">Finora · built for personal use · no data leaves this device unless you export it</p>`,
		].join(''),
	};
};

actions.lockNow = () => {
	if (!appState.set.pinSet) {
		changePin();
		return;
	}
	appState.set.lock = true;
	saveState();
	lockNow();
};
