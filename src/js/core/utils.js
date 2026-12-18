/**
 * Small utilities
 *
 * Seeded random numbers, hashing, sums, ids and lookups shared by every module.
 */

function seededRandom(s) {
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

function hashString(str) {
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 2654435761);
        h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

const sumBy = (a, f = (x) => x) => a.reduce((s, x) => s + (+f(x) || 0), 0);

const generateId = (p) =>
    p + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36);

const findById = (a, id) => a.find((x) => x.id == id);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
