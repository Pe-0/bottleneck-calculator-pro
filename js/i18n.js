/* i18n core: runtime translator + RTL switch.
   Arabic activates via the language button, ?lang=ar or localStorage bcp.lang=ar.
   No visible toggle exists until the Arabic coverage audit is empty. */
(function () {
  "use strict";
  var flag = false;
  try {
    var q = /[?&]lang=(\w+)/.exec(location.search);
    if (q) { if (q[1] === "ar") localStorage.setItem("bcp.lang", "ar"); else localStorage.removeItem("bcp.lang"); }
    flag = localStorage.getItem("bcp.lang") === "ar";
  } catch (e) {}
  var I18N = window.I18N = { active: flag, dict: {}, frags: [], frag: function (o) { for (var k in o) I18N.frags.push([k, o[k]]); I18N.frags.sort(function (a, b) { return b[0].length - a[0].length; }); }, pats: [], pat: function (a) { a.forEach(function (x) { I18N.pats.push([new RegExp(x[0]), x[1]]); }); }, add: function (o) { for (var k in o) I18N.dict[k] = o[k]; } };
  if (!flag) return;
  var de = document.documentElement;
  de.setAttribute("lang", "ar"); de.setAttribute("dir", "rtl"); de.classList.add("is-rtl");
  var AR = "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669";
  var NUMRE = /\d[\d,]*(?:\.\d+)?/g;
  var orig = new WeakMap();
  var SKIP = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, CANVAS: 1 };
  function norm(s) { var nums = []; var k = s.replace(NUMRE, function (m) { nums.push(m); return "#"; }); return { k: k, nums: nums }; }
  function fill(t, nums) { var i = 0; return t.replace(/#/g, function () { return i < nums.length ? nums[i++] : "#"; }); }
  function tr(s) {
    var lead = /^\s*/.exec(s)[0], trail = /\s*$/.exec(s)[0], core = s.trim();
    if (!core) return s;
    var n = norm(core), t = I18N.dict[n.k];
    if (t === undefined) t = I18N.dict[core];
    if (t === undefined) {
      for (var i = 0; i < I18N.pats.length; i++) {
        var m = I18N.pats[i][0].exec(core);
        if (m) { var r = I18N.pats[i][1].replace(/\$(\d)/g, function (_, d) { return tr(m[+d] || ""); }); return lead + r + trail; }
      }
      var g = /^([^:]{2,40}): (.+)$/.exec(core);
      if (g) { var a = tr(g[1]), b2 = tr(g[2]); if ((a !== g[1] || b2 !== g[2]) && !/\b[a-z]{4,}\b/.test((a + " " + b2).replace(/[\u0600-\u06FF]+/g, " ").replace(/\b(https?|www)\S*/g, ""))) return lead + a + ": " + b2 + trail; }
      var out2 = core, hit = false;
      for (var f = 0; f < I18N.frags.length; f++) { if (out2.indexOf(I18N.frags[f][0]) >= 0) { out2 = out2.split(I18N.frags[f][0]).join(I18N.frags[f][1]); hit = true; } }
      if (hit) return lead + out2.replace(/(\d) to (\d)/g, "$1 إلى $2").replace(/(\d)x (\d)/g, "$1x $2") + trail;
      return s;
    }
    return lead + fill(t, n.nums) + trail;
  }
  I18N.t = function (s) { return tr(s); };
  function doText(node) {
    var cur = node.nodeValue, o = orig.get(node);
    if (o && o.out === cur) return;
    var out = tr(cur);
    if (out !== cur) { orig.set(node, { src: cur, out: out }); node.nodeValue = out; }
  }
  var ATTRS = ["placeholder", "title", "aria-label", "alt"];
  function doEl(el) {
    if (el.nodeType !== 1 || SKIP[String(el.tagName).toUpperCase()]) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (v) { var o = tr(v); if (o !== v) el.setAttribute(ATTRS[i], o); }
    }
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || SKIP[String(root.tagName).toUpperCase()]) return;
    doEl(root);
    for (var c = root.firstChild; c; c = c.nextSibling) walk(c);
  }
  var busy = false;
  var mo = new MutationObserver(function (list) {
    if (busy) return; busy = true;
    try {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === "characterData") doText(m.target);
        else if (m.type === "attributes") doEl(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
    } finally { busy = false; }
    mo.takeRecords();
  });
  function start() {
    document.title = tr(document.title);
    busy = true; walk(document.body); busy = false;
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  window.addEventListener("load", function () { setTimeout(start, 0); });
  // native dialogs
  var _a = window.alert, _c = window.confirm, _p = window.prompt;
  window.alert = function (m) { return _a.call(window, tr(String(m))); };
  window.confirm = function (m) { return _c.call(window, tr(String(m))); };
  window.prompt = function (m, d) { return _p.call(window, tr(String(m)), d); };
})();

/* Visible language switch (English <-> Arabic). Choice persists in localStorage bcp.lang. */
(function () {
  "use strict";
  function build() {
    var ar = !!(window.I18N && window.I18N.active);
    function make(cls) {
      var b = document.createElement("button");
      b.type = "button"; b.className = cls; b.setAttribute("data-lang-btn", "1");
      b.textContent = ar ? "English" : "العربية";
      b.setAttribute("aria-label", ar ? "Switch to English" : "التبديل إلى العربية");
      b.setAttribute("lang", ar ? "en" : "ar");
      b.addEventListener("click", function () {
        try { if (ar) localStorage.removeItem("bcp.lang"); else localStorage.setItem("bcp.lang", "ar"); } catch (e) {}
        var u = location.pathname + location.search.replace(/([?&])lang=\w+&?/, "$1").replace(/[?&]$/, "") + location.hash;
        location.href = u;
      });
      return b;
    }
    var foot = document.querySelector(".sidebar-foot");
    if (foot && !foot.querySelector("[data-lang-btn]")) { foot.insertBefore(make("theme-toggle lang-toggle"), foot.firstChild); }
    var nt = document.getElementById("navToggle");
    if (nt && !document.querySelector(".lang-top")) { var t = make("lang-top"); nt.parentNode.insertBefore(t, nt.nextSibling); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
