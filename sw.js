/* Service worker: cache-first for the app's own static assets so the
 * tool works offline. Data is bundled in the JS files, so the whole
 * calculator keeps working without a connection. */
var CACHE = "bcp-vpl20261215aj";
var ASSETS = [
  "./",
  "index.html",
  "css/styles.css?v=pl20261215aj",
  "css/rtl.css?v=pl20261215aj",
  "js/i18n.js?v=pl20261215aj",
  "js/i18n-ar.js?v=pl20261215aj",
  "js/data/hardware.js?v=pl20261215aj",
  "js/data/benchmarks.js?v=pl20261215aj",
  "js/data/prices.js?v=pl20261215aj",
  "js/data/games.js?v=pl20261215aj",
  "js/data/compat.js?v=pl20261215aj",
  "js/data/components.js?v=pl20261215aj",
  "js/data/cooling-cases.js?v=pl20261215aj",
  "js/data/storage.js?v=pl20261215aj",
  "js/data/software.js?v=pl20261215aj",
  "js/data/monitors.js?v=pl20261215aj",
  "js/engine.js?v=pl20261215aj",
  "js/app.js?v=pl20261215aj",
  "js/assistant.js?v=pl20261215aj",
  "js/compare.js?v=pl20261215aj",
  "js/upgrade.js?v=pl20261215aj",
  "js/power.js?v=pl20261215aj",
  "js/library.js?v=pl20261215aj",
  "js/monitors.js?v=pl20261215aj",
  "js/prices-live.js?v=pl20261215aj",
  "js/review.js?v=pl20261215aj",
  "js/hub.js?v=pl20261215aj",
  "js/budget.js?v=pl20261215aj",
  "js/lab.js?v=pl20261215aj",
  "js/setup.js?v=pl20261215aj",
  "js/fit.js?v=pl20261215aj",
  "js/studio.js?v=pl20261215aj",
  "js/specs.js?v=pl20261215aj",
  "js/hwdb.js?v=pl20261215aj",
  "js/phist.js?v=pl20261215aj",
  "js/why.js?v=pl20261215aj",
  "js/draw.js?v=pl20261215aj",
  "js/bench.js?v=pl20261215aj",
  "js/cards.js?v=pl20261215aj",
  "js/upimpact.js?v=pl20261215aj",
  "js/datahealth.js?v=pl20261215aj",
  "js/gamedb.js?v=pl20261215aj",
  "js/validate.js?v=pl20261215aj",
  "js/ranking.js?v=pl20261215aj",
  "js/a11y.js?v=pl20261215aj",
  "js/search.js?v=pl20261215aj",
  "js/qr.js?v=pl20261215aj",
  "js/reports.js?v=pl20261215aj",
  "js/alerts.js?v=pl20261215aj",
  "js/advisor.js?v=pl20261215aj",
  "js/charts.js?v=pl20261215aj",
  "js/smart.js?v=pl20261215aj",
  "js/data.js?v=pl20261215aj",
  "js/builds.js?v=pl20261215aj",
  "js/analyze.js?v=pl20261215aj",
  "js/me.js?v=pl20261215aj",
  "js/tools.js?v=pl20261215aj",
  "js/ux.js?v=pl20261215aj",
  "js/data/prices-live.js?v=pl20261215aj",
  "js/dashboard.js?v=pl20261215aj",
  "js/personal.js?v=pl20261215aj",
  "js/auth.js?v=pl20261215aj",
  "js/community.js?v=pl20261215aj",
  "js/analytics.js?v=pl20261215aj",
  "js/export.js?v=pl20261215aj",
  "js/theme.js?v=pl20261215aj",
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
