/* ============================================================
 * THEME - appearance settings: accent palette, text size, density.
 * Applied as inline CSS variables and body classes, saved on this
 * device only (localStorage). Works together with the light/dark
 * toggle from personal.js; re-applies when that toggle flips.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el;
  var KEY = "theme.look";
  /* id, label, dark accent, dark accent-2, light accent, light accent-2 */
  var ACCENTS = [
    ["violet", "Violet Core (default)", "#8b5cf6", "#e879f9", "#7c3aed", "#c026d3"],
    ["ocean", "Ocean Blue", "#3b82f6", "#22d3ee", "#2563eb", "#0891b2"],
    ["emerald", "Emerald", "#10b981", "#a3e635", "#059669", "#65a30d"],
    ["amber", "Amber", "#f59e0b", "#fb7185", "#d97706", "#e11d48"],
    ["rose", "Rose", "#f43f5e", "#c084fc", "#e11d48", "#9333ea"]
  ];
  var SIZES = [["s", "Small", "15px"], ["m", "Default", ""], ["l", "Large", "17.5px"]];
  var DENS = [["roomy", "Comfortable"], ["compact", "Compact"]];
  function st() { return Object.assign({ accent: "violet", size: "m", density: "roomy" }, ui.get(KEY, {})); }
  function apply() {
    var b = document.body; if (!b) return;
    var s = st(), a = ACCENTS.filter(function (x) { return x[0] === s.accent; })[0] || ACCENTS[0];
    var light = b.getAttribute("data-theme") === "light";
    b.style.setProperty("--accent", light ? a[4] : a[2]);
    b.style.setProperty("--accent-2", light ? a[5] : a[3]);
    var sz = SIZES.filter(function (x) { return x[0] === s.size; })[0] || SIZES[1];
    document.documentElement.style.fontSize = sz[2];
    b.classList.toggle("compact", s.density === "compact");
  }
  function chips(list, cur, cb) {
    var d = el("div", "mk-chips");
    list.forEach(function (x) { var b = el("button", "mk-chip" + (cur === x[0] ? " active" : ""), x[1]); b.type = "button"; b.addEventListener("click", function () { cb(x[0]); }); d.appendChild(b); });
    return d;
  }
  function render(box) {
    var s = st();
    function upd(k, v) { var o = st(); o[k] = v; ui.set(KEY, o); apply(); box.innerHTML = ""; render(box); }
    var P = ui.panel("Accent color", "used for highlights, charts and buttons"); box.appendChild(P);
    var sw = el("div", "th-swatches");
    ACCENTS.forEach(function (a) {
      var b = el("button", "th-swatch" + (s.accent === a[0] ? " active" : "")); b.type = "button";
      var dot = el("span", "th-dot"); dot.style.background = "linear-gradient(135deg, " + a[2] + ", " + a[3] + ")";
      b.appendChild(dot); b.appendChild(el("span", null, a[1]));
      b.addEventListener("click", function () { upd("accent", a[0]); });
      sw.appendChild(b);
    });
    P.appendChild(sw);
    var P2 = ui.panel("Text size", "scales the whole app"); box.appendChild(P2);
    P2.appendChild(chips(SIZES.map(function (x) { return [x[0], x[1]]; }), s.size, function (v) { upd("size", v); }));
    var P3 = ui.panel("Density", "compact tightens panels and the sidebar"); box.appendChild(P3);
    P3.appendChild(chips(DENS, s.density, function (v) { upd("density", v); }));
    var r = el("button", "hb-btn ghost", "Reset appearance"); r.type = "button";
    r.addEventListener("click", function () { ui.set(KEY, {}); apply(); box.innerHTML = ""; render(box); });
    box.appendChild(r);
    box.appendChild(ui.note("Appearance is saved on this device only. The light and dark toggle stays in the sidebar."));
  }
  BCP.theme = { apply: apply, render: render };
  document.addEventListener("DOMContentLoaded", function () {
    apply();
    new MutationObserver(function () { apply(); }).observe(document.body, { attributes: true, attributeFilter: ["data-theme"] });
  });
})();
