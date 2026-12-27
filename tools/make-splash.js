// make-splash.js — renders the iOS launch images (splash/*.png) for light and dark mode (the app mark on the
// app's canvas colour and nothing else) and the Home Screen icons, so both show the same mark in the same
// blue. Run: node tools/make-splash.js
const { chromium } = require('playwright');
const fs = require('fs');
const ICONS = new Function(fs.readFileSync('src/js/core/icons.js', 'utf8') + ';return ICONS')();
// width, height, pixel ratio, status bar height (the app's page starts below the bar, so the mark sits lower
// by half of it and does not jump when the page takes over)
const D = [
	[440, 956, 3, 62],
	[402, 874, 3, 62],
	[430, 932, 3, 59],
	[393, 852, 3, 59],
	[428, 926, 3, 47],
	[390, 844, 3, 47],
	[375, 812, 3, 50],
	[414, 896, 3, 44],
	[414, 896, 2, 48],
	[414, 736, 3, 20],
	[375, 667, 2, 20],
];
// Colours come from the colour file
const COLOURS = fs.readFileSync('src/styles/base/colors.css', 'utf8');
const colour = (name) => COLOURS.match(new RegExp('--' + name + ': (#[0-9a-f]{6});'))[1];
const canvas = COLOURS.match(/--bg: light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/);
const MODES = [
	['-light', canvas[1]],
	['', canvas[2]],
];

const splashHtml = (background, offset) => `<style>
html, body { margin: 0; height: 100%; background: ${background} }
body { display: grid; place-items: center }
.lg { width: 112px; height: 112px; border-radius: 32px; display: grid; place-items: center;
  transform: translateY(${offset}px);
  background: linear-gradient(135deg, ${colour('grad1')}, ${colour('grad2')}) }
svg { width: 54px; height: 54px; fill: none; stroke: #fff; stroke-width: 1.7;
  stroke-linecap: round; stroke-linejoin: round }
</style>
<div class="lg"><svg viewBox="0 0 24 24">${ICONS.wallet}</svg></div>`;

const ICON_FILES = [
	['apple-touch-icon.png', 180],
	['icon-192.png', 192],
	['icon-512.png', 512],
];

// the launch mark filling the whole square (the phone rounds the corners itself)
const iconHtml = (size) => `<style>
html, body { margin: 0; height: 100% }
body { display: grid; place-items: center;
  background: linear-gradient(135deg, ${colour('grad1')}, ${colour('grad2')}) }
svg { width: ${(size * 54) / 112}px; height: ${(size * 54) / 112}px; fill: none; stroke: #fff; stroke-width: 1.7;
  stroke-linecap: round; stroke-linejoin: round }
</style>
<svg viewBox="0 0 24 24">${ICONS.wallet}</svg>`;

(async () => {
	const b = await chromium.launch();
	for (const [file, size] of ICON_FILES) {
		const p = await b.newPage({ viewport: { width: size, height: size } });
		await p.setContent(iconHtml(size));
		await p.screenshot({ path: file });
		await p.close();
	}
	fs.mkdirSync('splash', { recursive: true });
	for (const [w, h, r, bar] of D) {
		for (const [suffix, background] of MODES) {
			const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: r });
			await p.setContent(splashHtml(background, bar / 2));
			await p.screenshot({ path: `splash/s${w * r}x${h * r}${suffix}.png` });
			await p.close();
		}
	}
	await b.close();
	console.log('done');
})();
