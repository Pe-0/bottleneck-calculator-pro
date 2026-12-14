/* ============================================================
 * SMART BUILD RANKING - ranks the engine's candidate builds for a
 * budget and use by a weighted score: performance, value, power
 * efficiency and upgrade headroom. Every weight is visible and
 * adjustable, and the view says the scoring is rule-based.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, eng = BCP.engine, el = ui.el;
  var RES = [["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]];
  var USE = [["gaming", "Gaming"], ["content", "Content creation"], ["programming", "Programming"], ["ai", "AI workloads"]];
  var PRIO = [["balanced", "Balanced"], ["perf", "Performance"], ["value", "Value"], ["power", "Efficiency"], ["upgrade", "Upgrade path"]];

  function st() { return ui.get("rk.s", { budget: 1300, use: "gaming", res: "p1440", prio: "balanced" }); }
  function save(s) { ui.set("rk.s", s); }
  function cb(id) { return BCP.benchmarks.cpu[id] || {}; }
  function gs(id) { return BCP.benchmarks.gpu[id] || 0; }
  function short(n) { return String(n == null ? "" : n).replace(/^(AMD|Intel|NVIDIA|GeForce|Radeon)\s+/, ""); }

  var WEIGHTS = {
    balanced: { perf: 0.4, value: 0.3, power: 0.15, upgrade: 0.15 },
    perf: { perf: 0.75, value: 0.1, power: 0.05, upgrade: 0.1 },
    value: { perf: 0.2, value: 0.65, power: 0.05, upgrade: 0.1 },
    power: { perf: 0.25, value: 0.15, power: 0.5, upgrade: 0.1 },
    upgrade: { perf: 0.3, value: 0.1, power: 0.05, upgrade: 0.55 }
  };

  function norm(v, min, max) { return max <= min ? 50 : Math.round((v - min) / (max - min) * 100); }

  function scored(s) {
    var R = BCP.buildRank;
    if (!R) return [];
    var list = R.cands(s.budget, s.use, s.res, 0.6);
    if (!list.length) return [];
    var w = WEIGHTS[s.prio] || WEIGHTS.balanced;
    var effs = list.map(function (b) { return b.score / Math.max(1, b.total); });
    var pw = list.map(function (b) { return b.score / Math.max(1, b.cpu.tdpW + b.gpu.tdpW); });
    var up = list.map(function (b) { var v = 0; if (/AM5|1851/.test(b.cpu.socket)) v += 50; else if (/AM4|1700/.test(b.cpu.socket)) v += 20; v += Math.min(20, (b.mobo.ramSlots || 2) * 5); v += b.mobo.m2Slots >= 3 ? 10 : 4; v += b.mobo.pcie5Gpu ? 5 : 0; return v; });
    var sc = list.map(function (b) { return b.score; });
    var minS = Math.min.apply(null, sc), maxS = Math.max.apply(null, sc);
    var minE = Math.min.apply(null, effs), maxE = Math.max.apply(null, effs);
    var minP = Math.min.apply(null, pw), maxP = Math.max.apply(null, pw);
    var minU = Math.min.apply(null, up), maxU = Math.max.apply(null, up);
    var out = list.map(function (b, i) {
      var parts = {
        perf: norm(sc[i], minS, maxS),
        value: norm(effs[i], minE, maxE),
        power: norm(pw[i], minP, maxP),
        upgrade: norm(up[i], minU, maxU)
      };
      var total = Math.round(parts.perf * w.perf + parts.value * w.value + parts.power * w.power + parts.upgrade * w.upgrade);
      return { b: b, parts: parts, score: total };
    });
    return out.sort(function (a, b) { return b.score - a.score; });
  }

  function render(box) {
    var s = st();
    var P = ui.panel("Smart build ranking", "Candidate builds scored on four weighted measures");
    box.appendChild(P);

    var controls = el("div", "rk-controls");
    controls.appendChild(ui.field("Budget (USD)", ui.number(s.budget, 500, 8000, 50, function (v) { s.budget = v; save(s); draw(); }), "Builds within 60% of this budget are considered."));
    controls.appendChild(ui.field("Use", ui.select(USE, s.use, function (v) { s.use = v; save(s); draw(); })));
    controls.appendChild(ui.field("Resolution", ui.select(RES, s.res, function (v) { s.res = v; save(s); draw(); })));
    controls.appendChild(ui.field("Priority", ui.select(PRIO, s.prio, function (v) { s.prio = v; save(s); draw(); })));
    P.appendChild(controls);

    var out = el("div");
    P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      var rows = scored(s);
      if (!rows.length) {
        ui.empty(out, "No candidate builds at this budget.", "The engine builds part lists from the catalogs, and nothing landed in this range.", "Raise the budget", function () { s.budget = Math.min(8000, s.budget + 300); save(s); draw(); });
        return;
      }
      var w = WEIGHTS[s.prio] || WEIGHTS.balanced;
      var cards = el("div", "pw-stats");
      [["Builds ranked", String(rows.length)], ["Top score", rows[0].score + " / 100"], ["Top build cost", ui.usd(rows[0].b.total)], ["Weights", "P" + Math.round(w.perf * 100) + " V" + Math.round(w.value * 100) + " E" + Math.round(w.power * 100) + " U" + Math.round(w.upgrade * 100)]].forEach(function (c) {
        var card = ui.stat(c[0], c[1]);
        var strong = card.querySelector("strong");
        if (strong) strong.className = (strong.className + " ltr").trim();
        cards.appendChild(card);
      });
      out.appendChild(cards);

      var list = el("div", "chk-list");
      rows.slice(0, 8).forEach(function (r, i) {
        var b = r.b;
        var wrap = el("div", "warn " + (i === 0 ? "ok" : "info"));
        var head = el("div", "chk-head rk-head");
        head.appendChild(el("span", "chk-tag ltr", "#" + (i + 1)));
        head.appendChild(el("strong", "ltr", short(b.cpu.name) + " + " + short(b.gpu.name)));
        head.appendChild(el("span", "chk-tag rk-score ltr", r.score + " / 100"));
        wrap.appendChild(head);
        var d = el("div", "chk-detail");
        d.appendChild(el("span", "ltr", ui.usd(b.total)));
        d.appendChild(el("span", null, " \u00b7 "));
        d.appendChild(el("span", "ltr", (b.ram ? b.ram.capacityGB : 0) + " GB"));
        d.appendChild(el("span", null, " \u00b7 "));
        [["performance", r.parts.perf], ["value", r.parts.value], ["efficiency", r.parts.power], ["upgrade path", r.parts.upgrade]].forEach(function (m, k) {
          if (k) d.appendChild(el("span", null, " \u00b7 "));
          d.appendChild(el("span", null, m[0]));
          d.appendChild(el("span", "ltr", " " + m[1]));
        });
        wrap.appendChild(d);
        var btn = el("button", "empty-btn rk-load", "Load into the calculator");
        btn.type = "button";
        btn.addEventListener("click", function () { BCP.buildRank.load(b, s.res, BCP.buildRank.wlOf(s.use)); });
        wrap.appendChild(btn);
        list.appendChild(wrap);
      });
      out.appendChild(list);
      out.appendChild(ui.note("Scores are rule-based: each build is ranked against the other candidates at this budget on performance, value, efficiency and upgrade headroom, then weighted by the priority you pick. The four measures are shown for every build, so you can see why one came first."));
      out.appendChild(ui.note("Performance is the engine's own score for the chosen use, value is that score per dollar, efficiency is score per watt of processor and graphics draw, and upgrade headroom comes from the platform, memory slots and M.2 count. Prices are the curated snapshot, so they are indicative rather than live quotes."));
    }
    draw();
  }

  BCP.addHub({
    key: "ranking", label: "Ranking", before: "dash",
    title: "Rank the builds.",
    intro: "The engine's candidate builds for a budget and a use, scored on performance, value, efficiency and upgrade headroom, with every weight visible.",
    subs: [{ id: "rank", label: "Smart ranking", render: render }]
  });
})();
