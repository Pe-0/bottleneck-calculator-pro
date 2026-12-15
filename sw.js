/* Service worker: cache-first for the app's own static assets so the
 * tool works offline. Data is bundled in the JS files, so the whole
 * calculator keeps working without a connection. */
var CACHE = "bcp-vpl20261215w";
var ASSETS = [
  "./",
  "index.html",
  "css/styles.css?v=pl20261215w",
  "css/rtl.css?v=pl20261215w",
  "js/i18n.js?v=pl20261215w",
  "js/i18n-ar.js?v=pl20261215w",
  "js/data/hardware.js?v=pl20261215w",
  "js/data/benchmarks.js?v=pl20261215w",
  "js/data/prices.js?v=pl20261215w",
  "js/data/games.js?v=pl20261215w",
  "js/data/compat.js?v=pl20261215w",
  "js/data/components.js?v=pl20261215w",
  "js/data/cooling-cases.js?v=pl20261215w",
  "js/data/storage.js?v=pl20261215w",
  "js/data/software.js?v=pl20261215w",
  "js/data/monitors.js?v=pl20261215w",
  "js/engine.js?v=pl20261215w",
  "js/app.js?v=pl20261215w",
  "js/assistant.js?v=pl20261215w",
  "js/compare.js?v=pl20261215w",
  "js/upgrade.js?v=pl20261215w",
  "js/power.js?v=pl20261215w",
  "js/library.js?v=pl20261215w",
  "js/monitors.js?v=pl20261215w",
  "js/prices-live.js?v=pl20261215w",
  "js/review.js?v=pl20261215w",
  "js/hub.js?v=pl20261215w",
  "js/budget.js?v=pl20261215w",
  "js/lab.js?v=pl20261215w",
  "js/setup.js?v=pl20261215w",
  "js/fit.js?v=pl20261215w",
  "js/studio.js?v=pl20261215w",
  "js/specs.js?v=pl20261215w",
  "js/hwdb.js?v=pl20261215w",
  "js/phist.js?v=pl20261215w",
  "js/why.js?v=pl20261215w",
  "js/draw.js?v=pl20261215w",
  "js/bench.js?v=pl20261215w",
  "js/cards.js?v=pl20261215w",
  "js/upimpact.js?v=pl20261215w",
  "js/datahealth.js?v=pl20261215w",
  "js/gamedb.js?v=pl20261215w",
  "js/validate.js?v=pl20261215w",
  "js/ranking.js?v=pl20261215w",
  "js/a11y.js?v=pl20261215w",
  "js/search.js?v=pl20261215w",
  "js/qr.js?v=pl20261215w",
  "js/reports.js?v=pl20261215w",
  "js/alerts.js?v=pl20261215w",
  "js/advisor.js?v=pl20261215w",
  "js/charts.js?v=pl20261215w",
  "js/smart.js?v=pl20261215w",
  "js/data.js?v=pl20261215w",
  "js/builds.js?v=pl20261215w",
  "js/analyze.js?v=pl20261215w",
  "js/me.js?v=pl20261215w",
  "js/tools.js?v=pl20261215w",
  "js/ux.js?v=pl20261215w",
  "js/data/prices-live.js?v=pl20261215w",
  "js/dashboard.js?v=pl20261215w",
  "js/personal.js?v=pl20261215w",
  "js/auth.js?v=pl20261215w",
  "js/community.js?v=pl20261215w",
  "js/analytics.js?v=pl20261215w",
  "js/export.js?v=pl20261215w",
  "js/theme.js?v=pl20261215w",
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
