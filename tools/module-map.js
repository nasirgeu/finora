#!/usr/bin/env node
/**
 * Keeps the module map in src/README.md in step with the code.
 *
 * Every module starts with a header comment (a title, a blank line, then what the file does). This
 * script reads those headers in src/manifest.json order and rewrites the table between the
 * `module-map:start` and `module-map:end` markers in src/README.md.
 *
 *   node tools/module-map.js           rewrite the table
 *   node tools/module-map.js --check   exit 1 if the table is out of date
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const README = path.join(SRC, 'README.md');
const START = '<!-- module-map:start -->';
const END = '<!-- module-map:end -->';

/** Reads the header comment of a module: `{ title, about }`. */
function readHeader(file) {
    const source = fs.readFileSync(path.join(SRC, file), 'utf8');
    const match = source.match(/^\/\*\*\n([\s\S]*?)\n \*\//);
    if (!match) return { title: path.basename(file), about: '(no header comment)' };
    const lines = match[1].split('\n').map((line) => line.replace(/^ \* ?/, ''));
    const title = lines[0].trim();
    const about = lines.slice(1).join(' ').replace(/\s+/g, ' ').trim();
    return { title, about };
}

/** The build manifest's script modules, in load order, grouped by their folder. */
function modulesByFolder() {
    const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
    const groups = new Map();
    for (const file of manifest.scripts.app.filter((name) => name.endsWith('.js'))) {
        const folder = path.posix.dirname(file);
        if (!groups.has(folder)) groups.set(folder, []);
        groups.get(folder).push(file);
    }
    return groups;
}

/** Escapes the pipe character so a description cannot break the table. */
function cell(text) {
    return text.replace(/\|/g, '\\|');
}

function renderTable() {
    const out = [];
    for (const [folder, files] of modulesByFolder()) {
        out.push(`#### \`${folder}/\``, '', '| File | What it does |', '|---|---|');
        for (const file of files) {
            const { title, about } = readHeader(file);
            const description = about ? `**${title}.** ${about}` : `**${title}.**`;
            out.push(`| \`${path.posix.basename(file)}\` | ${cell(description)} |`);
        }
        out.push('');
    }
    return out.join('\n').trimEnd();
}

function render(readme) {
    const start = readme.indexOf(START);
    const end = readme.indexOf(END);
    if (start < 0 || end < start)
        throw new Error(`src/README.md needs ${START} and ${END} markers`);
    return `${readme.slice(0, start + START.length)}\n\n${renderTable()}\n\n${readme.slice(end)}`;
}

function main() {
    const current = fs.readFileSync(README, 'utf8');
    const next = render(current);
    if (process.argv.includes('--check')) {
        if (next !== current) {
            console.error('src/README.md module map is out of date. Run: node tools/module-map.js');
            process.exit(1);
        }
        console.log('module map is up to date');
        return;
    }
    fs.writeFileSync(README, next);
    console.log('module map written to src/README.md');
}

main();
