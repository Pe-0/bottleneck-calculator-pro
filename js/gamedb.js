/* ============================================================
 * GAMES AND SOFTWARE - the two databases behind the FPS numbers.
 * Games carry a CPU weight and reference frame rates; software
 * carries vendor memory requirements and how much it leans on the
 * CPU or the GPU. Both are shown against the build in the
 * calculator, with the same engine the rest of the app uses.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, eng = BCP.engine, el = ui.el;
  var RES = [["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]];

  function cur() { return BCP.getSelection ? BCP.getSelection() : {}; }
  function gpuScore(id) { return BCP.benchmarks.gpu[id] == null ? 0 : BCP.benchmarks.gpu[id]; }
  function cpuBench(id) { return BCP.benchmarks.cpu[id] || null; }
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
  function weightLabel(w) {
    if (w == null) return "-";
    if (w >= 0.6) return "Processor heavy";
    if (w >= 0.35) return "Mixed";
    return "Graphics heavy";
  }

  // ---------- 1. games ----------
  function gamesTab(box) {
    var st = ui.get("gd.games", { q: "", sort: "name" });
    var P = ui.panel("Game database", "Reference frame rates for " + BCP.games.items.length + " games");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      var s = cur();
      if (!s.cpu || !s.gpu) {
        ui.empty(out, "Pick a processor and a graphics card first.", "The calculator keeps your current build.", "Open the calculator", function () { document.querySelector('.tab-btn[data-view="calc"]').click(); });
        return;
      }
      var cb = cpuBench(s.cpu.id), gs = gpuScore(s.gpu.id);
      if (!cb || !gs) {
        ui.empty(out, "This pair has no benchmark score yet.", "Pick a part that has one in the calculator.", null, null);
        return;
      }

      var q = el("input"); q.type = "search"; q.placeholder = "Search a game"; q.value = st.q;
      q.addEventListener("input", function () { st.q = q.value; ui.set("gd.games", st); draw(); });
      var tools = el("div", "mk-tools"); tools.appendChild(q); out.appendChild(tools);

      var ql = (st.q || "").toLowerCase();
      var list = BCP.games.items.filter(function (g) { return !ql || g.name.toLowerCase().indexOf(ql) >= 0; });
      if (!list.length) {
        ui.empty(out, "No game matches that search.", "Clear the box to see the whole list.", "Clear search", function () { st.q = ""; ui.set("gd.games", st); draw(); });
        return;
      }

      var fpsOf = function (g, res) { return eng.gameFps(g, cb.gaming, gs, res, "gaming", s.gpu.vramGB || 0); };
      var smooth = list.filter(function (g) { return fpsOf(g, "p1440") >= 60; }).length;
      stats(out, [
        ["Games in the database", list.length],
        ["60 fps or better at 1440p", smooth + " / " + list.length],
        ["Processor", s.cpu.name],
        ["Graphics card", s.gpu.name]
      ]);

      table(out, ["Game", "Load", "1080p", "1440p", "4K", "At 1440p"],
        list.map(function (g) {
          var a = fpsOf(g, "p1080"), b = fpsOf(g, "p1440"), c = fpsOf(g, "p2160");
          return [g.name, weightLabel(g.cpuWeight), a, b, c, b >= 144 ? "Very smooth" : b >= 60 ? "Smooth" : b >= 30 ? "Playable" : "Heavy"];
        }));
      out.appendChild(ui.note("Reference frame rates are the 100/100 pair (RTX 4090 with a 7800X3D) at native resolution on the highest preset, from public benchmark suites. Your numbers are scaled from the relative scores, so they are estimates."));
      out.appendChild(ui.note("Load is how much a game leans on the processor rather than the graphics card, which is why a faster CPU helps some games far more than others."));
    }
    draw();
  }

  // ---------- 2. software ----------
  function softwareTab(box) {
    var P = ui.panel("Software requirements", "Vendor memory requirements for " + BCP.software.items.length + " applications");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      var s = cur();
      if (!s.cpu || !s.gpu) {
        ui.empty(out, "Pick a processor and a graphics card first.", "The calculator keeps your current build.", "Open the calculator", function () { document.querySelector('.tab-btn[data-view="calc"]').click(); });
        return;
      }
      var cb = cpuBench(s.cpu.id), gs = gpuScore(s.gpu.id);
      var ramGB = s.ram && s.ram.capacityGB ? s.ram.capacityGB : 0;
      var meets = 0, leansCpu = 0, leansGpu = 0;
      var rows = BCP.software.items.map(function (sw) {
        var ok = !sw.ramGB || ramGB >= sw.ramGB;
        if (ok) meets++;
        var lean = "Balanced";
        if (sw.gpuImp > sw.cpuImp + 0.15) { lean = "Graphics first"; leansGpu++; }
        else if (sw.cpuImp > sw.gpuImp + 0.15) { lean = "Processor first"; leansCpu++; }
        return [sw.name, sw.category, sw.ramGB ? sw.ramGB + " GB" : "not listed", ramGB ? ramGB + " GB" : "not set", ok ? "Enough memory" : "Short on memory", lean];
      });
      var b = eng.bottleneck(cb, gs, "p1440", "productivity", s.cpu) || {};
      var short = function (n) { return n.replace(/^(AMD|Intel|NVIDIA|GeForce|Radeon)\s+/, ""); };
      stats(out, [
        ["Memory requirement met", meets + " / " + BCP.software.items.length],
        ["Lean on the processor", leansCpu + " apps"],
        ["Lean on the graphics card", leansGpu + " apps"],
        ["Your pair limits at", Math.round(b.pct == null ? 0 : b.pct) + "% " + (b.limiter === "cpu" ? "processor" : b.limiter === "gpu" ? "graphics" : "balanced")]
      ]);
      table(out, ["Application", "Category", "Vendor memory", "Your memory", "Memory check", "Leans on"], rows);
      out.appendChild(ui.note("Memory figures are the vendor's published recommendation where one exists, otherwise a curated guidance figure."));
      out.appendChild(ui.note("Leans on comes from how each application uses the processor and the graphics card, not from the current pair. The pair figure in the cards above is the productivity bottleneck for your build."));
    }
    draw();
  }

  BCP.addHub({
    key: "gamedb", label: "Games & software", before: "dash",
    title: "Games and software.",
    intro: "The two databases behind the numbers: every game with its reference frame rates and processor weight, and every application with its memory requirement checked against your build.",
    subs: [
      { id: "games", label: "Games", render: gamesTab },
      { id: "software", label: "Software", render: softwareTab }
    ]
  });
})();
