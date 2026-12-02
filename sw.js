/* Service worker: cache-first for the app's own static assets so the
 * tool works offline. Data is bundled in the JS files, so the whole
 * calculator keeps working without a connection. */
var CACHE = "bcp-v";
var ASSETS = [
  "./",
  "index.html",
<<<<<<< Updated upstream
  "css/styles.css?v=",
  "css/rtl.css?v=",
  "js/i18n.js?v=",
  "js/i18n-ar.js?v=",
  "js/data/hardware.js?v=",
  "js/data/benchmarks.js?v=",
  "js/data/prices.js?v=",
  "js/data/games.js?v=",
  "js/data/compat.js?v=",
  "js/data/components.js?v=",
  "js/data/cooling-cases.js?v=",
  "js/data/storage.js?v=",
  "js/data/software.js?v=",
  "js/data/monitors.js?v=",
  "js/engine.js?v=",
  "js/app.js?v=",
  "js/assistant.js?v=",
  "js/compare.js?v=",
  "js/upgrade.js?v=",
  "js/power.js?v=",
  "js/library.js?v=",
  "js/monitors.js?v=",
  "js/prices-live.js?v=",
  "js/review.js?v=",
  "js/hub.js?v=",
  "js/budget.js?v=",
  "js/lab.js?v=",
  "js/setup.js?v=",
  "js/fit.js?v=",
  "js/studio.js?v=",
  "js/specs.js?v=",
  "js/search.js?v=",
  "js/qr.js?v=",
  "js/reports.js?v=",
  "js/alerts.js?v=",
  "js/advisor.js?v=",
  "js/charts.js?v=",
  "js/smart.js?v=",
  "js/data.js?v=",
  "js/builds.js?v=",
  "js/analyze.js?v=",
  "js/me.js?v=",
  "js/tools.js?v=",
  "js/ux.js?v=",
  "js/data/prices-live.js?v=",
  "js/dashboard.js?v=",
  "js/personal.js?v=",
  "js/auth.js?v=",
  "js/community.js?v=",
  "js/analytics.js?v=",
  "js/export.js?v=",
=======
  "css/styles.css?v=20261201d",
  "css/rtl.css?v=20261201d",
  "js/i18n.js?v=20261129a",
  "js/i18n-ar.js?v=20261129e",
  "js/data/hardware.js?v=20261127y",
  "js/data/benchmarks.js?v=20261127y",
  "js/data/prices.js?v=20261127y",
  "js/data/games.js?v=20261127y",
  "js/data/compat.js?v=20261127y",
  "js/data/components.js?v=20261127y",
  "js/data/cooling-cases.js?v=20261127y",
  "js/data/storage.js?v=20261127y",
  "js/data/software.js?v=20261127y",
  "js/data/monitors.js?v=20261127y",
  "js/engine.js?v=20261127y",
  "js/app.js?v=20261129c",
  "js/assistant.js?v=20261127y",
  "js/compare.js?v=20261127y",
  "js/upgrade.js?v=20261129c",
  "js/power.js?v=20261127y",
  "js/library.js?v=20261127y",
  "js/monitors.js?v=20261127y",
  "js/prices-live.js?v=20261127y",
  "js/review.js?v=20261127y",
  "js/hub.js?v=20261127y",
  "js/budget.js?v=20261127y",
  "js/lab.js?v=20261127y",
  "js/setup.js?v=20261129d",
  "js/fit.js?v=20261201d",
  "js/studio.js?v=20261201d",
  "js/specs.js?v=20261201d",
  "js/search.js?v=20261127y",
  "js/qr.js?v=20261127y",
  "js/reports.js?v=20261127y",
  "js/alerts.js?v=20261127y",
  "js/advisor.js?v=20261127y",
  "js/charts.js?v=20261127y",
  "js/smart.js?v=20261127y",
  "js/data.js?v=20261127y",
  "js/builds.js?v=20261127y",
  "js/analyze.js?v=20261127y",
  "js/me.js?v=20261127y",
  "js/theme.js?v=20261127y",
  "js/tools.js?v=20261127y",
  "js/ux.js?v=20261127y",
  "js/data/prices-live.js?v=20261127y",
  "js/dashboard.js?v=20261127y",
  "js/personal.js?v=20261127y",
  "js/auth.js?v=20261127y",
  "js/community.js?v=20261127y",
  "js/analytics.js?v=20261127y",
  "js/export.js?v=20261127y",
>>>>>>> Stashed changes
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
