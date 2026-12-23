/**
 * LiveRefresh: asks about once a minute, while the page is visible, whether the tree has changed,
 * and offers a Refresh button if so. It never reloads by itself.
 * A change made on this page moves the starting point on (the page reloads its own data after a save).
 */
window.LiveRefresh = (function () {
  'use strict';

  var EVERY_MS = 60000;
  var version = null;
  var lastAsked = 0;
  var stopped = false;

  function ask() {
    lastAsked = Date.now();
    return FamilyTreeAPI.pulse().then(function (r) { return r.version; });
  }

  function rebase() {
    ask().then(function (v) { version = v; }).catch(failed);
  }

  function failed(e) {
    // The share code no longer works; anything else (offline, busy) is worth trying again.
    if (e && (e.status === 403 || e.status === 404)) stopped = true;
  }

  function check() {
    if (stopped || document.hidden || document.getElementById('liveBar') || Date.now() - lastAsked < EVERY_MS - 1000) return;
    var was = version;
    ask()
      .then(function (v) {
        if (version !== was) return; // saved something meanwhile
        if (version != null && v !== version) showBar();
        version = v;
      })
      .catch(failed);
  }

  function showBar() {
    var bar = document.createElement('div');
    bar.id = 'liveBar';
    bar.className = 'live-bar';
    bar.setAttribute('role', 'status');
    bar.setAttribute('data-help', 'chrome.liveRefresh');
    bar.innerHTML =
      '<span>The tree has changed</span>' +
      '<button class="btn btn--sm btn--primary" type="button">Refresh</button>' +
      '<button class="live-bar__close" type="button" aria-label="Not now">\u2715</button>';
    var buttons = bar.querySelectorAll('button');
    buttons[0].onclick = function () { location.reload(); };
    buttons[1].onclick = function () { bar.remove(); };
    document.body.appendChild(bar);
  }

  function init() {
    if (!TreeAccess.getShareCode()) return;
    rebase();
    window.addEventListener('familytree-saved', rebase);
    setInterval(check, EVERY_MS);
    document.addEventListener('visibilitychange', check);
  }

  return { init: init, check: check };
})();
