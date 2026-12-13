/* ============================================================
 * DRAW - power by workload and cooling headroom for the current build.
 * Builds on the power tab's TDP rules (BCP.powerFigures) and the
 * cooler/case layers. Every number is an estimate from rated TDPs.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el;
  var EFF = { Bronze: 0.85, Gold: 0.9, Platinum: 0.92, Titanium: 0.94 };

  function sel() { return BCP.getSelection(); }
  function table(box, head, rows) {
    var t = el("table", "cmp-table lab-table"), h = el("tr");
    head.forEach(function (x) { h.appendChild(el("th", null, x)); });
    t.appendChild(h);
    rows.forEach(function (r) {
      var tr = el("tr");
      r.forEach(function (c, i) { tr.appendChild(el(i ? "td" : "th", i ? null : "ltr", String(c))); });
      t.appendChild(tr);
    });
    var w = el("div", "lab-scroll"); w.appendChild(t); box.appendChild(w);
    return t;
  }
  function stats(box, list) {
    var d = el("div", "pw-stats");
    list.forEach(function (s) {
      var card = ui.stat(s[0], s[1], s[2]);
      var strong = card.querySelector("strong");
      if (strong) strong.className = (strong.className + " ltr").trim();
      d.appendChild(card);
    });
    box.appendChild(d);
    return d;
  }

  // ---------- 1. power by workload ----------
  var LOADS = [
    ["Idle, desktop", 0.10, 0.05],
    ["Browsing and office", 0.25, 0.05],
    ["Gaming", 0.85, 0.90],
    ["Gaming and streaming", 1.00, 0.90],
    ["Rendering and compute", 1.00, 0.95]
  ];

  function drawTab(box) {
    var P = ui.panel("Power by workload", "Estimated draw from rated TDPs, at the wall");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    var s = sel();
    if (!s.cpu || !s.gpu) {
      out.appendChild(ui.note("Pick a processor and a graphics card in the calculator to see the draw."));
      return;
    }
    var fig = BCP.powerFigures(s);
    var rest = fig.rows.reduce(function (a, r) { return a + (r.tag === "CPU" || r.tag === "GPU" ? 0 : r.w); }, 0);
    var eff = s.psu && EFF[s.psu.efficiency] ? EFF[s.psu.efficiency] : 0.9;

    var idleW = Math.round(s.cpu.tdpW * 0.10 + s.gpu.tdpW * 0.05 + rest * 0.4);
    var gameW = Math.round(s.cpu.tdpW * 0.85 + s.gpu.tdpW * 0.90 + rest);
    stats(out, [
      ["Idle", idleW + " W"],
      ["Gaming", gameW + " W"],
      ["Peak estimate", fig.peak + " W"],
      ["PSU efficiency used", s.psu ? s.psu.efficiency : "Gold assumed"]
    ]);

    table(out, ["Workload", "CPU", "Graphics", "Everything else", "Total", "At the wall"],
      LOADS.map(function (l) {
        var cpu = Math.round(s.cpu.tdpW * l[1]), gpu = Math.round(s.gpu.tdpW * l[2]);
        var total = cpu + gpu + (l[0].indexOf("Idle") === 0 ? Math.round(rest * 0.4) : rest);
        return [l[0], cpu + " W", gpu + " W", (l[0].indexOf("Idle") === 0 ? Math.round(rest * 0.4) : rest) + " W", total + " W", Math.round(total / eff) + " W"];
      }));
    out.appendChild(ui.note("CPU and graphics figures are percentages of the rated TDP, and the rest of the build is the power tab's fixed estimates. Wall figures divide by the power supply's 80 Plus class, which is a class average, not a test of your unit."));
    out.appendChild(ui.note("These are estimates from rated TDPs, not measurements. A graphics card can spike well above its TDP for milliseconds."));
  }

  // ---------- 2. cooling headroom ----------
  function coolTab(box) {
    var P = ui.panel("Cooling headroom", "How much cooler your processor needs, and what fits the case");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    var s = sel();
    if (!s.cpu) {
      out.appendChild(ui.note("Pick a processor in the calculator to see the cooling headroom."));
      return;
    }
    var need = s.cpu.tdpW;
    var coolers = BCP.coolers.items.filter(function (c) { return c.sockets.indexOf(s.cpu.socket) >= 0; });
    var fits = coolers.slice().sort(function (a, b) { return a.tdpRatingW - b.tdpRatingW; });
    var enough = fits.filter(function (c) { return c.tdpRatingW >= need; });

    stats(out, [
      ["Processor TDP", need + " W"],
      ["Coolers that fit the socket", fits.length],
      ["Rated for this chip", enough.length],
      ["Your cooler", s.cooler ? s.cooler.name : "Not selected"]
    ]);

    table(out, ["Cooler", "Type", "Rated for", "Headroom", "Height", "Price", "Verdict"],
      fits.map(function (c) {
        var head = Math.round((c.tdpRatingW / need - 1) * 100);
        var verdict = c.tdpRatingW < need ? "Under the chip's TDP" : head < 15 ? "Just enough" : "Comfortable";
        if (s.case_ && c.heightMM && c.heightMM > s.case_.maxCoolerHeightMM) verdict = "Too tall for the case";
        if (s.case_ && c.radiatorMM && c.radiatorMM > s.case_.maxRadiatorMM) verdict = "Radiator too big for the case";
        return [c.name + (s.cooler && s.cooler.id === c.id ? " (in your build)" : ""), c.type,
          c.tdpRatingW + " W", (head > 0 ? "+" : "") + head + "%",
          c.heightMM ? c.heightMM + " mm" : (c.radiatorMM ? c.radiatorMM + " mm radiator" : "-"),
          ui.usd(c.priceUSD), verdict];
      }));
    out.appendChild(ui.note("Cooler ratings are the manufacturer's heat-dissipation class, which is approximate for air towers, so treat a small headroom as tight. Height and radiator limits are the case classes' vendor limits."));
  }

  BCP.addHub({
    key: "draw", label: "Power & cooling", before: "dash",
    title: "Power and cooling.",
    intro: "What the build draws in each kind of work, and whether the cooler you picked is actually rated for the processor.",
    subs: [
      { id: "draw", label: "By workload", render: drawTab },
      { id: "cool", label: "Cooling headroom", render: coolTab }
    ]
  });
})();
