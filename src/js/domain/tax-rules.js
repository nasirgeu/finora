/**
 * Tax rules loading
 *
 * Revives user-edited tax rules and applies them.
 */

// TAX RULES
const TAXDEF = JSON.parse(JSON.stringify(TAXRULES, (k, v) => (v === Infinity ? 'Infinity' : v)));

function revive(o) {
  return JSON.parse(JSON.stringify(o), (k, v) => (v === 'Infinity' ? Infinity : v));
}

function applyTax(reset) {
  Object.assign(TAXRULES, revive(TAXDEF));
  if (!reset && S && S.taxRules) Object.assign(TAXRULES, revive(S.taxRules));
}
