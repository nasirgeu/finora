#!/usr/bin/env node
/**
 * Builds the installable app: src/ -> index.html (+ service-worker cache bump).
 *
 *   node tools/build.js            build index.html and bump the service-worker cache name
 *   node tools/build.js --check    build in memory only and exit 1 if index.html is out of date
 *
 * How it works
 *   1. src/manifest.json lists every stylesheet and script module in load order.
 *   2. src/index.html is the page shell. It contains placeholders (see PLACEHOLDERS below).
 *   3. Each placeholder is replaced with the matching <style> / <script> block.
 *
 * Nothing is minified or rewritten: what you read in src/ is what ships.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUTPUT = path.join(ROOT, 'index.html');
const SERVICE_WORKER = path.join(ROOT, 'sw.js');

/** Reads a text file relative to src/. Fails loudly if the manifest names a file that is missing. */
function readSource(relativePath) {
    const file = path.join(SRC, relativePath);
    if (!fs.existsSync(file)) {
        throw new Error(`src/manifest.json lists "${relativePath}" but the file does not exist`);
    }
    return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trimEnd();
}

/** Joins several source files into one block of text. */
function concatSources(relativePaths) {
    return relativePaths.map(readSource).join('\n\n');
}

/** <style> block from a list of stylesheet files. */
function styleBlock(relativePaths) {
    return `<style>\n${concatSources(relativePaths)}\n</style>`;
}

/** <script> block from a list of script files. */
function scriptBlock(relativePaths) {
    return `<script>\n${concatSources(relativePaths)}\n</script>`;
}

/**
 * The app bundle: every module inside one function scope, so modules share top-level names
 * (they are not ES modules) but nothing leaks onto window.
 */
function appScriptBlock(modulePaths) {
    return `<script>\n(() => {\n${concatSources(modulePaths)}\n})();\n</script>`;
}

/** Placeholder -> generated markup. Every placeholder must appear in src/index.html exactly once. */
function buildPlaceholders(manifest) {
    return {
        '{{styles:boot}}': styleBlock(manifest.styles.boot),
        '{{styles:app}}': styleBlock(manifest.styles.app),
        '{{script:boot}}': scriptBlock(manifest.scripts.boot),
        '{{script:app}}': appScriptBlock(manifest.scripts.app),
        '{{script:pwa}}': scriptBlock(manifest.scripts.pwa),
    };
}

/**
 * Replaces each placeholder in the page shell.
 * The generated code is inserted exactly as written (never re-indented): several screens build
 * HTML in multi-line template strings, and added spaces would change that HTML.
 */
function renderPage(shell, placeholders) {
    let page = shell;
    for (const [token, markup] of Object.entries(placeholders)) {
        const matches = page.split(token).length - 1;
        if (matches !== 1) {
            throw new Error(`src/index.html must contain ${token} exactly once (found ${matches})`);
        }
        page = page.replace(token, () => markup);
    }
    return page;
}

/** Gives the service worker a fresh cache name so phones pick up the new version. */
function bumpServiceWorkerCache() {
    const source = fs.readFileSync(SERVICE_WORKER, 'utf8');
    const stamp = Math.floor(Date.now() / 1000);
    const updated = source.replace(/finora-v[\w-]+/, `finora-v${stamp}`);
    fs.writeFileSync(SERVICE_WORKER, updated);
    return `finora-v${stamp}`;
}

function main() {
    const checkOnly = process.argv.includes('--check');
    const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
    const shell = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
    const page = renderPage(shell, buildPlaceholders(manifest));

    if (checkOnly) {
        const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : '';
        if (current !== page) {
            console.error('index.html is out of date. Run: node tools/build.js');
            process.exit(1);
        }
        console.log('index.html is up to date');
        return;
    }

    fs.writeFileSync(OUTPUT, page);
    const cache = bumpServiceWorkerCache();
    const kb = Math.round(Buffer.byteLength(page) / 1024);
    console.log(
        `Built index.html (${kb} KB, ${manifest.scripts.app.length} modules, cache ${cache})`,
    );
}

main();
