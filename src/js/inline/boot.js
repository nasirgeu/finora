/**
 * Launch screen timer
 *
 * Runs as its own <script> right after the launch-screen markup, before the app bundle.
 * Records the start time (so the app can keep the launch screen up for ~1.5 s) and removes the
 * launch screen after 9 s at the latest, in case the app never starts.
 */
window.__t0 = Date.now();
setTimeout(function () {
    const launchScreen = document.getElementById('boot');
    if (launchScreen) launchScreen.remove();
}, 9000);
