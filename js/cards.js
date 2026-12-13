/* ============================================================
 * CARDS - a component card overlay: open any part from a table and see
 * its specs, its price, where the data comes from, and a button that
 * loads it into the calculator. Reads the same layers as everything
 * else, so a card can only show what the data actually records.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el;

  var KINDS = {
    cpu: { layer: function () { return BCP.cpus; }, sel: "cpuId", label: "Processor",
      rows: function (c) { return [["Socket", c.socket], ["Cores", c.cores + " cores, " + c.threads + " threads"], ["Clocks", (c.baseGHz || "-") + " to " + (c.boostGHz || "-") + " GHz"], ["L3 cache", (c.l3MB || "-") + " MB"], ["TDP", (c.tdpW || "-") + " W"], ["Architecture", c.arch || "-"], ["Released", c.launchYear || "-"]]; } },
    gpu: { layer: function () { return BCP.gpus; }, sel: "gpuId", label: "Graphics card",
      rows: function (g) { return [["Video memory", g.vramGB + " GB"], ["TDP", (g.tdpW || "-") + " W"], ["Architecture", g.arch || "-"], ["Released", g.launchYear || "-"], ["Length", (g.lengthMM || "-") + " mm"]]; } },
    mobo: { layer: function () { return BCP.motherboards; }, sel: "moboId", label: "Motherboard",
      rows: function (m) { return [["Socket", m.socket], ["Chipset", m.chipset], ["Form factor", m.formFactor], ["Memory", (m.ramType === "any" ? "Any" : m.ramType) + ", " + m.ramSlots + " slots, up to " + m.maxRamGB + " GB"], ["M.2 slots", m.m2Slots], ["PCIe 5.0 x16", m.pcie5Gpu ? "Yes" : "No"]]; } },
    ram: { layer: function () { return BCP.memoryKits; }, sel: "ramId", label: "Memory kit",
      rows: function (k) { return [["Type", k.type], ["Speed", k.speedMTs + " MT/s"], ["Capacity", k.capacityGB + " GB"], ["Modules", k.modules], ["CAS latency", "CL" + k.casLatency]]; } },
    psu: { layer: function () { return BCP.psus; }, sel: "psuId", label: "Power supply",
      rows: function (p) { return [["Wattage", p.wattageW + " W"], ["Efficiency", "80 Plus " + p.efficiency], ["Modular", p.modular], ["ATX 3.x", p.atx31 ? "Yes" : "No"]]; } },
    cooler: { layer: function () { return BCP.coolers; }, sel: "coolerId", label: "Cooler",
      rows: function (c) { return [["Type", c.type], ["Rated for", c.tdpRatingW + " W"], ["Height", c.heightMM ? c.heightMM + " mm" : "-"], ["Radiator", c.radiatorMM ? c.radiatorMM + " mm" : "-"], ["Sockets", c.sockets.join(", ")]]; } },
    case_: { layer: function () { return BCP.cases; }, sel: "caseId", label: "Case",
      rows: function (c) { return [["Takes", c.fits.join(" / ")], ["Max card", c.maxGpuLengthMM + " mm"], ["Max cooler", c.maxCoolerHeightMM + " mm"], ["Max radiator", c.maxRadiatorMM + " mm"]]; } },
    ssd: { layer: function () { return BCP.storage; }, sel: "storageId", label: "Storage",
      rows: function (s) { return [["Capacity", s.capacityGB + " GB"], ["Interface", s.interface], ["Read speed", s.readMBs ? s.readMBs + " MB/s" : "-"]]; } }
  };

  var overlay = null;

  function close() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.removeEventListener("keydown", onKey);
  }
  function onKey(e) { if (e.key === "Escape") close(); }

  function open(kind, id) {
    var K = KINDS[kind];
    if (!K) return;
    var layer = K.layer();
    var item = null;
    for (var i = 0; i < layer.items.length; i++) if (layer.items[i].id === id) item = layer.items[i];
    if (!item) return;
    close();

    overlay = el("div", "card-overlay");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", item.name);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });

    var box = el("div", "card-box");
    var head = el("div", "card-head");
    head.appendChild(el("span", "card-kind", K.label));
    head.appendChild(el("h2", null, item.name));
    var x = el("button", "card-x", "\u00d7");
    x.type = "button"; x.setAttribute("aria-label", "Close"); x.addEventListener("click", close);
    head.appendChild(x);
    box.appendChild(head);

    var t = el("table", "cmp-table card-table");
    K.rows(item).forEach(function (r) {
      var tr = el("tr");
      tr.appendChild(el("th", null, r[0]));
      tr.appendChild(el("td", "ltr", r[1] == null || r[1] === "" ? "-" : String(r[1])));
      t.appendChild(tr);
    });
    box.appendChild(t);

    var bench = null;
    if (kind === "cpu" && BCP.benchmarks.cpu[id]) bench = "Gaming " + BCP.benchmarks.cpu[id].gaming + " · Multi-core " + BCP.benchmarks.cpu[id].productivity;
    if (kind === "gpu" && BCP.benchmarks.gpu[id]) bench = "Score " + BCP.benchmarks.gpu[id];
    if (bench) box.appendChild(ui.note(bench + " (relative score)"));

    var foot = el("div", "card-foot");
    foot.appendChild(el("strong", "ltr", ui.usd(item.priceUSD) + (item.est ? " est." : "")));
    var use = el("button", "card-use", "Use in the calculator");
    use.type = "button";
    use.addEventListener("click", function () {
      var patch = {}; patch[K.sel] = item.id;
      BCP.setSelection(patch);
      close();
      var calc = document.querySelector('.tab-btn[data-view="calc"]');
      if (calc) calc.click();
    });
    foot.appendChild(use);
    box.appendChild(foot);
    box.appendChild(ui.note("Data layer: " + (layer.meta && layer.meta.layer ? layer.meta.layer : "catalog") + " \u00b7 " + (layer.meta && layer.meta.asOf ? layer.meta.asOf : "date not recorded")));
    box.appendChild(ui.note("Prices are curated snapshots unless the card says otherwise."));

    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKey);
    x.focus();
  }

  BCP.cards = { open: open, close: close, kinds: KINDS };
})();
