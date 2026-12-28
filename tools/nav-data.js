/**
 * Builds the daily price files the app reads, from AMFI's own NAV files. Run once or twice a day
 * by .github/workflows/nav-data.yml, which publishes the output on the nav-data branch.
 *
 *   node tools/nav-data.js <out-dir>
 *
 * navs.json          { days: [dates that have a file], s: { code: [name, nav, date] } }
 * days/<date>.json   { code: nav }, for the NAV of a SIP date and the gold-rate estimate
 */
const fs = require('fs');
const path = require('path');

const LATEST_URL = 'https://portal.amfiindia.com/spages/NAVAll.txt';
const HISTORY_URL = 'https://portal.amfiindia.com/DownloadNAVHistoryReport_Po.aspx';
const HISTORY_DAYS = 45;
/** A scheme with no NAV for this long has closed or merged and is left out. */
const DEAD_AFTER_DAYS = 15;
/** Far fewer rows than AMFI ever publishes: something is wrong, so nothing is replaced. */
const FEWEST_SCHEMES = 5000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '24-Dec-2026' to '2026-12-24', or '' when it is not a date. */
function isoDate(text) {
	const [day, month, year] = String(text || '').split('-');
	const number = MONTHS.indexOf(month) + 1;
	return number && year ? `${year}-${String(number).padStart(2, '0')}-${day}` : '';
}

function amfiDate(date) {
	const day = String(date.getUTCDate()).padStart(2, '0');
	return `${day}-${MONTHS[date.getUTCMonth()]}-${date.getUTCFullYear()}`;
}

const daysAgo = (from, days) => new Date(from.getTime() - days * 864e5);

/** The rows of an AMFI file. Its two files order the columns differently, so go by the header. */
function parseRows(text) {
	const lines = text.split(/\r?\n/);
	const header = lines.find((line) => line.startsWith('Scheme Code;'));
	if (!header) throw new Error('No header row: AMFI may have changed its file');
	const columns = header.split(';').map((name) => name.trim());
	const at = (name) => {
		const index = columns.indexOf(name);
		if (index < 0) throw new Error(`No "${name}" column: AMFI may have changed its file`);
		return index;
	};
	const [code, name, plan, option, nav, date] = [
		'Scheme Code',
		'Scheme Name',
		'Plan',
		'Option',
		'Net Asset Value',
		'Date',
	].map(at);
	return lines
		.filter((line) => /^\d+;/.test(line))
		.map((line) => line.split(';').map((value) => value.trim()))
		.map((row) => ({
			code: row[code],
			name: [row[name], row[plan], row[option]].filter((x) => x && x !== '-').join(' · '),
			nav: Number(row[nav]),
			date: isoDate(row[date]),
		}))
		.filter((row) => row.nav > 0 && row.date);
}

async function download(url) {
	const response = await fetch(url, { signal: AbortSignal.timeout(300000) });
	if (!response.ok) throw new Error(`${response.status} from ${url}`);
	return response.text();
}

async function main(out) {
	const latest = parseRows(await download(LATEST_URL));
	if (latest.length < FEWEST_SCHEMES) throw new Error(`Only ${latest.length} schemes`);
	const today = new Date();
	const from = amfiDate(daysAgo(today, HISTORY_DAYS));
	const history = parseRows(
		await download(`${HISTORY_URL}?frmdt=${from}&todt=${amfiDate(today)}`),
	);

	const newest = latest
		.map((row) => row.date)
		.sort()
		.at(-1);
	const oldestKept = daysAgo(new Date(newest), DEAD_AFTER_DAYS).toISOString().slice(0, 10);
	const schemes = {};
	for (const row of latest)
		if (row.date >= oldestKept) schemes[row.code] = [row.name, row.nav, row.date];

	const days = {};
	for (const row of history.concat(latest)) {
		if (!schemes[row.code] || row.date < isoDate(from)) continue;
		days[row.date] = days[row.date] || {};
		days[row.date][row.code] = row.nav;
	}

	fs.mkdirSync(path.join(out, 'days'), { recursive: true });
	const dates = Object.keys(days).sort();
	for (const date of dates)
		fs.writeFileSync(path.join(out, 'days', `${date}.json`), JSON.stringify(days[date]));
	fs.writeFileSync(path.join(out, 'navs.json'), JSON.stringify({ days: dates, s: schemes }));
	console.log(`${Object.keys(schemes).length} schemes, ${dates.length} days, newest ${newest}`);
}

main(process.argv[2] || 'nav-data').catch((error) => {
	console.error(error.message);
	process.exit(1);
});
