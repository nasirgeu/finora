/**
 * Saved colours
 *
 * Colours that are kept in saved data (your own categories, funds and cards) and how a saved colour is drawn.
 */

// These values are written into saved data: keep them as they are, add new ones at the end.
const CATEGORY_SWATCHES = [
	'#E0673A',
	'#2C8FBF',
	'#D9A100',
	'#6E5BD6',
	'#C2872B',
	'#D9443B',
	'#178A4A',
	'#0FA3B1',
	'#C2185B',
	'#5C6BC0',
];
const FUND_SWATCHES = ['#635BFF', '#3A7BD5', '#E0673A', '#3E9B5B', '#C2872B'];

// A card face keeps its saved colour in both modes; each of these is dark enough for white text.
const CARD_SWATCHES = [
	'#1F5FD1',
	'#C2541F',
	'#0E7C86',
	'#8C6A3B',
	'#9B47B8',
	'#2F7D46',
	'#C2397A',
	'#27457A',
	'#1F7499',
	'#6B7280',
];
const DEFAULT_CARD_COLOR = '#1B3A6B';

// The theme token each saved swatch is drawn with, so icons and charts suit light and dark mode.
const SAVED_COLOR_TOKENS = {
	'#E0673A': '--c-orange',
	'#2C8FBF': '--c-cyan',
	'#D9A100': '--c-gold',
	'#6E5BD6': '--c-violet',
	'#C2872B': '--c-amber',
	'#D9443B': '--c-red',
	'#178A4A': '--c-emerald',
	'#0FA3B1': '--c-teal',
	'#C2185B': '--c-pink',
	'#5C6BC0': '--c-periwinkle',
	'#635BFF': '--c-indigo',
	'#3A7BD5': '--c-blue',
	'#3E9B5B': '--c-green',
};

/** The colour to draw for a saved colour: its theme token, or the saved value if it has none. */
function paletteColor(saved) {
	const token = SAVED_COLOR_TOKENS[String(saved).toUpperCase()];
	return token ? `var(${token})` : saved;
}
