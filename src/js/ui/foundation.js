/**
 * UI foundation
 *
 * HTML escaping, icon helper, screen / action / input registries, tab stacks and
 * navigation links.
 */

const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

const MISS = new Set();

const ic = (n, c = '') => {
  const p = ICONS[n];
  if (!p) MISS.add(n);
  return [
    `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`,
    `${p || '<circle cx="12" cy="12" r="9"/>'}`,
    `</svg>`,
  ].join('');
};

const SC = {};
const A = {};
const I = {};

let PH;
let STAGE;
let CUR = 'home';

const TABS = [
  ['home', 'Home', 'house'],
  ['txns', 'Transactions', 'list'],
  ['inv', 'Investments', 'chart-pie'],
  ['an', 'Analytics', 'chart-column'],
  ['more', 'Profile', 'circle-user-round'],
];

const STK = {
  home: [{ s: 'home' }],
  txns: [{ s: 'txns' }],
  inv: [{ s: 'inv' }],
  an: [{ s: 'an' }],
  more: [{ s: 'more' }],
};

const gp = (s, p) => `data-act="go" data-s="${s}" data-p="${esc(JSON.stringify(p || {}))}"`;

function icons() {}
