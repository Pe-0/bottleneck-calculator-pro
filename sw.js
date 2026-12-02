/* Service worker: cache-first for the app's own static assets so the
 * tool works offline. Data is bundled in the JS files, so the whole
 * calculator keeps working without a connection. */
var CACHE = "bcp-v20261202a";
var ASSETS = [
  "./",
  "index.html",
  "css/styles.css?v=20261202a",
  "css/rtl.css?v=20261202a",
  "js/i18n.js?v=20261202a",
  "js/i18n-ar.js?v=20261202a",
  "js/data/hardware.js?v=20261202a",
  "js/data/benchmarks.js?v=20261202a",
  "js/data/prices.js?v=20261202a",
  "js/data/games.js?v=20261202a",
  "js/data/compat.js?v=20261202a",
  "js/data/components.js?v=20261202a",
  "js/data/cooling-cases.js?v=20261202a",
  "js/data/storage.js?v=20261202a",
  "js/data/software.js?v=20261202a",
  "js/data/monitors.js?v=20261202a",
  "js/engine.js?v=20261202a",
  "js/app.js?v=20261202a",
  "js/assistant.js?v=20261202a",
  "js/compare.js?v=20261202a",
  "js/upgrade.js?v=20261202a",
  "js/power.js?v=20261202a",
  "js/library.js?v=20261202a",
  "js/monitors.js?v=20261202a",
  "js/prices-live.js?v=20261202a",
  "js/review.js?v=20261202a",
  "js/hub.js?v=20261202a",
  "js/budget.js?v=20261202a",
  "js/lab.js?v=20261202a",
  "js/setup.js?v=20261202a",
  "js/fit.js?v=20261202a",
  "js/studio.js?v=20261202a",
  "js/specs.js?v=20261202a",
  "js/search.js?v=20261202a",
  "js/qr.js?v=20261202a",
  "js/reports.js?v=20261202a",
  "js/alerts.js?v=20261202a",
  "js/advisor.js?v=20261202a",
  "js/charts.js?v=20261202a",
  "js/smart.js?v=20261202a",
  "js/data.js?v=20261202a",
  "js/builds.js?v=20261202a",
  "js/analyze.js?v=20261202a",
  "js/me.js?v=20261202a",
  "js/tools.js?v=20261202a",
  "js/ux.js?v=20261202a",
  "js/data/prices-live.js?v=20261202a",
  "js/dashboard.js?v=20261202a",
  "js/personal.js?v=20261202a",
  "js/auth.js?v=20261202a",
  "js/community.js?v=20261202a",
  "js/analytics.js?v=20261202a",
  "js/export.js?v=20261202a",
  "js/theme.js?v=20261202a",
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
