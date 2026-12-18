/**
 * Backup encryption
 *
 * AES-256-GCM with a PBKDF2-derived key.
 */

async function encryptBackup(txt, pw) {
    const e = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const km = await crypto.subtle.importKey('raw', e.encode(pw), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' },
        km,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt'],
    );
    const ct = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, e.encode(txt)),
    );
    const b = (a) => btoa(String.fromCharCode(...a));
    let s = '';
    for (let i = 0; i < ct.length; i += 8192) s += String.fromCharCode(...ct.subarray(i, i + 8192));
    return JSON.stringify({
        finora: 'encrypted-backup',
        v: 1,
        salt: b(salt),
        iv: b(iv),
        data: btoa(s),
    });
}

async function decryptBackup(o, pw) {
    const e = new TextEncoder();
    const u = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    const km = await crypto.subtle.importKey('raw', e.encode(pw), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: u(o.salt), iterations: 200000, hash: 'SHA-256' },
        km,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt'],
    );
    return new TextDecoder().decode(
        await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u(o.iv) }, key, u(o.data)),
    );
}
