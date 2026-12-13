/* ============================================================
 * WHY - bottleneck explanation, rendering shift by resolution and a
 * data-confidence score. Everything comes from the engine and the
 * benchmark/catalog layers; nothing here is a measurement.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, eng = BCP.engine, el = ui.el;
  var RES = [["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]];

  function sel() { return BCP.getSelection(); }
  function cb(c) { return c ? BCP.benchmarks.cpu[c.id] : null; }
  function gsc(g) { return g ? BCP.benchmarks.gpu[g.id] : null; }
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
  function limiterName(l) { return l === "gpu" ? "Graphics card" : l === "cpu" ? "Processor" : "Balanced"; }

  function result(s, res) {
    var c = cb(s.cpu), g = gsc(s.gpu);
    if (!c || !g) return null;
    return eng.bottleneck(c, g, res, s.workload, s.cpu);
  }

  // ---------- 1. explanation ----------
  function explainTab(box) {
    var st = ui.get("why.main", { res: "" });
    var P = ui.panel("Why this build bottlenecks", "Plain reading of the balance between your CPU and graphics card");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      var s = sel(), res = st.res || s.res;
      var r = result(s, res);
      if (!r) {
        out.appendChild(ui.note("Pick a processor and a graphics card in the calculator to see the explanation."));
        return;
      }
      stats(out, [
        ["Limiter", limiterName(r.limiter)],
        ["Bottleneck", r.pct + "%"],
        ["CPU score needed", r.requiredCpuScore],
        ["Your CPU score", r.cpuScore]
      ]);

      var helps = r.limiter === "gpu"
        ? ["A faster graphics card is the only thing that raises the frame ceiling here.",
           "Lowering resolution or settings buys frames because the card is what runs out first.",
           "A faster processor will not add frames in this pairing."]
        : r.limiter === "cpu"
          ? ["A faster processor, or one with more cores, closes the gap.",
             "Raising resolution moves the load onto the graphics card and hides part of a CPU limit.",
             "Lowering settings below this point mostly adds CPU work, not frames."]
          : ["The two are close enough that neither one holds the other back.",
             "Any upgrade you make next will show up as a real gain."];
      out.appendChild(el("h3", null, "What this means"));
      var ul = el("ul", "hb-list");
      helps.forEach(function (t) { ul.appendChild(el("li", null, t)); });
      out.appendChild(ul);

      out.appendChild(el("h3", null, "How the limit shifts with resolution"));
      table(out, ["Resolution", "Limiter", "Bottleneck"],
        RES.map(function (x) {
          var rr = result(s, x[0]);
          return [x[1], limiterName(rr.limiter), rr.pct + "%"];
        }));
      out.appendChild(ui.note("Bottleneck percentages compare the CPU's score with the score the card needs at that resolution. They are estimates from curated relative-performance data, not measurements."));
      out.appendChild(ui.note("This is a rule-based reading of the two scores, not a machine-learning model."));
    }
    draw();
  }

  // ---------- 2. confidence ----------
  function confidenceTab(box) {
    var P = ui.panel("How much to trust this result", "Where the numbers come from, and what is missing");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    var s = sel(), c = cb(s.cpu), g = gsc(s.gpu);
    var rows = [], score = 100;
    function add(what, effect, why) { rows.push([what, effect, why]); score -= effect; }

    if (!c) add("Processor benchmark", 40, "No benchmark entry for this CPU."); else add("Processor benchmark", 0, "Benchmark entry present.");
    if (!g) add("Graphics benchmark", 40, "No benchmark entry for this card."); else add("Graphics benchmark", 0, "Benchmark entry present.");
    if (s.cpu && s.cpu.legacy) add("Processor data", 12, "Legacy chip: scores are estimates."); else add("Processor data", 0, "Current part.");
    if (s.gpu && s.gpu.legacy) add("Graphics data", 12, "Legacy card: scores are estimates."); else add("Graphics data", 0, "Current part.");
    if (s.gpu && s.gpu.mobile) add("Laptop part", 10, "Laptop parts vary a lot between chassis.");
    if (s.cpu && s.cpu.mobile) add("Laptop part", 10, "Laptop parts vary a lot between chassis.");
    if (s.ram && s.ram.est) add("Memory price", 6, "Memory price is an estimate, not a feed price."); else add("Memory price", 0, "Priced from the feed or a curated snapshot.");
    if (s.cpu && s.cpu.tdpW == null) add("Processor power", 5, "TDP is not recorded for this chip."); else add("Processor power", 0, "TDP recorded.");
    if (!s.ram) add("Memory", 4, "No memory kit selected, so memory speed is not part of the reading."); else add("Memory", 0, "Memory kit selected.");
    if (score < 0) score = 0;

    stats(out, [
      ["Confidence", score + "%"],
      ["Checks passed", rows.length === 0 ? "All" : (rows.length) + " gaps"],
      ["Benchmark layer", (BCP.benchmarks.meta && BCP.benchmarks.meta.asOf) || "n/a"],
      ["Hardware layer", (BCP.cpus.meta && BCP.cpus.meta.asOf) || "n/a"]
    ]);
    table(out, ["What", "Points off", "Why"], rows.map(function (r) { return [r[0], r[1] ? "-" + r[1] : "Pass", r[2]]; }));
    out.appendChild(ui.note("The score only describes how well the catalog covers this build. It does not make the estimate more precise than the benchmark data underneath it."));
  }

  BCP.addHub({
    key: "why", label: "Why", before: "dash",
    title: "Why this build bottlenecks.",
    intro: "The plain reading behind the percentage: which part runs out first, how that changes with resolution, and how far the catalog data can be trusted.",
    subs: [
      { id: "explain", label: "Explanation", render: explainTab },
      { id: "confidence", label: "Confidence", render: confidenceTab }
    ]
  });
})();
