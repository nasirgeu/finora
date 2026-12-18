/**
 * PWA registration and native-app behaviour
 *
 * Runs as its own <script> after the app bundle.
 * - Registers the service worker (offline cache) when served over http(s).
 * - Stops pinch-zoom gestures and the long-press context menu, except inside text fields.
 */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(() => {});
    });
}

['gesturestart', 'gesturechange', 'gestureend'].forEach((eventName) => {
    document.addEventListener(eventName, (event) => event.preventDefault());
});

document.addEventListener('contextmenu', (event) => {
    const tag = (event.target || {}).tagName;
    if (!/^(INPUT|TEXTAREA)$/.test(tag)) event.preventDefault();
});
