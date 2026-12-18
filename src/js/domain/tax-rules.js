/**
 * Tax rules loading
 *
 * Revives user-edited tax rules and applies them.
 */

const DEFAULT_TAX_RULES = JSON.parse(
    JSON.stringify(TAX_RULES, (k, v) => (v === Infinity ? 'Infinity' : v)),
);

function revive(o) {
    return JSON.parse(JSON.stringify(o), (k, v) => (v === 'Infinity' ? Infinity : v));
}

function applyTax(reset) {
    Object.assign(TAX_RULES, revive(DEFAULT_TAX_RULES));
    if (!reset && appState && appState.taxRules)
        Object.assign(TAX_RULES, revive(appState.taxRules));
}
