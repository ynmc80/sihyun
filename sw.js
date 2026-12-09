/* 시현이 스터디 메이트 — 오프라인 캐시 v17 */
var CACHE = 'sihyun-study-mate-v19';
var ASSETS = [
  './',
  './index.html',
  './eng.html',
  './vocab.html',
  './poetry.html',
  './novel.html',
  './math.html',
  './history.html',
  './grammar.html',
  './life.html',
  './tools.html',
  './makeup.html',
  './recipe.html',
  './coordi.html',
  './timeguard.js',
  './study-stamp.js',
  './songs/study-piano.mp3',
  './songs/evening-lofi.mp3',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  var isPage = request.mode === 'navigate' || /\.html$/.test(url.pathname) || /\/$/.test(url.pathname);

  if (isPage) {
    /* 페이지: 가능하면 새로 받고, 인터넷이 없으면 저장해 둔 걸 연다 */
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(request, { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match('./index.html');
        });
      })
    );
    return;
  }

  /* 그 밖의 파일(음악·아이콘·timeguard.js 등): 저장해 둔 걸 먼저 주고 뒤에서 갱신 */
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (hit) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
