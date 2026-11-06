// Applies a saved Light or Dark choice before the page first paints, so nobody
// sees a flash of the wrong theme. Must stay a small plain script: the security
// policy forbids inline scripts, and the app bundle loads too late for this.
// The key and colours are also in src/lib/theme.ts (a test keeps them in step).
(function () {
  try {
    var theme = localStorage.getItem('playgrow-theme');
    if (theme !== 'light' && theme !== 'dark') return;
    document.documentElement.dataset.theme = theme;
    var colour = theme === 'dark' ? '#14171c' : '#faf5ec';
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) metas[i].content = colour;
  } catch (e) {
    /* storage blocked: the device's own setting still applies */
  }
})();
