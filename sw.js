/*
 * Service worker Portal Kelulusan — HANYA aset statis (HTML/CSS/JS/font/ikon).
 * Data API (Google Apps Script) dan Google Form tidak pernah di-cache.
 * Naikkan VERSI setiap kali merilis perubahan frontend.
 */
var VERSI = 'pk-1.0.0';
var INTI = ['./', 'index.html', 'assets/css/base.css?v=1.0.0', 'assets/css/portal.css?v=1.0.0', 'assets/js/config.js?v=1.0.0', 'assets/js/icons.js?v=1.0.0',
  'assets/js/core.js?v=1.0.0', 'assets/js/portal.js?v=1.0.0', 'assets/fonts/pjs-400.woff2', 'assets/fonts/pjs-700.woff2', 'assets/img/logo-default.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(INTI); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSI; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // API & Form: lewat jaringan
  if (url.pathname.indexOf('/panel/') > -1) return;                         // panel staf tidak di-cache
  if (req.mode === 'navigate' || /config\.js/.test(url.pathname)) {
    // HTML & config: jaringan dulu, cadangan cache bila luring
    e.respondWith(fetch(req).then(function (r) { var k = r.clone(); caches.open(VERSI).then(function (c) { c.put(req, k); }); return r; }).catch(function () { return caches.match(req).then(function (r) { return r || caches.match('index.html'); }); }));
    return;
  }
  // Aset berversi: cache dulu, perbarui di belakang
  e.respondWith(caches.match(req).then(function (hit) {
    var jaringan = fetch(req).then(function (r) { if (r.ok) { var k = r.clone(); caches.open(VERSI).then(function (c) { c.put(req, k); }); } return r; });
    return hit || jaringan;
  }));
});
