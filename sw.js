/* Service worker: cache-first for the app's own static assets so the
 * tool works offline. Data is bundled in the JS files, so the whole
 * calculator keeps working without a connection. */
var CACHE = "bcp-vpl20261213g";
var ASSETS = [
  "./",
  "index.html",
  "css/styles.css?v=pl20261213g",
  "css/rtl.css?v=pl20261213g",
  "js/i18n.js?v=pl20261213g",
  "js/i18n-ar.js?v=pl20261213g",
  "js/data/hardware.js?v=pl20261213g",
  "js/data/benchmarks.js?v=pl20261213g",
  "js/data/prices.js?v=pl20261213g",
  "js/data/games.js?v=pl20261213g",
  "js/data/compat.js?v=pl20261213g",
  "js/data/components.js?v=pl20261213g",
  "js/data/cooling-cases.js?v=pl20261213g",
  "js/data/storage.js?v=pl20261213g",
  "js/data/software.js?v=pl20261213g",
  "js/data/monitors.js?v=pl20261213g",
  "js/engine.js?v=pl20261213g",
  "js/app.js?v=pl20261213g",
  "js/assistant.js?v=pl20261213g",
  "js/compare.js?v=pl20261213g",
  "js/upgrade.js?v=pl20261213g",
  "js/power.js?v=pl20261213g",
  "js/library.js?v=pl20261213g",
  "js/monitors.js?v=pl20261213g",
  "js/prices-live.js?v=pl20261213g",
  "js/review.js?v=pl20261213g",
  "js/hub.js?v=pl20261213g",
  "js/budget.js?v=pl20261213g",
  "js/lab.js?v=pl20261213g",
  "js/setup.js?v=pl20261213g",
  "js/fit.js?v=pl20261213g",
  "js/studio.js?v=pl20261213g",
  "js/specs.js?v=pl20261213g",
  "js/hwdb.js?v=pl20261213g",
  "js/phist.js?v=pl20261213g",
  "js/why.js?v=pl20261213g",
  "js/draw.js?v=pl20261213g",
  "js/bench.js?v=pl20261213g",
  "js/cards.js?v=pl20261213g",
  "js/a11y.js?v=pl20261213g",
  "js/search.js?v=pl20261213g",
  "js/qr.js?v=pl20261213g",
  "js/reports.js?v=pl20261213g",
  "js/alerts.js?v=pl20261213g",
  "js/advisor.js?v=pl20261213g",
  "js/charts.js?v=pl20261213g",
  "js/smart.js?v=pl20261213g",
  "js/data.js?v=pl20261213g",
  "js/builds.js?v=pl20261213g",
  "js/analyze.js?v=pl20261213g",
  "js/me.js?v=pl20261213g",
  "js/tools.js?v=pl20261213g",
  "js/ux.js?v=pl20261213g",
  "js/data/prices-live.js?v=pl20261213g",
  "js/dashboard.js?v=pl20261213g",
  "js/personal.js?v=pl20261213g",
  "js/auth.js?v=pl20261213g",
  "js/community.js?v=pl20261213g",
  "js/analytics.js?v=pl20261213g",
  "js/export.js?v=pl20261213g",
  "js/theme.js?v=pl20261213g",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
      .then(function () { return self.clients.matchAll({ type: "window" }); })
      .then(function (wins) {
        // A new worker means a new deploy: reload every open tab once so no
        // page keeps running stale HTML against fresh CSS/JS.
        return Promise.all(wins.map(function (w) {
          return w.navigate(w.url).catch(function () {});
        }));
      })
  );
});

self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Only handle same-origin requests; let the network handle the rest
  // (fonts, AI API calls).
  if (url.origin !== location.origin) return;

  // Page navigations: network-first so deploys show up immediately,
  // falling back to the cached shell when offline.
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return resp;
      }).catch(function () {
        return caches.match(e.request).then(function (hit) {
          return hit || caches.match("index.html");
        });
      })
    );
    return;
  }

  // Versioned static assets (?v=...): immutable per deploy, cache-first.
  if (url.search.indexOf("v=") > -1) {
    e.respondWith(
      caches.match(e.request).then(function (hit) {
        if (hit) return hit;
        return fetch(e.request).then(function (resp) {
          if (resp && resp.ok) {
            var copy = resp.clone();
            caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
          }
          return resp;
        });
      })
    );
    return;
  }

  // Anything else same-origin: network with cache fallback.
  e.respondWith(
    fetch(e.request).catch(function () { return caches.match(e.request); })
  );
});
