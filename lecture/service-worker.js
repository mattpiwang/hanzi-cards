/* 阅读 — service worker : tout l'appli hors ligne.
   Le texte et les fichiers sont mis en cache à l'installation. */
var CACHE = 'hanzi-lecture-v8';
var FICHIERS = [
  './',
  './index.html',
  './assets/app.js?v=4',
  './assets/style.css?v=4',
  './data/texts.json',
  './data/dico.json',
  './data/glossaire.json',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(FICHIERS);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (noms) {
      return Promise.all(noms.map(function (n) {
        if (n !== CACHE) { return caches.delete(n); }
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') { return; }
  var url;
  try { url = new URL(event.request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) { return; }

  var html = event.request.mode === 'navigate' ||
             (event.request.headers.get('accept') || '').indexOf('text/html') !== -1;

  if (html) {
    /* les pages : le réseau d'abord, le cache en secours */
    event.respondWith(
      fetch(event.request).then(function (r) {
        var copie = r.clone();
        caches.open(CACHE).then(function (c) { c.put(event.request, copie); });
        return r;
      }).catch(function () {
        return caches.match(event.request).then(function (h) {
          return h || caches.match('./index.html');
        });
      })
    );
    return;
  }

  /* le reste : le cache, et l'on rafraîchit derrière */
  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(event.request).then(function (h) {
        var reseau = fetch(event.request).then(function (r) {
          if (r && r.status === 200) { cache.put(event.request, r.clone()); }
          return r;
        });
        event.waitUntil(reseau.catch(function () {}));
        return h || reseau;
      });
    }).catch(function () { return caches.match('./index.html'); })
  );
});
