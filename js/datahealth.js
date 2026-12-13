/* ============================================================
 * DATA HEALTH - what each data layer is, how old it is, how much
 * of the catalog it covers, and where the gaps are. Reads the
 * meta block every layer already carries, so nothing here is a
 * new claim: it is the app showing its own provenance.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el;
  var PL = BCP.pricesLive, B = BCP.benchmarks;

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
  function metaOf(layer) { return (layer && layer.meta) || {}; }
  function priceOf(kind, id) {
    var pl = PL && PL[kind];
    if (pl && pl[id] && pl[id].week_close != null) return pl[id].week_close;
    var pr = BCP.prices && BCP.prices[kind];
    if (pr && pr[id] != null) return typeof pr[id] === "number" ? pr[id] : (pr[id].priceUSD || null);
    return null;
  }

  // ---------- 1. layers ----------
  function layersTab(box) {
    var P = ui.panel("Data layers", "Every layer the app reads, with its as-of date and confidence");
    box.appendChild(P);

    var L = [
      ["Processors", BCP.cpus],
      ["Graphics cards", BCP.gpus],
      ["Motherboards", BCP.motherboards],
      ["Memory kits", BCP.memoryKits],
      ["Cases", BCP.cases],
      ["CPU coolers", BCP.coolers],
      ["Storage", BCP.storage],
      ["Power supplies", BCP.psus],
      ["Monitors", BCP.monitors],
      ["Games", BCP.games],
      ["Software requirements", BCP.software]
    ];
    function trim(v, n) { v = String(v || "not recorded"); return v.length > n ? v.slice(0, n - 1).trim() + "\u2026" : v; }
    var rows = L.map(function (x) {
      var m = metaOf(x[1]);
      return [x[0], (x[1].items || []).length, trim(m.asOf, 26), trim(m.confidence, 34), trim(m.source, 46)];
    });
    rows.push(["Benchmark scores", "64 CPUs / 35 GPUs", trim(B.meta.asOf, 26), trim(B.meta.confidence, 34), trim(B.meta.source, 46)]);
    rows.push(["Price snapshots", Object.keys(BCP.prices.cpu || {}).length + " CPUs, " + Object.keys(BCP.prices.gpu || {}).length + " GPUs", trim(BCP.prices.meta.asOf, 26), trim(BCP.prices.meta.confidence, 34), trim(BCP.prices.meta.source, 46)]);
    rows.push(["Weekly retail feed", (PL.meta.weeksInHistory || []).length + " weeks", trim(PL.meta.from, 26), trim(PL.meta.license, 34), trim(PL.meta.source, 46)]);
    rows.push(["Compatibility rules", "1 rule set", trim(BCP.compat.meta.asOf, 26), "rules, not measurements", "vendor chipset and platform specs"]);

    table(P, ["Layer", "Items", "As of", "Confidence", "Source"], rows);
    P.appendChild(ui.note("A layer is only as good as its date. Prices move weekly, specs move with new releases, and anything marked low confidence is an estimate rather than a listing."));
    P.appendChild(ui.note("Sources are shortened here. The full source text for every layer sits on the Data sources and methodology page linked at the foot of the app."));
  }

  // ---------- 2. coverage ----------
  function coverageTab(box) {
    var P = ui.panel("Coverage", "How much of each catalog actually has the numbers a calculation needs");
    box.appendChild(P);

    var CATS = [
      ["CPUs", "cpu", BCP.cpus.items, true],
      ["Graphics cards", "gpu", BCP.gpus.items, true],
      ["Motherboards", "mobo", BCP.motherboards.items, false],
      ["Memory kits", "ram", BCP.memoryKits.items, false],
      ["SSDs", "ssd", BCP.storage.items, false],
      ["Power supplies", "psu", BCP.psus.items, false],
      ["Cases", "pcase", BCP.cases.items, false]
    ];
    var rows = [], totalItems = 0, totalPriced = 0, totalHist = 0;
    CATS.forEach(function (c) {
      var items = c[2], priced = 0, hist = 0;
      items.forEach(function (it) {
        if (priceOf(c[1], it.id) != null) priced++;
        var s = (PL.history && PL.history[c[1]] && PL.history[c[1]][it.id]) || [];
        if (s.length > 1) hist++;
      });
      totalItems += items.length; totalPriced += priced; totalHist += hist;
      var scored = "";
      if (c[3]) {
        var n = 0;
        items.forEach(function (it) { if (c[1] === "cpu" ? BCP.benchmarks.cpu[it.id] : BCP.benchmarks.gpu[it.id] != null) n++; });
        scored = n + " of " + items.length;
      } else {
        scored = "-";
      }
      rows.push([c[0], items.length, priced, items.length - priced, hist, scored]);
    });

    stats(P, [
      ["Parts in the catalogs", ui.num(totalItems)],
      ["With a price", ui.num(totalPriced)],
      ["With a weekly series", ui.num(totalHist)],
      ["Layers read", "15"]
    ]);
    table(P, ["Catalog", "Parts", "With a price", "Price gaps", "Weekly series", "Benchmark score"], rows);
    P.appendChild(ui.note("A price gap means the part is priced from the curated snapshot layer instead of the weekly feed, or has no price at all and is left out of cost comparisons."));
    P.appendChild(ui.note("A weekly series needs more than one week of data before a line can be drawn, so a part with one week shows its current week only."));
    P.appendChild(ui.note("Benchmark coverage is what the rankings and the calculator can score. Parts without a score are excluded from rankings rather than guessed."));
  }

  BCP.addHub({
    key: "datahealth", label: "Data health", before: "dash",
    title: "Data health.",
    intro: "Where every number in the app comes from, how old it is, and which parts of the catalog are thin. The same provenance the data layers carry, shown instead of hidden.",
    subs: [
      { id: "layers", label: "Layers", render: layersTab },
      { id: "coverage", label: "Coverage", render: coverageTab }
    ]
  });
})();
