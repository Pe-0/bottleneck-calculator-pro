/* Service worker: cache-first for the app's own static assets so the
 * tool works offline. Data is bundled in the JS files, so the whole
 * calculator keeps working without a connection. */
var CACHE = "bcp-vpl20261216bu";
var ASSETS = [
  "./",
  "index.html",
  "css/styles.css?v=pl20261216bu",
  "css/rtl.css?v=pl20261216bu",
  "js/i18n.js?v=pl20261216bu",
  "js/i18n-ar.js?v=pl20261216bu",
  "js/data/hardware.js?v=pl20261216bu",
  "js/data/benchmarks.js?v=pl20261216bu",
  "js/data/prices.js?v=pl20261216bu",
  "js/data/games.js?v=pl20261216bu",
  "js/data/compat.js?v=pl20261216bu",
  "js/data/components.js?v=pl20261216bu",
  "js/data/cooling-cases.js?v=pl20261216bu",
  "js/data/storage.js?v=pl20261216bu",
  "js/data/software.js?v=pl20261216bu",
  "js/data/monitors.js?v=pl20261216bu",
  "js/engine.js?v=pl20261216bu",
  "js/app.js?v=pl20261216bu",
  "js/assistant.js?v=pl20261216bu",
  "js/compare.js?v=pl20261216bu",
  "js/upgrade.js?v=pl20261216bu",
  "js/power.js?v=pl20261216bu",
  "js/library.js?v=pl20261216bu",
  "js/monitors.js?v=pl20261216bu",
  "js/prices-live.js?v=pl20261216bu",
  "js/review.js?v=pl20261216bu",
  "js/hub.js?v=pl20261216bu",
  "js/budget.js?v=pl20261216bu",
  "js/lab.js?v=pl20261216bu",
  "js/setup.js?v=pl20261216bu",
  "js/fit.js?v=pl20261216bu",
  "js/studio.js?v=pl20261216bu",
  "js/specs.js?v=pl20261216bu",
  "js/hwdb.js?v=pl20261216bu",
  "js/phist.js?v=pl20261216bu",
  "js/why.js?v=pl20261216bu",
  "js/draw.js?v=pl20261216bu",
  "js/bench.js?v=pl20261216bu",
  "js/cards.js?v=pl20261216bu",
  "js/upimpact.js?v=pl20261216bu",
  "js/datahealth.js?v=pl20261216bu",
  "js/gamedb.js?v=pl20261216bu",
  "js/validate.js?v=pl20261216bu",
  "js/ranking.js?v=pl20261216bu",
  "js/a11y.js?v=pl20261216bu",
  "js/search.js?v=pl20261216bu",
  "js/qr.js?v=pl20261216bu",
  "js/reports.js?v=pl20261216bu",
  "js/alerts.js?v=pl20261216bu",
  "js/advisor.js?v=pl20261216bu",
  "js/charts.js?v=pl20261216bu",
  "js/smart.js?v=pl20261216bu",
  "js/data.js?v=pl20261216bu",
  "js/builds.js?v=pl20261216bu",
  "js/analyze.js?v=pl20261216bu",
  "js/me.js?v=pl20261216bu",
  "js/tools.js?v=pl20261216bu",
  "js/ux.js?v=pl20261216bu",
  "js/data/prices-live.js?v=pl20261216bu",
  "js/dashboard.js?v=pl20261216bu",
  "js/personal.js?v=pl20261216bu",
  "js/auth.js?v=pl20261216bu",
  "js/community.js?v=pl20261216bu",
  "js/analytics.js?v=pl20261216bu",
  "js/export.js?v=pl20261216bu",
  "js/theme.js?v=pl20261216bu",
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
