/* Daily Bodh — service worker.
 *
 * The site already promised "fully offline" on the app; this makes the WEBSITE true to it.
 *
 * Strategy, and why:
 *   HTML   network-first  - a deploy must land the moment you are online, so try the
 *                           network and only fall back to cache when it fails.
 *   JS        network-first - a fix must land on the next load, not the one after.
 *   JSON      cache-first   - data files are large and change on a schedule.
 *   Everything else       stale-while-revalidate.
 *
 * Bump CACHE when you change the strategy. Do not bump it for content changes - the
 * network-first HTML rule already handles those.
 */
var CACHE = 'dailybodh-v2';
var PRECACHE = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // addAll fails the whole install if one URL 404s, so add them one by one
      return Promise.all(PRECACHE.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isHtml(req) {
  return req.mode === 'navigate' ||
    (req.headers.get('accept') || '').indexOf('text/html') >= 0;
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // never cache another origin

  // The report endpoint and anything POST is not cacheable.
  if (url.pathname.indexOf('/api/') === 0) return;

  // JS is small and changes often. Serving it cache-first meant a fixed module kept
  // running the old code until the second visit - which is why a UI change appeared to
  // do nothing. Network-first for JS too; the cache is only a fallback.
  var isJs = url.pathname.endsWith('.js');
  if (isHtml(req) || isJs) {
    // network-first
    e.respondWith(
      fetch(req).then(function (r) {
        var copy = r.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return r;
      }).catch(function () {
        return caches.match(req).then(function (m) {
          return m || caches.match('/index.html');
        });
      })
    );
    return;
  }

  // cache-first for our own assets
  e.respondWith(
    caches.match(req).then(function (m) {
      if (m) {
        // refresh in the background so the next visit gets any update
        fetch(req).then(function (r) {
          if (r && r.ok) caches.open(CACHE).then(function (c) { c.put(req, r); });
        }).catch(function () {});
        return m;
      }
      return fetch(req).then(function (r) {
        if (r && r.ok && r.type === 'basic') {
          var copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return r;
      });
    })
  );
});
