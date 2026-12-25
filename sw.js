var CACHE_PREFIX = 'familytree-shell-';
var CACHE = CACHE_PREFIX + 'v16';
var SHELL = [
  './',
  './index.html',
  './people.html',
  './person.html',
  './tree.html',
  './gallery.html',
  './admin.html',
  './feedback.html',
  './history.html',
  './research.html',
  './manifest.json',
  './assets/css/style.css',
  './assets/css/brief-message.css',
  './assets/css/contextual-help.css',
  './assets/css/feedback-report.css',
  './assets/css/jp-logo.css',
  './assets/css/working-indicator.css',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/jpLogo-animated.svg',
  './assets/icons/jpLogo-white-rotated-2000.png',
  './assets/js/config/app-config.js',
  './assets/js/config/feedback-config.js',
  './assets/js/utils/api.js',
  './assets/js/utils/brief-message.js',
  './assets/js/utils/confirm-dialog.js',
  './assets/js/utils/family-graph.js',
  './assets/js/utils/formatters.js',
  './assets/js/utils/gen-date.js',
  './assets/js/utils/help-catalog.js',
  './assets/js/utils/image-compress.js',
  './assets/js/utils/kinship.js',
  './assets/js/utils/layout-descendants.js',
  './assets/js/utils/layout-fan.js',
  './assets/js/utils/layout-hourglass.js',
  './assets/js/utils/layout-pedigree.js',
  './assets/js/utils/tree-access.js',
  './assets/js/utils/working-indicator.js',
  './assets/js/components/code-sheet.js',
  './assets/js/components/contextual-help.js',
  './assets/js/components/descendants-chart.js',
  './assets/js/components/fan-chart.js',
  './assets/js/components/feedback-report.js',
  './assets/js/components/jp-logo.js',
  './assets/js/components/lightbox.js',
  './assets/js/components/live-refresh.js',
  './assets/js/components/media-uploader.js',
  './assets/js/components/merge-sheet.js',
  './assets/js/components/pedigree-chart.js',
  './assets/js/components/shell.js',
  './assets/js/pages/admin.js',
  './assets/js/pages/feedback.js',
  './assets/js/pages/gallery.js',
  './assets/js/pages/history.js',
  './assets/js/pages/home.js',
  './assets/js/pages/people.js',
  './assets/js/pages/person.js',
  './assets/js/pages/research.js',
  './assets/js/pages/tree.js',
  './assets/js/vendor/modern-screenshot.js',
  './assets/js/main.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    // Straight from the server, not the browser's own stored copies.
    return cache.addAll(SHELL.map(function (path) { return new Request(path, { cache: 'reload' }); }));
  }));
  self.skipWaiting();
});

// Other CursorSites apps share this origin (zarleyltd.github.io), so only
// delete this app's own old caches.
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE;
    }).map(function (key) {
      return caches.delete(key);
    }));
  }));
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== 'GET') return;
  // no-cache: ask the server whether each file has changed. GitHub Pages lets browsers reuse files for
  // 10 minutes, so a new release would otherwise show up late, or half old and half new.
  event.respondWith(fetch(event.request, { cache: 'no-cache' }).then(function (response) {
    // An invite or reset link has a one-time code in its address: don't keep it on the device.
    if (url.searchParams.has('invite') || url.searchParams.has('reset')) return response;
    var copy = response.clone();
    caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
    return response;
  }).catch(function () {
    return caches.match(event.request);
  }));
});
