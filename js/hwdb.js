/* ============================================================
 * HARDWARE DB - board catalog, memory fit, PCIe slots, case fit.
 * Reads the component data layers (motherboards, memory kits,
 * cases) and the compat rules. Nothing here invents specs: when a
 * layer does not record a value the view says so instead of
 * guessing. Prices are the curated snapshots noted per layer.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el;
  var MB = BCP.motherboards, RAM = BCP.memoryKits, CASES = BCP.cases, COMPAT = BCP.compat;
  var SOCKET_RANK = ["AM5", "LGA1851", "LGA1700", "AM4", "LGA1200", "LGA1151-300", "LGA1151", "LGA1150", "LGA1155", "AM3+", "BGA"];

  function cur() { return BCP.getSelection ? BCP.getSelection() : {}; }
  function socketRank(s) { var i = SOCKET_RANK.indexOf(s); return i < 0 ? 99 : i; }
  function uniq(a) { var o = {}; a.forEach(function (x) { o[x] = 1; }); return Object.keys(o).sort(); }
  function boardById(id) { for (var i = 0; i < MB.items.length; i++) if (MB.items[i].id === id) return MB.items[i]; return null; }

  function pillRow(box, label, list, active, onPick) {
    if (label) box.appendChild(ui.note(label));
    var wrap = el("div", "mk-chips");
    list.forEach(function (x) {
      var b = el("button", "mk-chip" + (x[0] === active ? " active" : ""), x[1]);
      b.type = "button";
      b.addEventListener("click", function () { onPick(x[0]); });
      wrap.appendChild(b);
    });
    box.appendChild(wrap);
    return wrap;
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

  // ---------- 1. Motherboard catalog ----------
  function boardsTab(box) {
    var st = ui.get("hwdb.boards", { socket: "all", ram: "all", ff: "all", p5: "any", q: "", sort: "platform" });
    var P = ui.panel("Motherboard catalog", MB.items.length + " boards in the catalog");
    box.appendChild(P);
    var list = el("div"); P.appendChild(list);
    var sel = cur().mobo;

    function draw() {
      list.innerHTML = "";
      var sockets = [["all", "All sockets"]].concat(uniq(MB.items.map(function (m) { return m.socket; })).map(function (s) { return [s, s]; }));
      pillRow(list, "Socket", sockets, st.socket, function (v) { st.socket = v; ui.set("hwdb.boards", st); draw(); });

      var row = el("div", "cmp-controls"); list.appendChild(row);
      row.appendChild(ui.field("Memory type", ui.select([["all", "Any"], ["DDR5", "DDR5"], ["DDR4", "DDR4"], ["DDR3", "DDR3"]], st.ram, function (v) { st.ram = v; ui.set("hwdb.boards", st); draw(); })));
      row.appendChild(ui.field("Form factor", ui.select([["all", "Any"], ["ATX", "ATX"], ["mATX", "mATX"], ["ITX", "ITX"], ["Laptop", "Laptop"]], st.ff, function (v) { st.ff = v; ui.set("hwdb.boards", st); draw(); })));
      row.appendChild(ui.field("PCIe 5.0 x16", ui.select([["any", "Any"], ["yes", "Only boards with it"]], st.p5, function (v) { st.p5 = v; ui.set("hwdb.boards", st); draw(); })));
      row.appendChild(ui.field("Sort", ui.select([["platform", "Current platforms first"], ["price", "Price: low to high"], ["pricedesc", "Price: high to low"], ["name", "Name"], ["ram", "Maximum RAM"]], st.sort, function (v) { st.sort = v; ui.set("hwdb.boards", st); draw(); })));

      var q = el("input"); q.type = "search"; q.placeholder = "Search board or chipset"; q.value = st.q;
      q.addEventListener("input", function () { st.q = q.value; ui.set("hwdb.boards", st); rows(); });
      var tools = el("div", "mk-tools"); tools.appendChild(q); list.appendChild(tools);

      var host = el("div"); list.appendChild(host);

      function rows() {
        host.innerHTML = "";
        var ql = (st.q || "").toLowerCase();
        var items = MB.items.filter(function (m) {
          if (st.socket !== "all" && m.socket !== st.socket) return false;
          if (st.ram !== "all" && m.ramType !== st.ram && m.ramType !== "any") return false;
          if (st.ff !== "all" && m.formFactor !== st.ff) return false;
          if (st.p5 === "yes" && !m.pcie5Gpu) return false;
          if (ql && (m.name + " " + m.chipset + " " + m.socket).toLowerCase().indexOf(ql) < 0) return false;
          return true;
        });
        items.sort(function (a, b) {
          if (st.sort === "platform") return socketRank(a.socket) - socketRank(b.socket) || a.priceUSD - b.priceUSD;
          if (st.sort === "price") return a.priceUSD - b.priceUSD;
          if (st.sort === "pricedesc") return b.priceUSD - a.priceUSD;
          if (st.sort === "ram") return b.maxRamGB - a.maxRamGB;
          return a.name < b.name ? -1 : 1;
        });
        if (!items.length) {
          ui.empty(host, "No boards match these filters.", "Widen the socket or memory filter, or clear the search box.", "Reset filters", function () {
            st.socket = "all"; st.ram = "all"; st.ff = "all"; st.p5 = "any"; st.q = ""; ui.set("hwdb.boards", st); draw();
          });
          return;
        }
        host.appendChild(ui.note(items.length + " of " + MB.items.length + " boards match."));
        table(host, ["Board", "Socket", "Chipset", "Form factor", "Memory", "Slots", "Max RAM", "M.2 slots", "PCIe 5.0 x16", "Price"],
          items.map(function (m) {
            return [
              m.name + (sel && sel.id === m.id ? " (in your build)" : ""),
              m.socket, m.chipset, m.formFactor,
              m.ramType === "any" ? "Any" : m.ramType,
              m.ramSlots, m.maxRamGB + " GB", m.m2Slots,
              m.pcie5Gpu ? "Yes" : "No",
              ui.usd(m.priceUSD)
            ];
          }), function (i) { BCP.cards && BCP.cards.open("mobo", items[i].id); });
        host.appendChild(ui.note("Specs are curated from vendor pages. Prices are US street snapshots from " + MB.meta.asOf + ", not live quotes."));
      }
      rows();
    }
    draw();
  }

  // ---------- 2. Memory fit ----------
  function kitWhy(kit, mb) {
    var why = [];
    if (mb.ramType !== "any" && kit.type !== mb.ramType) why.push("Wrong type");
    if (kit.capacityGB > mb.maxRamGB) why.push("Over board limit");
    if (kit.modules > mb.ramSlots) why.push("Not enough slots");
    return why;
  }
  function channelOf(mods) {
    if (mods <= 1) return "Single";
    if (mods === 2) return "Dual";
    return "Dual, 2 per channel";
  }
  function speedNote(kit, g) {
    if (!g) return "No guidance";
    if (kit.speedMTs < g.low) return "Below guidance";
    if (kit.speedMTs > g.high) return "Above guidance";
    return "Sweet spot";
  }

  function memoryTab(box) {
    var st = ui.get("hwdb.mem", { board: (cur().mobo && cur().mobo.id) || "b650" });
    if (!boardById(st.board)) st.board = MB.items[0].id;
    var P = ui.panel("Memory compatibility", "Pick a board, then every kit in the catalog is checked against it");
    box.appendChild(P);

    var sel = ui.select(MB.items.map(function (m) { return [m.id, m.name + " - " + m.socket + " " + m.ramType]; }), st.board, function (v) {
      st.board = v; ui.set("hwdb.mem", st); draw();
    });
    P.appendChild(narrow(ui.field("Board", sel, "The board decides memory type, slot count and the ceiling.")));
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      var mb = boardById(st.board), g = COMPAT.memGuidance[mb.socket] || null;
      stats(out, [
        ["Memory type", mb.ramType === "any" ? "Any" : mb.ramType],
        ["Slots", mb.ramSlots],
        ["Maximum RAM", mb.maxRamGB + " GB"],
        ["Board price", ui.usd(mb.priceUSD)]
      ]);
      if (g) out.appendChild(ui.note("Platform speed guidance: " + g.low + " to " + g.high + " MT/s."));

      var pick = cur().ram;
      if (pick) {
        var w = kitWhy(pick, mb);
        out.appendChild(ui.note(w.length ? "Your selected kit does not fit this board." : "Your selected kit fits this board."));
      }

      var fits = [], fails = [];
      RAM.items.forEach(function (k) { (kitWhy(k, mb).length ? fails : fits).push(k); });
      fits.sort(function (a, b) { return a.priceUSD - b.priceUSD; });

      out.appendChild(el("h3", null, fits.length + " of " + RAM.items.length + " kits fit this board"));
      table(out, ["Kit", "Type", "Speed", "CAS", "Modules", "Channels", "Price", "Platform note"],
        fits.map(function (k) {
          return [k.name, k.type, k.speedMTs + " MT/s", "CL" + k.casLatency, k.modules, channelOf(k.modules), ui.usd(k.priceUSD) + (k.est ? " est." : ""), speedNote(k, g)];
        }));

      var nType = 0, nCap = 0, nSlots = 0;
      fails.forEach(function (k) {
        if (mb.ramType !== "any" && k.type !== mb.ramType) nType++;
        if (k.capacityGB > mb.maxRamGB) nCap++;
        if (k.modules > mb.ramSlots) nSlots++;
      });
      out.appendChild(ui.note(fails.length + " kits do not fit: " + nType + " wrong memory type, " + nCap + " over the capacity limit, " + nSlots + " need more slots."));
      out.appendChild(ui.note("Four sticks on a two-channel board still run two channels, two DIMMs per channel. Quad-channel memory needs a workstation platform (Threadripper or Xeon W) and none of those boards are in the catalog yet."));
      out.appendChild(ui.note("Kit prices are curated snapshots, not live quotes."));
    }
    draw();
  }

  // ---------- 3. PCIe slots ----------
  var PCIE_GEN = [[1, 0.25], [2, 0.5], [3, 0.985], [4, 1.969], [5, 3.938]];

  function boardGenEstimate(mb) {
    if (mb.pcie5Gpu) return 5;
    if (/LGA1151|LGA1150|LGA1155|AM3\+/.test(mb.socket)) return 3;
    return 4;
  }

  function pcieTab(box) {
    var st = ui.get("hwdb.pcie", { board: (cur().mobo && cur().mobo.id) || "b650" });
    if (!boardById(st.board)) st.board = MB.items[0].id;
    var P = ui.panel("PCIe slot configuration", "What the board wires, and what your card actually gets");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      var mb = boardById(st.board);
      var boardGen = boardGenEstimate(mb);
      out.appendChild(narrow(ui.field("Board", ui.select(MB.items.map(function (b) { return [b.id, b.name + " - " + b.socket + " " + b.chipset]; }), st.board, function (v) { st.board = v; ui.set("hwdb.pcie", st); draw(); }))));

      var gpu = cur().gpu;
      var link = gpu && BCP.specs ? BCP.specs.gpuPcie(gpu) : null;
      var m = link ? /PCIe (\d)\.0 x(\d+)/.exec(link) : null;
      var gpuGen = m ? +m[1] : null, gpuLanes = m ? +m[2] : 16;
      var slot = "PCIe " + boardGen + ".0 x16";
      var eff = gpuGen ? Math.min(gpuGen, boardGen) : null;

      stats(out, [
        ["Graphics slot", mb.pcie5Gpu ? "PCIe 5.0 x16" : slot],
        ["M.2 slots", mb.m2Slots],
        ["Form factor", mb.formFactor],
        ["Chipset", mb.chipset]
      ]);
      if (gpu && gpuGen) {
        stats(out, [
          ["Card link", link],
          ["Link on this board", "PCIe " + eff + ".0 x" + gpuLanes],
          ["Bandwidth each way", (PCIE_GEN[eff - 1][1] * gpuLanes).toFixed(2) + " GB/s"]
        ]);
        out.appendChild(ui.note(gpuGen > boardGen ? "The card is faster than this slot, so it runs at the slot speed." : "The card runs at its own link speed on this board."));
      } else {
        out.appendChild(ui.note("Pick a graphics card in the calculator to see the link it gets on this board."));
      }

      out.appendChild(el("h3", null, "PCIe bandwidth by generation"));
      table(out, ["Generation", "Per lane", "x4", "x8", "x16"],
        PCIE_GEN.map(function (g) {
          return ["PCIe " + g[0] + ".0", g[1].toFixed(2) + " GB/s", (g[1] * 4).toFixed(2), (g[1] * 8).toFixed(2), (g[1] * 16).toFixed(2)];
        }));

      var p5 = MB.items.filter(function (b) { return b.pcie5Gpu; }).length;
      out.appendChild(ui.note(p5 + " of " + MB.items.length + " boards wire the graphics slot at PCIe 5.0 x16; the rest run PCIe 4.0 x16 or lower."));
      out.appendChild(ui.note("Slot sharing between M.2 and the graphics slot is per model, so check the board manual before filling every M.2 slot."));
      out.appendChild(ui.note("Where a board is not flagged PCIe 5.0 x16 the slot generation is estimated from its platform. Bandwidth figures are the standard PCIe rates, not measurements."));
    }
    draw();
  }

  // ---------- 4. Cases ----------
  function caseFit(c, mb, gpu, cooler) {
    var why = [];
    if (mb && c.fits.indexOf(mb.formFactor) < 0) why.push("Board size not supported");
    if (gpu && gpu.lengthMM > c.maxGpuLengthMM) why.push("Card too long");
    if (cooler && cooler.heightMM && cooler.heightMM > c.maxCoolerHeightMM) why.push("Cooler too tall");
    if (cooler && cooler.radiatorMM && cooler.radiatorMM > c.maxRadiatorMM) why.push("Radiator too big");
    return why;
  }

  function casesTab(box) {
    var st = ui.get("hwdb.cases", { ff: (cur().mobo && cur().mobo.formFactor) || "ATX" });
    var P = ui.panel("Case catalog and fit", CASES.items.length + " case classes");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      pillRow(out, "Build the list around a board form factor", [["ATX", "ATX"], ["mATX", "mATX"], ["ITX", "ITX"]], st.ff, function (v) { st.ff = v; ui.set("hwdb.cases", st); draw(); });

      var mb = null;
      MB.items.forEach(function (b) { if (b.formFactor === st.ff && !mb) mb = b; });
      var gpu = cur().gpu, cooler = cur().cooler;
      var list = CASES.items.slice().sort(function (a, b) { return a.priceUSD - b.priceUSD; });
      var ok = list.filter(function (c) { return caseFit(c, mb, gpu, cooler).length === 0; }).length;

      out.appendChild(ui.note(ok + " of " + list.length + " cases fit the current build."));
      table(out, ["Case", "Takes", "Max card", "Max cooler", "Max radiator", "Price", "Fit"],
        list.map(function (c) {
          var w = caseFit(c, mb, gpu, cooler);
          return [c.name, c.fits.join(" / "), c.maxGpuLengthMM + " mm", c.maxCoolerHeightMM + " mm", c.maxRadiatorMM + " mm", ui.usd(c.priceUSD), w.length ? w[0] : "Fits"];
        }));
      out.appendChild(ui.note("These are case classes (a typical mATX airflow tower and so on), not retail models, so a real model can be tighter than its class."));
    }
    draw();
  }


  // ---------- release timeline ----------
  // Years only: the catalog records launchYear for processors and graphics
  // cards and nothing finer, so no dates or quarters are shown.
  function timelineTab(box) {
    var years = {};
    BCP.cpus.items.forEach(function (c) { if (c.launchYear == null) return; years[c.launchYear] = years[c.launchYear] || { cpu: [], gpu: [] }; years[c.launchYear].cpu.push(c); });
    BCP.gpus.items.forEach(function (g) { if (g.launchYear == null) return; years[g.launchYear] = years[g.launchYear] || { cpu: [], gpu: [] }; years[g.launchYear].gpu.push(g); });
    var keys = Object.keys(years).map(Number).sort(function (a, b) { return b - a; });

    var P = ui.panel("Hardware release calendar", "what the catalog records as launched in each year");
    box.appendChild(P);
    var rows = keys.map(function (y) { return [y, years[y].cpu.length, years[y].gpu.length, years[y].cpu.length + years[y].gpu.length]; });
    table(P, ["Year", "Processors", "Graphics cards", "Total"], rows);
    P.appendChild(ui.note("The catalog stores a launch year for processors and graphics cards and nothing finer, so this calendar works in years. It is not a release date, a launch price list or an announcement feed."));

    var Y = ui.panel("By year", "the parts the catalog records for the year you pick");
    box.appendChild(Y);
    var st = ui.get("hw.year", { y: keys[0] });
    if (keys.indexOf(st.y) < 0) st.y = keys[0];
    var host = el("div"); Y.appendChild(host);
    Y.appendChild(ui.field("Year", ui.select(keys.map(function (y) { return [y, String(y)]; }), st.y, function (v) { st.y = Number(v); ui.set("hw.year", st); draw(); })));
    function draw() {
      host.innerHTML = "";
      var row = years[st.y] || { cpu: [], gpu: [] };
      if (!row.cpu.length && !row.gpu.length) { host.appendChild(ui.note("Nothing recorded for this year.")); return; }
      var list = [];
      row.cpu.forEach(function (c) { list.push([c.name, "Processor", c.brand, c.arch || "-", c.socket]); });
      row.gpu.forEach(function (g) { list.push([g.name, "Graphics card", g.brand, g.arch || "-", g.vramGB ? g.vramGB + " GB" : "-"]); });
      table(host, ["Part", "Type", "Brand", "Architecture", "Socket or memory"], list);
      host.appendChild(ui.note("Architecture and socket come from the catalog entry. A year is the launch year the catalog records, which is not the same as the year a part became available in your region."));
    }
    draw();
  }

  // ---------- power draw database ----------
  // Rated TDP is the vendor figure the catalog records. The draw columns are
  // the rules the Power tab already uses, applied to one part at a time:
  // 85% of TDP for a CPU in a gaming load, 90% for a GPU, and the compat
  // layer's transient allowance above a GPU's rated power. Nothing here is a
  // measurement, and the catalog does not record PPT or PL2, so a CPU's peak
  // column stays at its rated TDP instead of guessing above it.
  function powerTab(box) {
    var c = COMPAT.psu;
    var st = ui.get("hwdb.power", { type: "all", q: "", byName: false });
    var P = ui.panel("Power draw database", "rated TDP and estimated draw for every CPU and GPU");
    box.appendChild(P);
    var list = el("div"); P.appendChild(list);

    function rowsOf() {
      var out = [];
      if (st.type !== "gpu") BCP.cpus.items.forEach(function (x) {
        out.push({ name: x.name, type: "Processor", tdp: x.tdpW, game: Math.round(x.tdpW * 0.85), peak: x.tdpW, psu: BCP.engine.recommendedPsuW(x.tdpW, 150) });
      });
      if (st.type !== "cpu") BCP.gpus.items.forEach(function (x) {
        out.push({ name: x.name, type: "Graphics card", tdp: x.tdpW, game: Math.round(x.tdpW * 0.9), peak: Math.round(x.tdpW * c.gpuSpikeFactor), psu: BCP.engine.recommendedPsuW(120, x.tdpW) });
      });
      var q = (st.q || "").toLowerCase();
      if (q) out = out.filter(function (r) { return r.name.toLowerCase().indexOf(q) >= 0; });
      out.sort(st.byName
        ? function (a, b) { return a.name.localeCompare(b.name); }
        : function (a, b) { return b.tdp - a.tdp || a.name.localeCompare(b.name); });
      return out;
    }


    function results(h) {
      h.innerHTML = "";
      var all = rowsOf();
      var cpus = all.filter(function (r) { return r.type === "Processor"; });
      var gpus = all.filter(function (r) { return r.type === "Graphics card"; });
      var hotC = cpus.slice().sort(function (a, b) { return b.tdp - a.tdp; })[0];
      var hotG = gpus.slice().sort(function (a, b) { return b.tdp - a.tdp; })[0];
      var over = gpus.filter(function (r) { return r.tdp >= 300; }).length;
      stats(h, [
        ["Parts listed", String(all.length), cpus.length + " processors, " + gpus.length + " graphics cards"],
        ["Hottest CPU", hotC ? hotC.tdp + "W" : "-", hotC ? hotC.name : "none in this filter"],
        ["Hottest GPU", hotG ? hotG.tdp + "W" : "-", hotG ? hotG.name : "none in this filter"],
        ["GPUs at 300W or more", String(over), "want an ATX 3.x unit with a native 16-pin cable"]
      ]);
      if (!all.length) { h.appendChild(ui.note("No part matches that name.")); return; }
      table(h, ["Part", "Type", "Rated TDP (W)", "Gaming draw (W)", "Peak with transients (W)", "Recommended PSU (W)"],
        all.map(function (r) { return [r.name, r.type, r.tdp, r.game, r.peak, r.psu]; }));
      h.appendChild(ui.note("Rated TDP is the vendor figure from the catalog. The other columns are rules on top of it, not measurements: a CPU draws about 85% of its TDP in a gaming load, a GPU about 90%, and a GPU's peak adds the 15% transient allowance the compatibility layer already uses. The catalog does not record PPT or PL2, so a processor's peak stays at its rated TDP rather than guessing above it."));
      h.appendChild(ui.note("Recommended PSU pairs each part with a 150 W graphics card for processors and a 120 W processor for graphics cards, so it is a floor for a whole build, not a verdict on the part on its own."));
    }

    function draw() {
      list.innerHTML = "";
      pillRow(list, null, [["all", "All parts"], ["cpu", "CPUs"], ["gpu", "GPUs"]], st.type, function (v) { st.type = v; ui.set("hwdb.power", st); draw(); });
      var row = el("div", "cmp-controls");
      var q = el("input"); q.type = "search"; q.className = "sm-q"; q.placeholder = "Filter by name"; q.value = st.q;
      q.addEventListener("input", function () { st.q = q.value; ui.set("hwdb.power", st); results(host); });
      row.appendChild(ui.field("Name", q));
      var sf = ui.field("Sort", ui.select([["power", "Highest power first"], ["name", "Name"]], st.byName ? "name" : "power", function (v) { st.byName = v === "name"; ui.set("hwdb.power", st); draw(); }));
      sf.style.maxWidth = "260px";
      row.appendChild(sf);
      list.appendChild(row);
      var host = el("div"); list.appendChild(host);
      results(host);
    }
    draw();
  }

  BCP.addHub({
    key: "hwdb", label: "Hardware DB", before: "dash",
    title: "Hardware database.",
    intro: "Motherboards, memory fit, PCIe slots and cases: the parts around the CPU and GPU, checked against each other instead of listed in isolation.",
    subs: [
      { id: "boards", label: "Motherboards", render: boardsTab },
      { id: "memory", label: "Memory fit", render: memoryTab },
      { id: "pcie", label: "PCIe slots", render: pcieTab },
      { id: "cases", label: "Cases", render: casesTab },
      { id: "timeline", label: "Release calendar", render: timelineTab },
      { id: "power", label: "Power draw", render: powerTab }
    ]
  });

  BCP.hwdb = { kitWhy: kitWhy, caseFit: caseFit, channelOf: channelOf };
})();
