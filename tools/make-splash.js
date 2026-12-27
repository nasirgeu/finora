// make_splash.js — renders the iPhone launch images (splash/*.png): navy background, Finora logo
// and name. Run: node tools/make-splash.js
const { chromium } = require('playwright');
const fs = require('fs');
const ICONS = new Function(fs.readFileSync('src/js/core/icons.js', 'utf8') + ';return ICONS')();
const D = [
	[440, 956, 3],
	[402, 874, 3],
	[430, 932, 3],
	[393, 852, 3],
	[428, 926, 3],
	[390, 844, 3],
	[375, 812, 3],
	[414, 896, 3],
	[414, 896, 2],
	[414, 736, 3],
	[375, 667, 2],
];
// The logo uses the app's own gradient, read from the colour file
const COLOURS = fs.readFileSync('src/styles/base/colors.css', 'utf8');
const colour = (name) => COLOURS.match(new RegExp('--' + name + ': (#[0-9a-f]{6});'))[1];

const SPLASH_CSS = [
	'html, body { margin: 0; height: 100%; background: #0B1220 }',
	'body { display: flex; flex-direction: column; align-items: center; justify-content: center;',
	'  font-family: -apple-system, "SF Pro Display", Inter, Arial, sans-serif }',
	'.lg { width: 112px; height: 112px; border-radius: 32px; display: grid; place-items: center;',
	`  background: linear-gradient(135deg, ${colour('grad1')}, ${colour('grad2')}); box-shadow: 0 18px 50px ${colour('grad1')}59 }`,
	'svg { width: 54px; height: 54px; fill: none; stroke: #fff; stroke-width: 1.7;',
	'  stroke-linecap: round; stroke-linejoin: round }',
	'h1 { color: #fff; font-size: 34px; font-weight: 700; letter-spacing: -.5px; margin: 22px 0 0 }',
	'p { color: #8b95a7; font-size: 15px; margin: 8px 0 0 }',
].join('\n');

const SPLASH_HTML = `<style>${SPLASH_CSS}</style>
<div class="lg"><svg viewBox="0 0 24 24">${ICONS.wallet}</svg></div>
<h1>Finora</h1>
<p>Your money, private</p>`;

(async () => {
	const b = await chromium.launch();
	fs.mkdirSync('splash', { recursive: true });
	for (const [w, h, r] of D) {
		const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: r });
		await p.setContent(SPLASH_HTML);
		await p.screenshot({ path: `splash/s${w * r}x${h * r}.png` });
		await p.close();
	}
	await b.close();
	console.log('done');
})();
