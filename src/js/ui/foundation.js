/**
 * UI foundation
 *
 * HTML escaping, icon helper, screen / action / input registries, tab stacks and
 * navigation links.
 */

const escapeHtml = (s) =>
    String(s ?? '').replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );

const MISSING_ICONS = new Set();

const iconSvg = (n, c = '') => {
    const p = ICONS[n];
    if (!p) MISSING_ICONS.add(n);
    return [
        `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`,
        `${p || '<circle cx="12" cy="12" r="9"/>'}`,
        `</svg>`,
    ].join('');
};

const screens = {};
const actions = {};
const fieldHandlers = {};

let phoneElement;
let stageElement;
let currentTab = 'home';

const TAB_DEFINITIONS = [
    ['home', 'Home', 'house'],
    ['txns', 'Transactions', 'list'],
    ['inv', 'Investments', 'chart-pie'],
    ['an', 'Analytics', 'chart-column'],
    ['more', 'Profile', 'circle-user-round'],
];

const tabStacks = {
    home: [{ s: 'home' }],
    txns: [{ s: 'txns' }],
    inv: [{ s: 'inv' }],
    an: [{ s: 'an' }],
    more: [{ s: 'more' }],
};

const navAttrs = (s, p) =>
    `data-act="go" data-s="${s}" data-p="${escapeHtml(JSON.stringify(p || {}))}"`;
