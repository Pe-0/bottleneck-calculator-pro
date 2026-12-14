/* ============================================================
 * BUILD VALIDATION - a checklist run against the build in the
 * calculator. Every rule is a deterministic check over the compat
 * rules layer and the engine: socket and memory match, clearance,
 * power headroom, balance, memory capacity and data confidence.
 * Nothing here is a vendor certification and the view says so.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, eng = BCP.engine, el = ui.el;
  var RES = [["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]];

  function cur() { return BCP.getSelection ? BCP.getSelection() : {}; }
  function gpuScore(id) { return BCP.benchmarks.gpu[id] == null ? 0 : BCP.benchmarks.gpu[id]; }
  function cpuBench(id) { return BCP.benchmarks.cpu[id] || null; }
  function short(n) { return String(n == null ? "" : n).replace(/^(AMD|Intel|NVIDIA|GeForce|Radeon)\s+/, ""); }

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

  // One rule result: { group, name, status, detail, fix }
  function run(s) {
    var out = [];
    function add(group, name, status, detail, fix, fact) { out.push({ group: group, name: name, status: status, detail: detail, fix: fix || "", fact: fact || "" }); }

    if (!s.cpu || !s.gpu) {
      add("Parts", "Processor and graphics card", "fail", "The calculator has no processor or graphics card selected, so nothing else can be checked.", "Pick both in the calculator.");
      return out;
    }

    // ---- Fit ----
    if (!s.mobo) add("Fit", "Motherboard", "fail", "No motherboard selected, so socket, memory type and slot checks cannot run.", "Pick a motherboard in the calculator.");
    else {
      add("Fit", "Processor fits the board",
        s.mobo.socket === s.cpu.socket ? "pass" : "fail",
        s.mobo.socket === s.cpu.socket ? "The processor socket and the board socket match." : "The processor does not fit this board's socket.",
        s.mobo.socket === s.cpu.socket ? "" : "Choose a board with the processor's socket.",
        s.cpu.socket + " \u2192 " + s.mobo.socket + " \u00b7 " + s.mobo.name);
    }

    if (s.mobo && s.ram) {
      add("Fit", "Memory matches the board",
        s.ram.type === s.mobo.ramType ? "pass" : "fail",
        s.ram.type === s.mobo.ramType ? "The kit and the board take the same memory type." : "The kit's memory type is not the one this board takes.",
        s.ram.type === s.mobo.ramType ? "" : "Use a kit that matches the board, or change the board.",
        s.ram.type + " \u2192 " + s.mobo.ramType);
      var mods = s.ram.modules || 0;
      add("Fit", "Memory slots",
        !s.mobo.ramSlots || mods <= s.mobo.ramSlots ? "pass" : "fail",
        !s.mobo.ramSlots || mods <= s.mobo.ramSlots ? "The kit has a slot for every module." : "The kit has more modules than the board has slots.",
        !s.mobo.ramSlots || mods <= s.mobo.ramSlots ? "" : "Use a kit with no more modules than the board has slots.",
        mods + " / " + (s.mobo.ramSlots || "?") + " slots");
      add("Fit", "Board memory ceiling",
        !s.mobo.maxRamGB || s.ram.capacityGB <= s.mobo.maxRamGB ? "pass" : "fail",
        !s.mobo.maxRamGB || s.ram.capacityGB <= s.mobo.maxRamGB ? "The kit is inside the board's maximum." : "The kit is larger than the board can address.",
        !s.mobo.maxRamGB || s.ram.capacityGB <= s.mobo.maxRamGB ? "" : "Stay at or under the board maximum.",
        s.ram.capacityGB + " / " + (s.mobo.maxRamGB || "?") + " GB");
    } else if (!s.ram) {
      add("Fit", "Memory", "fail", "No memory kit selected.", "Pick a kit in the calculator.");
    }

    if (s.mobo && s.case_) {
      var fits = (s.case_.fits || []).indexOf(s.mobo.formFactor) >= 0;
      add("Fit", "Board fits the case", fits ? "pass" : "fail",
        fits ? "The case lists this board size." : "The case does not list this board size.",
        fits ? "" : "Pick a case that lists the board's form factor.",
        s.mobo.formFactor + " \u00b7 " + (s.case_.fits || []).join(" / "));
    }

    if (s.gpu && s.case_) {
      var gl = s.gpu.lengthMM || 0, cl = s.case_.maxGpuLengthMM || 0;
      var okL = !gl || !cl || gl <= cl;
      add("Fit", "Graphics card length", okL ? "pass" : "fail",
        !gl ? "Card length is not recorded for this model." : okL ? "The card fits the case's stated clearance." : "The card is longer than the case allows.",
        okL ? "" : "Use a shorter card or a roomier case.",
        gl ? gl + " / " + (cl || "?") + " mm" : "");
    }

    if (s.cooler) {
      var sockOk = (s.cooler.sockets || []).indexOf(s.cpu.socket) >= 0;
      add("Fit", "Cooler mounts on the socket", sockOk ? "pass" : "fail",
        sockOk ? "The cooler lists this socket among its mounts." : "The cooler does not list this socket.",
        sockOk ? "" : "Pick a cooler that lists the processor's socket.",
        (s.cooler.sockets || []).length + " sockets \u00b7 " + s.cpu.socket);
      var rated = s.cooler.tdpRatingW || 0, need = s.cpu.tdpW || 0;
      var cStatus = rated >= need * 1.2 ? "pass" : rated >= need ? "warn" : "fail";
      add("Fit", "Cooler capacity", cStatus,
        cStatus === "pass" ? "The cooler is rated well above the processor's draw." : cStatus === "warn" ? "The cooler is rated just above the processor, with little headroom." : "The cooler is rated below the processor's draw.",
        cStatus === "pass" ? "" : "A cooler rated well above the processor leaves headroom.",
        rated + " / " + need + " W");
      if (s.case_ && s.cooler.type === "Air" && s.cooler.heightMM) {
        var hOk = !s.case_.maxCoolerHeightMM || s.cooler.heightMM <= s.case_.maxCoolerHeightMM;
        add("Fit", "Cooler height", hOk ? "pass" : "fail",
          hOk ? "The cooler is inside the case's height clearance." : "The cooler is taller than the case allows.",
          hOk ? "" : "Use a low-profile cooler or a taller case.",
          s.cooler.heightMM + " / " + (s.case_.maxCoolerHeightMM || "?") + " mm");
      }
      if (s.case_ && s.cooler.type === "AIO" && s.case_.maxRadiatorMM) {
        add("Fit", "Radiator size", "pass", "Check the exact mount position in the case manual.", "", s.case_.maxRadiatorMM + " mm");
      }
    } else {
      add("Fit", "Cooler", "warn", "No cooler selected. A boxed cooler only covers the low end of the range.", "Pick a cooler in the calculator.");
    }

    // ---- Power ----
    if (s.psu) {
      var rec = eng.recommendedPsuW(s.cpu.tdpW, s.gpu.tdpW);
      var w = s.psu.wattageW;
      var pStatus = w >= rec * 1.2 ? "pass" : w >= rec ? "warn" : "fail";
      add("Power", "Power supply headroom", pStatus,
        pStatus === "pass" ? "The unit has comfortable headroom over the recommendation." : pStatus === "warn" ? "The unit covers the recommendation with little spare." : "The unit is under the recommended wattage.",
        pStatus === "pass" ? "" : "A larger unit keeps the fan quiet and the efficiency up.",
        w + " / " + rec + " W");
      if (s.gpu.tdpW >= 300) {
        add("Power", "Modern GPU power connector", s.psu.atx31 ? "pass" : "warn",
          s.psu.atx31 ? "ATX 3.1 unit, so it carries the 12V-2x6 connector the card expects." : "The unit predates ATX 3.1, so the card will need its bundled adapter.",
          s.psu.atx31 ? "" : "Use the adapter in the card box, and seat it fully.");
      }
      if (BCP.powerFigures) {
        var pf = BCP.powerFigures(s), load = Math.round(pf.peak / w * 100);
        add("Power", "Peak draw against the unit", load <= 80 ? "pass" : load <= 95 ? "warn" : "fail",
          load <= 80 ? "Estimated peak draw leaves the unit well inside its rating." : "Estimated peak draw pushes the unit close to its rating.",
          load <= 80 ? "" : "A larger unit keeps the fan quiet and the efficiency up.",
          pf.peak + " W \u00b7 " + load + "%");
      }
    } else {
      add("Power", "Power supply", "fail", "No power supply selected.", "Pick a unit in the calculator.");
    }

    // ---- Balance ----
    var cb = cpuBench(s.cpu.id), gs = gpuScore(s.gpu.id);
    if (cb && gs) {
      var b = eng.bottleneck(cb, gs, s.res, s.workload, s.cpu) || {};
      var pct = Math.round(b.pct == null ? 0 : b.pct);
      add("Balance", "Bottleneck at " + resName(s.res), pct <= 10 ? "pass" : pct <= 20 ? "warn" : "fail",
        pct <= 10 ? "The pair is balanced at this resolution." : "One side of the pair is holding the other back at this resolution.",
        pct <= 10 ? "" : "Match the pair more closely, or accept the limit and spend elsewhere.",
        pct + "% \u00b7 " + (b.limiter === "cpu" ? "processor" : b.limiter === "gpu" ? "graphics card" : "pair"));
    } else {
      add("Balance", "Bottleneck", "warn", "One of the two parts has no benchmark score in this database.", "Pick a part that has a score.");
    }

    if (s.ram) {
      var g = s.ram.capacityGB;
      var ramNeed = s.workload === "productivity" ? 32 : 16;
      add("Memory", "Capacity for " + s.workload, g >= ramNeed ? "pass" : g >= 16 ? "warn" : "fail",
        g >= ramNeed ? "Capacity is at or above the comfort floor for this workload." : "Capacity is under the comfort floor for this workload.",
        g >= ramNeed ? "" : "More capacity if the budget allows.",
        g + " / " + ramNeed + " GB");
      var mg = (BCP.compat.memGuidance || {})[s.cpu.socket];
      if (mg && s.ram.speedMTs) {
        add("Memory", "Speed against socket guidance",
          s.ram.speedMTs >= (mg.low || 0) ? "pass" : "warn",
          s.ram.speedMTs >= (mg.low || 0) ? "The kit is inside the usual speed range for this socket." : "The kit is below the usual speed range for this socket.",
          s.ram.speedMTs >= (mg.low || 0) ? "" : "Faster kits usually pay off on this socket.",
          s.ram.speedMTs + " MT/s \u00b7 " + (mg.low || "?") + "-" + (mg.high || "?"));
      }
    }

    if (s.gpu && s.gpu.vramGB) {
      var vNeed = s.res === "p2160" ? 16 : s.res === "p1440" ? 12 : 8;
      add("Balance", "VRAM at " + resName(s.res), s.gpu.vramGB >= vNeed ? "pass" : s.gpu.vramGB >= vNeed - 4 ? "warn" : "fail",
        s.gpu.vramGB >= vNeed ? "The card has the memory this resolution wants." : "The card has less memory than this resolution wants at high presets.",
        s.gpu.vramGB >= vNeed ? "" : "Drop texture settings or pick a card with more memory.",
        s.gpu.vramGB + " / " + vNeed + " GB");
    }

    if (!s.storage) add("Parts", "Storage", "warn", "No drive selected, so there is nowhere to install anything.", "Pick an SSD in the calculator.");
    else {
      var cap = s.storage.capacityGB || 0;
      add("Parts", "Storage capacity", cap >= 1000 ? "pass" : cap >= 500 ? "warn" : "fail",
        cap >= 1000 ? "There is room for a healthy game library." : "Modern games alone can pass 100 GB each.",
        "", cap + " GB");
    }

    // ---- Data confidence ----
    var legacy = [["processor", s.cpu], ["graphics card", s.gpu]].filter(function (p) { return p[1] && p[1].legacy; });
    add("Data", "Spec confidence", legacy.length ? "warn" : "pass",
      legacy.length ? legacy.map(function (p) { return p[1].name; }).join(", ") + " is flagged legacy, so its specs are estimated rather than listed." : "Every selected part has a current spec sheet in the database.",
      legacy.length ? "Treat the numbers for that part as an estimate." : "");

    var est = [];
    if (BCP.prices) {
      if (s.cpu && !BCP.prices.cpu[s.cpu.id]) est.push("processor");
      if (s.gpu && !BCP.prices.gpu[s.gpu.id]) est.push("graphics card");
    }
    add("Data", "Price coverage", est.length ? "warn" : "pass",
      est.length ? "No price in the curated layer for the " + est.join(" and ") + "." : "Both main parts carry a curated price.",
      est.length ? "Cost totals will understate the build." : "");

    return out;
  }

  function resName(r) { return r === "p2160" ? "4K" : r === "p1440" ? "1440p" : "1080p"; }

  function verdictOf(list) {
    var fail = list.filter(function (r) { return r.status === "fail"; }).length;
    var warn = list.filter(function (r) { return r.status === "warn"; }).length;
    if (!fail && !warn) return { label: "Ready to build", cls: "ok", fail: fail, warn: warn };
    if (!fail) return { label: "Buildable, " + warn + " thing" + (warn === 1 ? "" : "s") + " to watch", cls: "info", fail: fail, warn: warn };
    return { label: fail + " blocker" + (fail === 1 ? "" : "s") + " to fix", cls: "bad", fail: fail, warn: warn };
  }

  var STATUS_LABEL = { pass: "Pass", warn: "Watch", fail: "Fix" };

  // ---------- 1. checks ----------
  function checksTab(box) {
    var P = ui.panel("Build validation", "Every rule run against the build in the calculator");
    box.appendChild(P);
    var s = cur();
    var list = run(s);

    if (!s.cpu || !s.gpu) {
      ui.empty(P, "Pick a processor and a graphics card first.", "Validation needs a pair to check against.", "Open the calculator", function () { document.querySelector('.tab-btn[data-view="calc"]').click(); });
      return;
    }

    var v = verdictOf(list);
    var pass = list.filter(function (r) { return r.status === "pass"; }).length;
    stats(P, [
      ["Verdict", v.label, v.cls === "bad" ? "bad" : v.cls === "ok" ? "ok" : ""],
      ["Checks passed", pass + " / " + list.length],
      ["Warnings", String(v.warn)],
      ["Blockers", String(v.fail)]
    ]);

    var groups = [];
    list.forEach(function (r) { if (groups.indexOf(r.group) < 0) groups.push(r.group); });
    groups.forEach(function (g) {
      var rows = list.filter(function (r) { return r.group === g; });
      var sub = ui.panel(g, rows.length + " check" + (rows.length === 1 ? "" : "s"));
      var chkList = el("div", "chk-list");
      rows.forEach(function (r) {
        var row = el("div", "warn " + (r.status === "pass" ? "ok" : r.status === "warn" ? "warn" : "bad"));
        var head = el("div", "chk-head");
        head.appendChild(el("strong", null, r.name));
        head.appendChild(el("span", "chk-tag " + r.status, STATUS_LABEL[r.status]));
        row.appendChild(head);
        row.appendChild(el("div", "chk-detail", r.fix ? r.detail + " " + r.fix : r.detail));
        if (r.fact) row.appendChild(el("div", "chk-fact ltr", r.fact));
        chkList.appendChild(row);
      });
      sub.appendChild(chkList);
      box.appendChild(sub);
    });

    P.appendChild(ui.note("Every check is a fixed rule over the compatibility layer and the engine, not a vendor certification. Clearance figures come from published case and cooler specs, and the power and balance figures are estimates from the same relative scores the rest of the app uses."));
  }

  // ---------- 2. resolutions ----------
  function resTab(box) {
    var P = ui.panel("The same build across resolutions", "Where the pair is balanced and where it is not");
    box.appendChild(P);
    var s = cur();
    if (!s.cpu || !s.gpu) {
      ui.empty(P, "Pick a processor and a graphics card first.", "The calculator keeps your current build.", "Open the calculator", function () { document.querySelector('.tab-btn[data-view="calc"]').click(); });
      return;
    }
    var cb = cpuBench(s.cpu.id), gs = gpuScore(s.gpu.id);
    var rows = RES.map(function (r) {
      var b = eng.bottleneck(cb, gs, r[0], s.workload, s.cpu) || {};
      var pct = Math.round(b.pct == null ? 0 : b.pct);
      var lim = b.limiter === "cpu" ? "Processor" : b.limiter === "gpu" ? "Graphics card" : "Balanced";
      var games = (BCP.games && BCP.games.items) || [];
      var fps = 0;
      if (games.length && cb) {
        var sum = 0;
        games.forEach(function (g) { sum += eng.gameFps(g, cb.gaming || 100, gs, r[0], s.workload, s.gpu.vramGB) || 0; });
        fps = Math.round(sum / games.length);
      }
      var verdict = pct <= 10 ? "Balanced" : pct <= 20 ? "Slight limit" : "Held back";
      return [r[1], pct + "%", lim, fps ? fps + " fps" : "-", verdict];
    });
    stats(P, [
      ["Workload", s.workload],
      ["Processor", short(s.cpu.name)],
      ["Graphics card", short(s.gpu.name)]
    ]);
    var list = el("div", "chk-list");
    rows.forEach(function (row) {
      var verdict = row[4];
      var wrap = el("div", "warn " + (verdict === "Balanced" ? "ok" : verdict === "Slight limit" ? "warn" : "bad"));
      var head = el("div", "chk-head");
      head.appendChild(el("strong", null, row[0] + " \u00b7 " + verdict));
      wrap.appendChild(head);
      var d = el("div", "chk-detail");
      d.appendChild(el("span", null, row[2] + " limit: "));
      d.appendChild(el("span", "ltr", row[1]));
      if (row[3] && row[3] !== "-") { d.appendChild(el("span", null, "  \u00b7  Average ")); d.appendChild(el("span", "ltr", row[3])); }
      wrap.appendChild(d);
      list.appendChild(wrap);
    });
    P.appendChild(list);
    P.appendChild(ui.note("Average fps is the mean across the " + ((BCP.games && BCP.games.items.length) || 0) + " games in the database, scaled from the relative scores at native resolution on high presets, so it is an estimate rather than a measurement. A pair that looks balanced at 1440p usually looks processor limited at 1080p and graphics limited at 4K, which is the normal shape of this table."));
  }

  BCP.addHub({
    key: "validate", label: "Validate", before: "dash",
    title: "Check the build.",
    intro: "A checklist run against the build in the calculator: fit, power, balance, memory and how much of it rests on estimated data. Rules, not opinions.",
    subs: [
      { id: "checks", label: "Checks", render: checksTab },
      { id: "res", label: "Resolutions", render: resTab }
    ]
  });
})();
