/* Service worker: cache-first for the app's own static assets so the
 * tool works offline. Data is bundled in the JS files, so the whole
 * calculator keeps working without a connection. */
var CACHE = "bcp-vpl20261213k";
var ASSETS = [
  "./",
  "index.html",
  "css/styles.css?v=pl20261213k",
  "css/rtl.css?v=pl20261213k",
  "js/i18n.js?v=pl20261213k",
  "js/i18n-ar.js?v=pl20261213k",
  "js/data/hardware.js?v=pl20261213k",
  "js/data/benchmarks.js?v=pl20261213k",
  "js/data/prices.js?v=pl20261213k",
  "js/data/games.js?v=pl20261213k",
  "js/data/compat.js?v=pl20261213k",
  "js/data/components.js?v=pl20261213k",
  "js/data/cooling-cases.js?v=pl20261213k",
  "js/data/storage.js?v=pl20261213k",
  "js/data/software.js?v=pl20261213k",
  "js/data/monitors.js?v=pl20261213k",
  "js/engine.js?v=pl20261213k",
  "js/app.js?v=pl20261213k",
  "js/assistant.js?v=pl20261213k",
  "js/compare.js?v=pl20261213k",
  "js/upgrade.js?v=pl20261213k",
  "js/power.js?v=pl20261213k",
  "js/library.js?v=pl20261213k",
  "js/monitors.js?v=pl20261213k",
  "js/prices-live.js?v=pl20261213k",
  "js/review.js?v=pl20261213k",
  "js/hub.js?v=pl20261213k",
  "js/budget.js?v=pl20261213k",
  "js/lab.js?v=pl20261213k",
  "js/setup.js?v=pl20261213k",
  "js/fit.js?v=pl20261213k",
  "js/studio.js?v=pl20261213k",
  "js/specs.js?v=pl20261213k",
  "js/hwdb.js?v=pl20261213k",
  "js/phist.js?v=pl20261213k",
  "js/why.js?v=pl20261213k",
  "js/draw.js?v=pl20261213k",
  "js/bench.js?v=pl20261213k",
  "js/cards.js?v=pl20261213k",
  "js/upimpact.js?v=pl20261213k",
  "js/datahealth.js?v=pl20261213k",
  "js/a11y.js?v=pl20261213k",
  "js/search.js?v=pl20261213k",
  "js/qr.js?v=pl20261213k",
  "js/reports.js?v=pl20261213k",
  "js/alerts.js?v=pl20261213k",
  "js/advisor.js?v=pl20261213k",
  "js/charts.js?v=pl20261213k",
  "js/smart.js?v=pl20261213k",
  "js/data.js?v=pl20261213k",
  "js/builds.js?v=pl20261213k",
  "js/analyze.js?v=pl20261213k",
  "js/me.js?v=pl20261213k",
  "js/tools.js?v=pl20261213k",
  "js/ux.js?v=pl20261213k",
  "js/data/prices-live.js?v=pl20261213k",
  "js/dashboard.js?v=pl20261213k",
  "js/personal.js?v=pl20261213k",
  "js/auth.js?v=pl20261213k",
  "js/community.js?v=pl20261213k",
  "js/analytics.js?v=pl20261213k",
  "js/export.js?v=pl20261213k",
  "js/theme.js?v=pl20261213k",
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
