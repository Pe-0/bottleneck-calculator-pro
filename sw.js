/* Service worker: cache-first for the app's own static assets so the
 * tool works offline. Data is bundled in the JS files, so the whole
 * calculator keeps working without a connection. */
var CACHE = "bcp-vpl20261215ba";
var ASSETS = [
  "./",
  "index.html",
  "css/styles.css?v=pl20261215ba",
  "css/rtl.css?v=pl20261215ba",
  "js/i18n.js?v=pl20261215ba",
  "js/i18n-ar.js?v=pl20261215ba",
  "js/data/hardware.js?v=pl20261215ba",
  "js/data/benchmarks.js?v=pl20261215ba",
  "js/data/prices.js?v=pl20261215ba",
  "js/data/games.js?v=pl20261215ba",
  "js/data/compat.js?v=pl20261215ba",
  "js/data/components.js?v=pl20261215ba",
  "js/data/cooling-cases.js?v=pl20261215ba",
  "js/data/storage.js?v=pl20261215ba",
  "js/data/software.js?v=pl20261215ba",
  "js/data/monitors.js?v=pl20261215ba",
  "js/engine.js?v=pl20261215ba",
  "js/app.js?v=pl20261215ba",
  "js/assistant.js?v=pl20261215ba",
  "js/compare.js?v=pl20261215ba",
  "js/upgrade.js?v=pl20261215ba",
  "js/power.js?v=pl20261215ba",
  "js/library.js?v=pl20261215ba",
  "js/monitors.js?v=pl20261215ba",
  "js/prices-live.js?v=pl20261215ba",
  "js/review.js?v=pl20261215ba",
  "js/hub.js?v=pl20261215ba",
  "js/budget.js?v=pl20261215ba",
  "js/lab.js?v=pl20261215ba",
  "js/setup.js?v=pl20261215ba",
  "js/fit.js?v=pl20261215ba",
  "js/studio.js?v=pl20261215ba",
  "js/specs.js?v=pl20261215ba",
  "js/hwdb.js?v=pl20261215ba",
  "js/phist.js?v=pl20261215ba",
  "js/why.js?v=pl20261215ba",
  "js/draw.js?v=pl20261215ba",
  "js/bench.js?v=pl20261215ba",
  "js/cards.js?v=pl20261215ba",
  "js/upimpact.js?v=pl20261215ba",
  "js/datahealth.js?v=pl20261215ba",
  "js/gamedb.js?v=pl20261215ba",
  "js/validate.js?v=pl20261215ba",
  "js/ranking.js?v=pl20261215ba",
  "js/a11y.js?v=pl20261215ba",
  "js/search.js?v=pl20261215ba",
  "js/qr.js?v=pl20261215ba",
  "js/reports.js?v=pl20261215ba",
  "js/alerts.js?v=pl20261215ba",
  "js/advisor.js?v=pl20261215ba",
  "js/charts.js?v=pl20261215ba",
  "js/smart.js?v=pl20261215ba",
  "js/data.js?v=pl20261215ba",
  "js/builds.js?v=pl20261215ba",
  "js/analyze.js?v=pl20261215ba",
  "js/me.js?v=pl20261215ba",
  "js/tools.js?v=pl20261215ba",
  "js/ux.js?v=pl20261215ba",
  "js/data/prices-live.js?v=pl20261215ba",
  "js/dashboard.js?v=pl20261215ba",
  "js/personal.js?v=pl20261215ba",
  "js/auth.js?v=pl20261215ba",
  "js/community.js?v=pl20261215ba",
  "js/analytics.js?v=pl20261215ba",
  "js/export.js?v=pl20261215ba",
  "js/theme.js?v=pl20261215ba",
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
