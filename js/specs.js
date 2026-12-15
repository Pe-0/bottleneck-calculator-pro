/* ============================================================
 * SPECS - derived spec sheets (rule-based).
 * The catalog stores core specs only. These sheets add fields that
 * follow from the architecture or platform: integrated graphics,
 * PCIe generation, video memory type, upscaling support, ray tracing
 * class, power connectors, memory profiles. They are rules, not a
 * per-model lookup, so every sheet says "derived" and tells you to
 * confirm the exact model on the vendor page. Confidence: medium.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el;

  // ---------- CPU ----------
  function cpuIgpu(c) {
    var n = c.name, s = c.socket;
    if (c.mobile || s === "BGA") return "Integrated graphics (laptop chip, varies by model)";
    if (/Xeon/.test(n)) return "None (server chip, no display output)";
    if (c.brand === "Intel") {
      if (/\d{4,5}(KF|F)\b|\bF$/.test(n.replace(/\s*\(.*\)/, ""))) return "None (F model, needs a graphics card)";
      return s === "LGA1851" ? "Intel Graphics (Xe, built in)" : /LGA1700|LGA1200/.test(s) ? "Intel UHD Graphics (built in)" : "Intel HD or UHD Graphics (built in)";
    }
    if (s === "AM5") return /\d{4}G\b|\d{4}GE\b|G$/.test(n) ? "Radeon graphics (APU, stronger built-in GPU)" : "Radeon graphics (basic, for display output)";
    if (s === "AM4") return /\d{4}G(T|E)?\b|Athlon/.test(n) ? "Radeon Vega graphics (APU)" : "None (needs a graphics card)";
    if (s === "AM3+") return "None (needs a graphics card)";
    return "Not recorded";
  }
  function cpuPcie(c) {
    var n = c.name, a = c.arch || "", s = c.socket;
    if (s === "AM5") return "PCIe 5.0 (graphics x16, one M.2 x4)";
    if (s === "AM4") return /Ryzen [357] (5500|4500|4100|5700)$/.test(n) || /APU|Zen\+|Zen$|Renoir|Cezanne/.test(a) ? "PCIe 3.0" : "PCIe 4.0 (graphics x16, one M.2 x4)";
    if (s === "LGA1851") return "PCIe 5.0 (graphics x16, M.2 x4) plus PCIe 4.0 M.2";
    if (s === "LGA1700") return "PCIe 5.0 graphics x16, PCIe 4.0 M.2 x4";
    if (s === "LGA1200") return /Rocket/.test(a) ? "PCIe 4.0" : "PCIe 3.0";
    if (/LGA1151|LGA1150/.test(s)) return "PCIe 3.0";
    if (s === "LGA1155") return /Sandy/.test(a) ? "PCIe 2.0" : "PCIe 3.0";
    if (s === "AM3+") return "PCIe 2.0 (from the chipset)";
    return "Varies (laptop chip)";
  }
  function cpuMem(c) {
    var t = {}; BCP.motherboards.items.forEach(function (m) { if (m.socket === c.socket && m.ramType !== "any") t[m.ramType] = 1; });
    var k = Object.keys(t); return k.length ? k.join(" or ") + " (depends on the board)" : "Varies";
  }
  var CPU_COLS = [["Integrated graphics", cpuIgpu], ["PCIe support", cpuPcie], ["Memory type", cpuMem], ["Socket", function (c) { return c.socket; }], ["Cores and threads", function (c) { return c.cores + " cores, " + c.threads + " threads"; }]];

  // ---------- GPU ----------
  var X8 = /rtx-4060|rtx-5060|rtx-3050|rx-7600|rx-9060|rx-6600|arc-b5|arc-a380|rx-5500/;
  var X4 = /rx-6500|rx-6400/;
  function vramType(g) {
    var id = g.id, a = g.arch || "";
    if (/Blackwell/.test(a)) return id === "rtx-5050" ? "GDDR6" : "GDDR7";
    if (/Ada/.test(a)) return /^rtx-4060/.test(id) ? "GDDR6" : "GDDR6X";
    if (/Ampere/.test(a)) return /3090|3080|3070ti/.test(id) ? "GDDR6X" : "GDDR6";
    if (/Turing/.test(a)) return id === "gtx-1660" ? "GDDR5" : id === "gtx-1650" ? "GDDR5 (some versions GDDR6)" : "GDDR6";
    if (/Pascal/.test(a)) return /1080/.test(id) ? "GDDR5X" : "GDDR5";
    if (/Maxwell|Kepler|Polaris|GCN|Hawaii/.test(a)) return "GDDR5";
    if (/Vega/.test(a)) return "HBM2";
    if (/RDNA|Alchemist|Battlemage/.test(a)) return "GDDR6";
    return "Not recorded";
  }
  function gpuPcie(g) {
    var gen = BCP.compat.pcie5Gpus.indexOf(g.id) >= 0 ? 5 : /Ampere|Ada|RDNA|Alchemist|Battlemage/.test(g.arch || "") ? 4 : 3;
    var w = X4.test(g.id) ? 4 : X8.test(g.id) ? 8 : 16;
    return "PCIe " + gen + ".0 x" + w;
  }
  function upscale(g) {
    var a = g.arch || "", id = g.id;
    if (/Blackwell/.test(a)) return "DLSS 4 with multi-frame generation, plus FSR and XeSS";
    if (/Ada/.test(a)) return "DLSS 3 with frame generation, plus FSR and XeSS";
    if (/Ampere/.test(a) || (/Turing/.test(a) && /^rtx/.test(id))) return "DLSS 2 upscaling, plus FSR and XeSS (no DLSS frame generation)";
    if (/RDNA 4/.test(a)) return "FSR 4 and FSR 3 frame generation, plus XeSS";
    if (/RDNA 3|RDNA 2/.test(a)) return "FSR 3 with frame generation, plus XeSS";
    if (/Battlemage|Alchemist/.test(a)) return "XeSS (hardware accelerated), plus FSR";
    if (g.brand === "NVIDIA") return "FSR and XeSS only (no DLSS on this card)";
    return "FSR 1 and 2 only";
  }
  function rt(g) {
    var a = g.arch || "", id = g.id;
    if (/Blackwell/.test(a)) return "Strong (RT core generation 4)";
    if (/Ada/.test(a)) return "Strong (RT core generation 3)";
    if (/Ampere/.test(a)) return /3090|3080|3070/.test(id) ? "Good (RT core generation 2)" : "Moderate (RT core generation 2)";
    if (/Turing/.test(a) && /^rtx/.test(id)) return "Basic (RT core generation 1)";
    if (/RDNA 4/.test(a)) return "Good (improved RT hardware)";
    if (/RDNA 3/.test(a)) return "Moderate (RT is its weaker side)";
    if (/RDNA 2/.test(a)) return "Basic (RT is slow on this generation)";
    if (/Battlemage/.test(a)) return "Moderate";
    if (/Alchemist/.test(a)) return "Basic";
    return "None (no hardware ray tracing)";
  }
  function gpuPowerPlug(g) {
    var t = g.tdpW || 0, nv = g.brand === "NVIDIA";
    if (t <= 75) return "None (slot power)";
    if (nv && t >= 280 && /Ada|Blackwell/.test(g.arch || "")) return "16-pin (12V-2x6)";
    if (t <= 150) return "1 x 8-pin";
    if (t <= 225) return "2 x 8-pin";
    if (t <= 320) return "3 x 8-pin";
    return "16-pin (12V-2x6)";
  }
  var GPU_COLS = [["Video memory type", vramType], ["PCIe interface", gpuPcie], ["Upscaling", upscale], ["Ray tracing", rt], ["Power connector", gpuPowerPlug], ["Video memory", function (g) { return g.vramGB + " GB"; }]];

  // ---------- memory ----------
  function jedec(k) { return k.type === "DDR5" ? 4800 : k.type === "DDR4" ? 3200 : k.type === "DDR3" ? 1600 : 800; }
  function profile(k) { return k.speedMTs > jedec(k) ? "XMP (Intel) or EXPO (AMD) profile needed to reach " + k.speedMTs + " MT/s" : "Runs at the standard speed, no profile needed"; }
  function memPlatform(k) {
    var G = BCP.compat.memGuidance || {}, out = [];
    Object.keys(G).forEach(function (sock) {
      var ok = BCP.motherboards.items.some(function (m) { return m.socket === sock && m.ramType === k.type; }); if (!ok) return;
      var g = G[sock], v = k.speedMTs < g.low ? "below the sweet spot" : k.speedMTs > g.high ? "above the sweet spot, little gain" : "in the sweet spot range";
      out.push(sock + ": " + v);
    });
    return out.join(" · ") || "No platform in the catalog uses this memory type";
  }
  var MEM_COLS = [["Type", function (k) { return k.type; }], ["Standard (JEDEC) speed", function (k) { return jedec(k) + " MT/s"; }], ["Memory profile", profile], ["Platform fit", memPlatform], ["Modules", function (k) { return k.modules + " x " + (k.capacityGB / k.modules) + " GB"; }]];

  // ---------- PSU ----------
  function eps(p) { var w = p.wattageW; return w < 650 ? "1 x 8-pin (4+4)" : w < 1000 ? "1 to 2 x 8-pin (4+4)" : "2 x 8-pin (4+4)"; }
  function pcieN(p) { var w = p.wattageW; return w < 600 ? "2 PCIe 8-pin cables" : w < 800 ? "3 to 4 PCIe 8-pin cables" : w < 1000 ? "4 PCIe 8-pin cables" : "4 to 6 PCIe 8-pin cables"; }
  var PSU_COLS = [["ATX version", function (p) { return p.atx31 ? "ATX 3.1, native 16-pin (12V-2x6) cable" : "ATX 2.x or 3.0 (check the label), 16-pin needs an adapter"; }], ["CPU power (EPS)", eps], ["GPU power cables", pcieN], ["Efficiency", function (p) { return "80 Plus " + p.efficiency; }], ["Modular", function (p) { return p.modular; }]];

  // ---------- sheet builder ----------
  function sheet(box, title, sub, items, cols, curId) {
    var st = ui.get("sp." + title, { id: curId, q: "" });
    if (!items.some(function (x) { return x.id === st.id; })) st.id = curId && items.some(function (x) { return x.id === curId; }) ? curId : items[0].id;
    var P = ui.panel(title + " spec sheet", sub); box.appendChild(P);
    var sel = ui.select(items.map(function (x) { return [x.id, x.name]; }), st.id, function (v) { st.id = v; ui.set("sp." + title, st); draw(); });
    P.appendChild(ui.field("Part", sel)); var out = el("div"); P.appendChild(out);
    function draw() {
      out.innerHTML = ""; var it = items.filter(function (x) { return x.id === st.id; })[0], t = el("table", "cmp-table");
      cols.forEach(function (c) { var tr = el("tr"); tr.appendChild(el("th", null, c[0])); var td = el("td"); String(c[1](it)).split(" · ").forEach(function (x) { td.appendChild(el("div", null, x)); }); tr.appendChild(td); t.appendChild(tr); });
      out.appendChild(t);
    }
    draw();
    var A = ui.panel("Browse all", "type to filter, first 40 shown"); box.appendChild(A);
    var q = el("input"); q.type = "search"; q.className = "sm-q"; q.placeholder = "Filter by name"; q.value = st.q; A.appendChild(q);
    var wrap = el("div", "lab-scroll"); A.appendChild(wrap);
    function list() {
      wrap.innerHTML = ""; var t = el("table", "cmp-table lab-table"), h = el("tr"); h.appendChild(el("th", null, "Name")); cols.slice(0, 3).forEach(function (c) { h.appendChild(el("th", null, c[0])); }); t.appendChild(h);
      var f = (q.value || "").toLowerCase(), rows = items.filter(function (x) { return !f || x.name.toLowerCase().indexOf(f) >= 0; });
      rows.slice(0, 40).forEach(function (x) { var tr = el("tr"); tr.appendChild(el("th", null, x.name)); cols.slice(0, 3).forEach(function (c) { var td = el("td"); String(c[1](x)).split(" · ").forEach(function (y) { td.appendChild(el("div", null, y)); }); tr.appendChild(td); }); t.appendChild(tr); });
      wrap.appendChild(t); if (!rows.length) wrap.appendChild(ui.note("No parts match."));
    }
    q.addEventListener("input", function () { st.q = q.value; ui.set("sp." + title, st); list(); }); list();
    box.appendChild(ui.note("These fields are derived from the architecture or platform by rules, not looked up per model. Confidence is medium. Confirm the exact model on the vendor page. Core specs (cores, clocks, TDP, memory size) come from the catalog."));
  }
  function cur() { return BCP.getSelection(); }

  // ---------- case and board fit ----------
  // Reads only what the case entries actually record: accepted form factors,
  // maximum card length, cooler height and radiator size. A limit the catalog
  // does not record is shown as not recorded, never guessed.
  function fitTab(box) {
    var sel = cur(), cs = sel.case_, mb = sel.mobo, g = sel.gpu, cool = sel.cooler;
    var P = ui.panel("Case and board fit", "what the selected case accepts, and what the current build needs");
    box.appendChild(P);
    if (!cs) {
      ui.empty(P, "Pick a case in the calculator first.", "The fit check compares the current build against the case limits.", "Open the calculator", function () {
        document.querySelector('.tab-btn[data-view="calc"]').click();
      });
      return;
    }
    function verdict(ok, bad) { return ok === null ? "Not recorded" : ok ? "Fits" : bad; }
    var rows = [];
    if (mb) rows.push(["Motherboard form factor", mb.formFactor, cs.fits.join(", "), cs.fits.indexOf(mb.formFactor) >= 0 ? "Fits" : "Does not fit"]);
    if (g) rows.push(["Graphics card length", g.lengthMM ? g.lengthMM + " mm" : "not recorded", cs.maxGpuLengthMM ? cs.maxGpuLengthMM + " mm" : "not recorded", verdict(g.lengthMM && cs.maxGpuLengthMM ? g.lengthMM <= cs.maxGpuLengthMM : null, "Too long")]);
    if (cool) rows.push(["Cooler height", cool.heightMM ? cool.heightMM + " mm" : "not recorded", cs.maxCoolerHeightMM ? cs.maxCoolerHeightMM + " mm" : "not recorded", verdict(cool.heightMM && cs.maxCoolerHeightMM ? cool.heightMM <= cs.maxCoolerHeightMM : null, "Too tall")]);
    var t = el("table", "cmp-table lab-table"), h = el("tr");
    ["What", "This build", "Case limit", "Verdict"].forEach(function (x) { h.appendChild(el("th", null, x)); });
    t.appendChild(h);
    rows.forEach(function (r) {
      var tr = el("tr");
      tr.appendChild(el("th", null, r[0]));
      var a = el("td"); a.appendChild(el("span", "ltr", r[1])); tr.appendChild(a);
      var b = el("td"); b.appendChild(el("span", "ltr", r[2])); tr.appendChild(b);
      tr.appendChild(el("td", null, r[3]));
      t.appendChild(tr);
    });
    var wide = el("div", "dist-wide"), w = el("div", "lab-scroll"); w.appendChild(t); wide.appendChild(w); P.appendChild(wide);
    // Four columns do not fit a phone, so narrow screens get one card per check.
    var narrow = el("div", "dist-narrow");
    rows.forEach(function (r) {
      var card = el("div", "warn " + (r[3] === "Fits" ? "ok" : r[3] === "Not recorded" ? "info" : "bad"));
      card.appendChild(el("p", null, r[0]));
      var f = el("p", "muted");
      f.appendChild(el("span", "ltr", r[1] + " \u00b7 " + r[2]));
      card.appendChild(f);
      card.appendChild(el("p", null, r[3]));
      narrow.appendChild(card);
    });
    P.appendChild(narrow);
    P.appendChild(ui.note("Lengths, heights and accepted form factors come from the case entries in the catalog. Where a case does not record a limit, the verdict says not recorded instead of guessing."));

    var A = ui.panel("Every case in the catalog", "accepted form factors and the limits that are recorded");
    box.appendChild(A);
    var t2 = el("table", "cmp-table lab-table"), h2 = el("tr");
    ["Case", "Accepts", "Max GPU", "Max cooler", "Max radiator"].forEach(function (x) { h2.appendChild(el("th", null, x)); });
    t2.appendChild(h2);
    BCP.cases.items.forEach(function (c) {
      var tr = el("tr");
      tr.appendChild(el("th", null, c.name));
      var f = el("td"); f.appendChild(el("span", "ltr", (c.fits || []).join(", "))); tr.appendChild(f);
      [c.maxGpuLengthMM, c.maxCoolerHeightMM, c.maxRadiatorMM].forEach(function (v) {
        var td = el("td");
        if (v) td.appendChild(el("span", "ltr", v + " mm")); else td.textContent = "not recorded";
        tr.appendChild(td);
      });
      t2.appendChild(tr);
    });
    var wide2 = el("div", "dist-wide"), w2 = el("div", "lab-scroll"); w2.appendChild(t2); wide2.appendChild(w2); A.appendChild(wide2);
    var narrow2 = el("div", "dist-narrow");
    BCP.cases.items.forEach(function (c) {
      var card = el("div", "warn info");
      card.appendChild(el("p", null, c.name));
      var f = el("p", "muted");
      f.appendChild(el("span", "ltr", (c.fits || []).join(", ")));
      card.appendChild(f);
      var lim = [c.maxGpuLengthMM, c.maxCoolerHeightMM, c.maxRadiatorMM].map(function (v) { return v ? v + " mm" : "not recorded"; }).join(" \u00b7 ");
      var l = el("p", "muted");
      l.appendChild(el("span", "ltr", lim));
      card.appendChild(l);
      narrow2.appendChild(card);
    });
    A.appendChild(narrow2);
  }

  // ---------- normalized specs ----------
  // One unit per field across the whole catalog, how much of it actually
  // carries each field, the ratios that follow from the listed numbers, and
  // what is simply not listed for the current parts. No value is invented:
  // every cell comes from a catalog field or is arithmetic on those fields.
  function normTab(box) {
    var sel = cur();
    var FIELDS = [
      ["Boost clock", "GHz", "boostGHz", BCP.cpus.items],
      ["Base clock", "GHz", "baseGHz", BCP.cpus.items],
      ["Cores", "count", "cores", BCP.cpus.items],
      ["Threads", "count", "threads", BCP.cpus.items],
      ["L3 cache", "MB", "l3MB", BCP.cpus.items],
      ["CPU board power", "W", "tdpW", BCP.cpus.items],
      ["VRAM", "GB", "vramGB", BCP.gpus.items],
      ["GPU board power", "W", "tdpW", BCP.gpus.items],
      ["Card length", "mm", "lengthMM", BCP.gpus.items],
      ["Launch year", "year", "launchYear", BCP.cpus.items.concat(BCP.gpus.items)]
    ];
    var P = ui.panel("Normalized specification fields", "one unit per field, and how much of the catalog carries it");
    box.appendChild(P);
    var t = el("table", "cmp-table lab-table"), h = el("tr");
    ["Field", "In the catalog"].forEach(function (x) { h.appendChild(el("th", null, x)); });
    t.appendChild(h);
    FIELDS.forEach(function (f) {
      var have = f[3].filter(function (x) { return x[f[2]] != null; }).length, tot = f[3].length;
      var tr = el("tr");
      var th = el("th"); th.appendChild(el("span", null, f[0])); th.appendChild(el("span", "muted", " \u00b7 " + f[1])); tr.appendChild(th);
      var c1 = el("td"); c1.appendChild(el("span", "ltr", have + " / " + tot + " \u00b7 " + Math.round(have / tot * 100) + "%")); tr.appendChild(c1);
      t.appendChild(tr);
    });
    var wrap = el("div", "lab-scroll"); wrap.appendChild(t); P.appendChild(wrap);
    P.appendChild(ui.note("Every field is stored in one unit across the catalog, so a number from one brand means the same thing as the same number from another. Coverage is how many catalog parts carry the field at all; a gap means the field is unknown for that part, not zero."));

    var c = sel.cpu, g = sel.gpu, D = ui.panel("Derived comparisons", "computed from the listed fields, not measured");
    box.appendChild(D);
    var dt = el("table", "cmp-table lab-table"), dh = el("tr");
    ["Part", "Metric", "Value"].forEach(function (x) { dh.appendChild(el("th", null, x)); });
    dt.appendChild(dh);
    function row(part, metric, value) {
      var tr = el("tr");
      tr.appendChild(el("th", null, part));
      tr.appendChild(el("td", null, metric));
      var td = el("td"); td.appendChild(el("span", "ltr", value)); tr.appendChild(td);
      dt.appendChild(tr);
    }
    if (c) {
      if (c.cores && c.threads) row(c.name, "Threads per core", (c.threads / c.cores).toFixed(1));
      if (c.cores && c.l3MB) row(c.name, "L3 cache per core", (c.l3MB / c.cores).toFixed(1) + " MB");
      if (c.boostGHz && c.tdpW) row(c.name, "Watts per boost GHz", (c.tdpW / c.boostGHz).toFixed(1) + " W/GHz");
      if (c.boostGHz && c.baseGHz) row(c.name, "Boost over base", (c.boostGHz - c.baseGHz).toFixed(2) + " GHz");
    }
    if (g) {
      var gs = BCP.benchmarks.gpu[g.id];
      if (gs && g.tdpW) row(g.name, "Benchmark score per watt", (gs / g.tdpW * 100).toFixed(1) + " per 100 W");
      if (g.vramGB && g.tdpW) row(g.name, "VRAM per 100 W", (g.vramGB / g.tdpW * 100).toFixed(1) + " GB");
      if (g.lengthMM) row(g.name, "Card length", g.lengthMM + " mm");
    }
    if (dt.querySelectorAll("tr").length > 1) { var dw = el("div", "lab-scroll"); dw.appendChild(dt); D.appendChild(dw); }
    else D.appendChild(ui.note("Pick a processor or a graphics card in the calculator to see the ratios for it."));
    D.appendChild(ui.note("Ratios are arithmetic on the listed fields: threads divided by cores, power divided by clock, benchmark score divided by board power. They are a consistent way to compare parts, not measurements of your own machine."));

    var M = ui.panel("Missing specifications", "what the catalog does not list for the current parts");
    box.appendChild(M);
    var missing = [];
    if (c) [["Boost clock", c.boostGHz], ["Base clock", c.baseGHz], ["Cores", c.cores], ["Threads", c.threads], ["L3 cache", c.l3MB], ["Board power", c.tdpW]].forEach(function (f) { if (f[1] == null) missing.push(c.name + " - " + f[0]); });
    if (g) [["VRAM", g.vramGB], ["Board power", g.tdpW], ["Card length", g.lengthMM]].forEach(function (f) { if (f[1] == null) missing.push(g.name + " - " + f[0]); });
    if (missing.length) {
      var ml = el("div", "chk-list");
      missing.forEach(function (m) { var d = el("div", "warn info"); d.appendChild(el("p", null, m)); ml.appendChild(d); });
      M.appendChild(ml);
      M.appendChild(ui.note("These are blank in the catalog for the selected parts, so any figure that depends on them is estimated rather than listed."));
    } else {
      M.appendChild(ui.note("Every normalized field is listed for the current processor and graphics card."));
    }
  }


  BCP.addHub({
    key: "specs", label: "Spec sheets", before: "dash", title: "Spec sheets.",
    intro: "Derived specs for CPUs, GPUs, memory and power supplies: integrated graphics, PCIe, video memory type, upscaling, ray tracing, power connectors and memory profiles.",
    subs: [
      { id: "cpu", label: "CPUs", render: function (b) { sheet(b, "CPU", "integrated graphics, PCIe and memory support", BCP.cpus.items, CPU_COLS, cur().cpu && cur().cpu.id); } },
      { id: "gpu", label: "GPUs", render: function (b) { sheet(b, "GPU", "memory type, PCIe, upscaling and ray tracing", BCP.gpus.items, GPU_COLS, cur().gpu && cur().gpu.id); } },
      { id: "mem", label: "Memory", render: function (b) { sheet(b, "Memory", "speed, profiles and platform fit", BCP.memoryKits.items, MEM_COLS, cur().ram && cur().ram.id); } },
      { id: "psu", label: "Power supplies", render: function (b) { sheet(b, "Power supply", "ATX version and connectors", BCP.psus.items, PSU_COLS, cur().psu && cur().psu.id); } },
      { id: "norm", label: "Normalized", render: normTab },
      { id: "fit", label: "Case fit", render: fitTab }
    ]
  });
  BCP.specs = { cpuIgpu: cpuIgpu, cpuPcie: cpuPcie, vramType: vramType, gpuPcie: gpuPcie, upscale: upscale, rt: rt };
})();
