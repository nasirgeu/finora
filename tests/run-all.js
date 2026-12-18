#!/usr/bin/env node
/**
 * Runs every test suite in tests/suites/ one after another and prints a summary.
 *
 *   node tests/run-all.js                         run all suites
 *   node tests/run-all.js passcode-lock finora-ai run only the named suites
 *
 * Needs Playwright (see CLAUDE.md, "Testing"). Exits 1 if any suite fails.
 * Run `node tools/build.js` first so index.html matches src/.
 */
'use strict';

const { spawnSync } = require('child_process');
const path = require('path');

/** Each suite is tests/suites/<name>.js and must exit 0 only when every check passed. */
const SUITES = [
    'smoke-screens',
    'e2e-flows',
    'unit-checks',
    'empty-state-forms',
    'fresh-start',
    'real-data-mode',
    'passcode-lock',
    'simplified-menu',
    'savings-view',
    'analytics-numbers',
    'home-detail-sheets',
    'feature-checks',
    'dynamic-accounts',
    'money-given',
    'update-finances',
    'import-review',
    'finora-ai',
    'pdf-statements',
    'categories',
    'custom-categories',
    'backup-restore',
    'large-data',
    'keyboard',
    'iphone-layout',
    'native-feel',
    'tap-targets',
    'data-safety',
    'launch-screen',
    'ui-audit',
];

function runSuite(name) {
    const started = Date.now();
    const result = spawnSync(process.execPath, [path.join(__dirname, 'suites', `${name}.js`)], {
        cwd: path.resolve(__dirname, '..'),
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
    });
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    const lines = `${result.stdout || ''}${result.stderr || ''}`.trim().split('\n');
    const lastLine = lines[lines.length - 1];
    const passed = result.status === 0 && /(PASSED|\bOK\b)/.test(lastLine);
    return { name, passed, seconds, lastLine, output: lines };
}

function main() {
    const wanted = process.argv.slice(2);
    const suites = wanted.length ? wanted : SUITES;
    const failures = [];

    for (const name of suites) {
        const result = runSuite(name);
        console.log(
            `${result.passed ? 'PASS' : 'FAIL'}  ${name.padEnd(22)} ${result.seconds.padStart(6)} s  ${result.lastLine}`,
        );
        if (!result.passed) failures.push(result);
    }

    if (failures.length) {
        console.log(`\n${failures.length} suite(s) failed:`);
        for (const failure of failures) {
            console.log(
                `\n--- ${failure.name} ---\n${failure.output.filter((l) => !l.startsWith('ok')).join('\n')}`,
            );
        }
        process.exit(1);
    }
    console.log(`\nAll ${suites.length} suites passed.`);
}

main();
