/* ============================================================
 * UPGRADE IMPACT - what a single part swap does to the build.
 * Pure math over the benchmark and game layers with the same
 * engine the calculator uses: average FPS across the game list,
 * the bottleneck shift, and the cost per frame gained. Nothing
 * here is a measurement; every number comes from the relative
 * scores, so the view labels them as estimates.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, eng = BCP.engine, el = ui.el;
  var B = BCP.benchmarks;
  var RES = [["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]];
  var WL = [["gaming", "Gaming"], ["streaming", "Streaming"], ["productivity", "Productivity"]];

  function cur() { return BCP.getSelection ? BCP.getSelection() : {}; }
  function benchOf(kind, id) { return kind === "cpu" ? (B.cpu[id] || null) : null; }
  function gpuScoreOf(id) { return B.gpu[id] == null ? 0 : B.gpu[id]; }
  function priceOf(kind, id) {
    var pl = BCP.pricesLive && BCP.pricesLive[kind];
    if (pl && pl[id] && pl[id].week_close != null) return pl[id].week_close;
    var pr = BCP.prices && BCP.prices[kind];
    if (pr && pr[id] != null) return typeof pr[id] === "number" ? pr[id] : (pr[id].priceUSD || null);
    return null;
  }
  function usable(kind) {
    var all = listOf(kind);
    var now = all.filter(function (p) { return !p.mobile && !p.legacy && priceOf(kind, p.id) != null; });
    return now.length ? now : all;
  }
  function listOf(kind) { return kind === "cpu" ? BCP.cpus.items : BCP.gpus.items; }
  function itemOf(kind, id) {
    var list = listOf(kind);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function avgFps(cpuBench, gpuScore, res, wl, vram) {
    if (!cpuBench || !gpuScore) return 0;
    var sum = 0, n = 0;
    BCP.games.items.forEach(function (g) {
      sum += eng.gameFps(g, cpuBench.gaming, gpuScore, res, wl, vram || 0); n++;
    });
    return n ? sum / n : 0;
  }
  function bneck(cpuBench, gpuScore, res, wl, cpuHw) {
    if (!cpuBench || !gpuScore) return { pct: 0, limiter: "-" };
    var b = eng.bottleneck(cpuBench, gpuScore, res, wl, cpuHw) || {};
    return { pct: b.pct == null ? 0 : b.pct, limiter: b.limiter || "-" };
  }
  function limiterLabel(l) {
    if (l === "gpu") return "Graphics card";
    if (l === "cpu") return "Processor";
    if (l === "balanced") return "Balanced";
    return l === "-" ? "-" : l;
  }
  function pctDelta(a, b) {
    if (!a) return "-";
    var d = (b - a) / a * 100;
    return (d > 0 ? "+" : "") + d.toFixed(0) + "%";
  }
  function table(box, head, rows, onRow) {
    var t = el("table", "cmp-table lab-table"), h = el("tr");
    head.forEach(function (x) { h.appendChild(el("th", null, x)); });
    t.appendChild(h);
    rows.forEach(function (r, ri) {
      var tr = el("tr");
      r.forEach(function (c, i) { tr.appendChild(el(i ? "td" : "th", i ? null : "ltr", String(c))); });
      if (onRow) { tr.className = "card-row"; tr.addEventListener("click", function () { onRow(ri); }); }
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
  function narrow(node) { node.style.maxWidth = "460px"; return node; }

  // ---------- 1. swap impact ----------
  function swapTab(box) {
    var st = ui.get("up.impact", { kind: "gpu", part: "", res: "p1440", wl: "gaming" });
    var P = ui.panel("What one swap does", "Pick a part from the catalog and see the build with it installed");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      var s = cur();
      var cpu = s.cpu, gpu = s.gpu;
      if (!cpu || !gpu) { ui.empty(out, "Pick a processor and a graphics card first.", "The calculator keeps your current build.", "Open the calculator", function () { location.hash = ""; document.querySelector('.tab-btn[data-view="calc"]').click(); }); return; }

      var row = el("div", "cmp-controls"); out.appendChild(row);
      row.appendChild(ui.field("Swap", ui.select([["gpu", "Graphics card"], ["cpu", "Processor"]], st.kind, function (v) { st.kind = v; st.part = ""; ui.set("up.impact", st); draw(); })));
      var list = usable(st.kind).slice().sort(function (a, b) { return (priceOf(st.kind, a.id) || 0) - (priceOf(st.kind, b.id) || 0); });
      var curId = st.kind === "cpu" ? cpu.id : gpu.id;
      if (!st.part) {
        var basePrice = priceOf(st.kind, st.kind === "cpu" ? cpu.id : gpu.id) || 0;
        for (var i = 0; i < list.length; i++) if ((priceOf(st.kind, list[i].id) || 0) > basePrice * 1.3) { st.part = list[i].id; break; }
        if (!st.part) st.part = list[list.length - 1].id;
      }
      row.appendChild(ui.field("Candidate", ui.select(list.map(function (p) { return [p.id, p.name + " - " + ui.usd(priceOf(st.kind, p.id) || 0)]; }), st.part, function (v) { st.part = v; ui.set("up.impact", st); draw(); })));
      row.appendChild(ui.field("Resolution", ui.select(RES, st.res, function (v) { st.res = v; ui.set("up.impact", st); draw(); })));
      row.appendChild(ui.field("Workload", ui.select(WL, st.wl, function (v) { st.wl = v; ui.set("up.impact", st); draw(); })));

      var cand = itemOf(st.kind, st.part);
      if (!cand) { ui.empty(out, "That part is not in the catalog any more.", "Pick another candidate.", null, null); return; }

      var cpuBenchNow = B.cpu[cpu.id], gpuNow = gpuScoreOf(gpu.id);
      var cpuBenchNew = st.kind === "cpu" ? B.cpu[cand.id] : cpuBenchNow;
      var gpuNew = st.kind === "gpu" ? gpuScoreOf(cand.id) : gpuNow;
      var vramNow = gpu.vramGB || 0, vramNew = st.kind === "gpu" ? (cand.vramGB || 0) : vramNow;
      var fpsNow = avgFps(cpuBenchNow, gpuNow, st.res, st.wl, vramNow);
      var fpsNew = avgFps(cpuBenchNew, gpuNew, st.res, st.wl, vramNew);
      var bNow = bneck(cpuBenchNow, gpuNow, st.res, st.wl, cpu);
      var bNew = bneck(cpuBenchNew, gpuNew, st.res, st.wl, st.kind === "cpu" ? cand : cpu);
      var priceNow = priceOf(st.kind, st.kind === "cpu" ? cpu.id : gpu.id);
      var priceCand = priceOf(st.kind, cand.id);
      var cost = Math.max(0, (priceCand || 0) - (priceNow || 0));
      var gain = fpsNew - fpsNow;
      var perFrame = gain > 0.05 ? ui.usd(cost / gain, 2) : "-";

      stats(out, [
        ["Average FPS now", fpsNow.toFixed(0)],
        ["With " + cand.name, fpsNew.toFixed(0)],
        ["Change", pctDelta(fpsNow, fpsNew)],
        ["Cost to change", ui.usd(cost)],
        ["Cost per extra frame", perFrame]
      ]);

      table(out, ["Check", "Now", "With " + cand.name, "Change"], [
        ["Average FPS", fpsNow.toFixed(0), fpsNew.toFixed(0), pctDelta(fpsNow, fpsNew)],
        ["Bottleneck", Math.round(bNow.pct) + "%", Math.round(bNew.pct) + "%", (Math.round(bNew.pct) - Math.round(bNow.pct) > 0 ? "+" : "") + (Math.round(bNew.pct) - Math.round(bNow.pct)) + " pts"],
        ["Limited by", limiterLabel(bNow.limiter), limiterLabel(bNew.limiter), bNow.limiter === bNew.limiter ? "No change" : "Moves"],
        ["Price", ui.usd(priceNow || 0), ui.usd(priceCand || 0), cost ? ui.usd(cost) : "-"]
      ]);

      out.appendChild(ui.note("Averages are across the " + BCP.games.items.length + " games in the database at " + (st.res === "p2160" ? "4K" : st.res === "p1440" ? "1440p" : "1080p") + ", " + (st.wl === "productivity" ? "productivity load" : st.wl === "streaming" ? "while streaming" : "gaming") + ". Estimates from relative scores, not measurements."));
      out.appendChild(ui.note("Cost is the catalog price difference only. A processor swap that changes socket also needs a board and memory, which the Upgrade tab prices."));
      if (st.kind === "cpu" && cpu.socket !== cand.socket) out.appendChild(ui.note("This processor uses " + cand.socket + " and yours uses " + cpu.socket + ", so the swap needs a new motherboard."));
    }
    draw();
  }

  // ---------- 2. two candidates ----------
  function pairTab(box) {
    var st = ui.get("up.pair", { kind: "gpu", a: "", b: "", res: "p1440", wl: "gaming" });
    var P = ui.panel("Two candidates side by side", "Same build, two different parts, one table");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      var s = cur();
      if (!s.cpu || !s.gpu) { ui.empty(out, "Pick a processor and a graphics card first.", "The calculator keeps your current build.", "Open the calculator", function () { document.querySelector('.tab-btn[data-view="calc"]').click(); }); return; }
      var list = usable(st.kind).slice().sort(function (a, b) { return (priceOf(st.kind, a.id) || 0) - (priceOf(st.kind, b.id) || 0); });
      if (!itemOf(st.kind, st.a)) st.a = list[0].id;
      if (!itemOf(st.kind, st.b)) st.b = list[Math.floor(list.length / 2)].id;

      var row = el("div", "cmp-controls"); out.appendChild(row);
      row.appendChild(ui.field("Compare", ui.select([["gpu", "Graphics cards"], ["cpu", "Processors"]], st.kind, function (v) { st.kind = v; st.a = ""; st.b = ""; ui.set("up.pair", st); draw(); })));
      row.appendChild(ui.field("First", ui.select(list.map(function (p) { return [p.id, p.name + " - " + ui.usd(priceOf(st.kind, p.id) || 0)]; }), st.a, function (v) { st.a = v; ui.set("up.pair", st); draw(); })));
      row.appendChild(ui.field("Second", ui.select(list.map(function (p) { return [p.id, p.name + " - " + ui.usd(priceOf(st.kind, p.id) || 0)]; }), st.b, function (v) { st.b = v; ui.set("up.pair", st); draw(); })));
      row.appendChild(ui.field("Resolution", ui.select(RES, st.res, function (v) { st.res = v; ui.set("up.pair", st); draw(); })));
      row.appendChild(ui.field("Workload", ui.select(WL, st.wl, function (v) { st.wl = v; ui.set("up.pair", st); draw(); })));

      var A = itemOf(st.kind, st.a), Bp = itemOf(st.kind, st.b);
      var cpuBench = B.cpu[s.cpu.id];
      function build(p) {
        var cb = st.kind === "cpu" ? B.cpu[p.id] : cpuBench;
        var gs = st.kind === "gpu" ? gpuScoreOf(p.id) : gpuScoreOf(s.gpu.id);
        var vram = st.kind === "gpu" ? (p.vramGB || 0) : (s.gpu.vramGB || 0);
        return { fps: avgFps(cb, gs, st.res, st.wl, vram), b: bneck(cb, gs, st.res, st.wl, st.kind === "cpu" ? p : s.cpu) };
      }
      var ra = build(A), rb = build(Bp);
      var nameA = A.name, nameB = Bp.name;
      table(out, ["Measure", nameA, nameB, "Difference"], [
        ["Price", ui.usd(priceOf(st.kind, A.id) || 0), ui.usd(priceOf(st.kind, Bp.id) || 0), (function () { var d = (priceOf(st.kind, Bp.id) || 0) - (priceOf(st.kind, A.id) || 0); return (d > 0 ? "+" : "") + ui.usd(d); })()],
        ["Relative score", st.kind === "cpu" ? (B.cpu[A.id] ? B.cpu[A.id].gaming : "-") : gpuScoreOf(A.id), st.kind === "cpu" ? (B.cpu[Bp.id] ? B.cpu[Bp.id].gaming : "-") : gpuScoreOf(Bp.id), (function () { var x = st.kind === "cpu" ? (B.cpu[A.id] || {}).gaming : gpuScoreOf(A.id); var y = st.kind === "cpu" ? (B.cpu[Bp.id] || {}).gaming : gpuScoreOf(Bp.id); return x && y ? ((y - x > 0 ? "+" : "") + (y - x)) : "-"; })()],
        ["Average FPS", ra.fps.toFixed(0), rb.fps.toFixed(0), pctDelta(ra.fps, rb.fps)],
        ["Bottleneck", Math.round(ra.b.pct) + "%", Math.round(rb.b.pct) + "%", (Math.round(rb.b.pct) - Math.round(ra.b.pct) > 0 ? "+" : "") + (Math.round(rb.b.pct) - Math.round(ra.b.pct)) + " pts"],
        ["Limited by", limiterLabel(ra.b.limiter), limiterLabel(rb.b.limiter), ra.b.limiter === rb.b.limiter ? "Same" : "Different"],
        ["Cost per frame", ra.fps ? ui.usd((priceOf(st.kind, A.id) || 0) / ra.fps, 2) : "-", rb.fps ? ui.usd((priceOf(st.kind, Bp.id) || 0) / rb.fps, 2) : "-", "-"]
      ]);
      out.appendChild(ui.note("Both columns use your current build with only that one part changed, so the difference is the part, not the platform."));
      out.appendChild(ui.note("Scores and FPS are relative estimates from public benchmark suites and the game list, not measurements."));
    }
    draw();
  }

  BCP.addHub({
    key: "upimpact", label: "Upgrade impact", before: "dash",
    title: "Upgrade impact.",
    intro: "What one part swap actually changes: average FPS across the game list, where the bottleneck moves, and what each extra frame costs.",
    subs: [
      { id: "swap", label: "Swap impact", render: swapTab },
      { id: "pair", label: "Two candidates", render: pairTab }
    ]
  });
})();
