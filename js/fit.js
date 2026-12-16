/* ============================================================
 * FIT - Compatibility Lab (rule-based, client side).
 * Reads the parts picked in the Calculator and checks physical fit
 * (case, GPU length, cooler height, radiator), power connectors,
 * PCIe lane budget, BIOS update needs, fan and header needs and
 * display connections. All rules are typical platform facts and
 * published form-factor limits, not a per-board manual lookup.
 * The catalog does not hold per-board header counts, per-board
 * BIOS versions or per-card connector layouts, so those rows are
 * labeled "typical" and tell you what to confirm on the product page.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el;

  var FF_RANK = { ITX: 1, mATX: 2, ATX: 3 };
  function sel() { return BCP.getSelection(); }
  function row(ul, lvl, label, msg) {
    var li = el("li", "warn " + (lvl === "good" ? "ok" : lvl === "mid" ? "warn" : lvl)); li.appendChild(el("strong", null, label)); li.appendChild(document.createTextNode(" ")); li.appendChild(el("span", null, msg)); ul.appendChild(li);
  }
  function needParts(box, s, what) {
    if (!s.cpu || !s.gpu) { box.appendChild(ui.note("Pick a CPU and GPU in the Calculator first.")); return true; }
    if (what === "mobo" && !s.mobo) { box.appendChild(ui.note("Pick a motherboard in the Calculator first. Unknown boards cannot be checked.")); return true; }
    return false;
  }
  function recPsu(s) {
    var p = BCP.compat.psu; return Math.max(p.minW, Math.ceil((s.cpu.tdpW + s.gpu.tdpW * p.gpuSpikeFactor + p.headroomW) / 50) * 50);
  }

  // ---------- core fit checks (also feeds the score) ----------
  function fitChecks(s) {
    var out = [], mob = s.mobo, cs = s.case_, cl = s.cooler;
    var laptop = mob && (mob.formFactor === "Laptop" || mob.socket === "BGA");
    if (laptop) { out.push(["info", "Platform", "Laptop and soldered platforms have no case, cooler or board to match. Physical fit checks do not apply."]); return out; }
    if (mob && cs) {
      var fits = cs.fits || [];
      if (fits.indexOf(mob.formFactor) >= 0) out.push(["good", "Board in case", "Board form factor fits the case."]);
      else out.push(["bad", "Board in case", "This case does not take that board size. Pick a case that supports the board form factor."]);
      var big = Math.max.apply(null, fits.map(function (f) { return FF_RANK[f] || 0; }));
      if (fits.indexOf(mob.formFactor) >= 0 && (FF_RANK[mob.formFactor] || 0) <= 1 && big >= 3) out.push(["info", "Board size", "A small board in a large case works, but leaves a lot of empty space."]);
    } else if (!mob) out.push(["info", "Board in case", "No motherboard picked, so the board-to-case fit is not checked."]);
    if (cs && s.gpu.lengthMM) {
      var m = cs.maxGpuLengthMM - s.gpu.lengthMM;
      if (m < 0) out.push(["bad", "GPU length", "The card is " + (-m) + " mm too long for this case."]);
      else if (m < 20) out.push(["mid", "GPU length", "Only " + m + " mm to spare. Check the front fan or radiator position."]);
      else out.push(["good", "GPU length", m + " mm of clearance for the card."]);
    } else if (cs) out.push(["info", "GPU length", "Card length is not in the catalog for this GPU. Check the vendor page against the case limit."]);
    if (cs && cl) {
      if (cl.heightMM) {
        var h = cs.maxCoolerHeightMM - cl.heightMM;
        if (h < 0) out.push(["bad", "Cooler height", "The cooler is " + (-h) + " mm too tall for this case."]);
        else if (h < 5) out.push(["mid", "Cooler height", "Only " + h + " mm to spare. Tall RAM or a bent side panel can interfere."]);
        else out.push(["good", "Cooler height", h + " mm of clearance for the cooler."]);
      }
      if (cl.radiatorMM) {
        var r = cs.maxRadiatorMM - cl.radiatorMM;
        if (r < 0) out.push(["bad", "Radiator", "The radiator is bigger than this case supports."]);
        else out.push(["good", "Radiator", "The case supports this radiator size."]);
      }
    }
    if (cl && s.cpu) {
      if (cl.sockets && cl.sockets.indexOf(s.cpu.socket) < 0) out.push(["bad", "Cooler mounting", "This cooler has no mounting kit for the CPU socket."]);
      else out.push(["good", "Cooler mounting", "The cooler supports the CPU socket."]);
      if (cl.tdpRatingW && cl.tdpRatingW < s.cpu.tdpW) out.push(["mid", "Cooler rating", "The cooler is rated " + cl.tdpRatingW + " W, below the CPU rating of " + s.cpu.tdpW + " W. Expect heat throttling."]);
      else if (cl.tdpRatingW) out.push(["good", "Cooler rating", "Cooler rating covers the CPU power rating."]);
    }
    if (mob && s.ram && mob.ramType !== "any" && s.ram.type !== mob.ramType) out.push(["bad", "Memory type", "The RAM type does not match the motherboard."]);
    else if (mob && s.ram) out.push(["good", "Memory type", "RAM type matches the motherboard."]);
    // PSU
    var rec = recPsu(s);
    if (s.psu.wattageW < rec) out.push(["bad", "PSU watts", "The PSU gives " + s.psu.wattageW + " W. This build wants about " + rec + " W."]);
    else out.push(["good", "PSU watts", "The PSU gives " + s.psu.wattageW + " W against about " + rec + " W needed."]);
    var pc = gpuPower(s.gpu);
    if (pc.need16 && !s.psu.atx31) out.push(["mid", "GPU power plug", "This card uses the 16-pin plug. The PSU has no native 16-pin cable, so you need the adapter from the card box and enough 8-pin outputs."]);
    else if (pc.need16) out.push(["good", "GPU power plug", "The PSU has a native 16-pin cable for this card."]);
    else if (pc.pins8) out.push(["good", "GPU power plug", "The card typically needs " + pc.pins8 + " x 8-pin PCIe cable. Confirm your PSU has that many outputs."]);
    else out.push(["good", "GPU power plug", "The card draws from the slot only, no extra cable needed."]);
    return out;
  }
  function gpuPower(g) {
    var t = g.tdpW || 0, nv = g.brand === "NVIDIA";
    if (t <= 75) return { pins8: 0 };
    if (nv && t >= 280 && /Ada|Blackwell/.test(g.arch || "")) return { need16: true };
    if (t <= 150) return { pins8: 1 };
    if (t <= 225) return { pins8: 2 };
    if (t <= 320) return { pins8: 3 };
    return { need16: true };
  }
  function score(list) {
    var sc = 100; list.forEach(function (x) { if (x[0] === "bad") sc -= 25; else if (x[0] === "mid") sc -= 8; });
    return Math.max(0, sc);
  }
  function list(box, items) {
    var ul = el("ul", "warn-list"); items.forEach(function (x) { row(ul, x[0], x[1], x[2]); }); box.appendChild(ul);
  }
  function head(box, s) { var p = el("p", "muted db-line", s.cpu.name + " + " + s.gpu.name + (s.mobo ? " + " + s.mobo.name : "") + " "); p.appendChild(el("span", null, "(from the Calculator tab)")); box.appendChild(p); }

  // ---------- sub-tab renderers ----------
  function rFit(box) {
    var s = sel(); if (needParts(box, s)) return; head(box, s);
    var items = fitChecks(s), sc = score(items), P = ui.panel("Compatibility score", "physical fit, memory, cooling and power");
    var g = el("div", "pw-stats"); g.appendChild(ui.stat("Score", sc + " / 100", sc >= 90 ? "good" : sc >= 70 ? "mid" : "bad"));
    g.appendChild(ui.stat("Problems", String(items.filter(function (x) { return x[0] === "bad"; }).length)));
    g.appendChild(ui.stat("Cautions", String(items.filter(function (x) { return x[0] === "mid"; }).length))); P.appendChild(g);
    P.appendChild(ui.note("Score starts at 100, minus 25 per problem and 8 per caution. It is a simple rule of thumb, not a certification."));
    box.appendChild(P);
    var P2 = ui.panel("Fit and clearance", "case, GPU, cooler, radiator, PSU"); list(P2, items); box.appendChild(P2);
    box.appendChild(ui.note("Case limits come from the catalog (vendor specs for each case class). Real cases differ a little: confirm the exact case before buying."));
  }

  var LANES = {
    "AM5": { cpu: 24, gpu: "x16", nvme: "1 to 2 x4 slots", note: "Ryzen 7000 and 9000 give 28 lanes, 24 usable for devices. 16 go to the graphics slot, 4 or 8 to CPU-attached M.2, 4 to the chipset." },
    "AM4": { cpu: 20, gpu: "x16", nvme: "1 x4 slot", note: "Ryzen 3000 and 5000 give 24 lanes, 20 usable for devices: 16 for graphics and 4 for one M.2. The chipset hangs off a separate x4 link." },
    "LGA1700": { cpu: 20, gpu: "x16", nvme: "1 x4 slot", note: "Intel 12th to 14th gen give 16 lanes for graphics and 4 for one M.2. Other drives share the chipset link." },
    "LGA1851": { cpu: 24, gpu: "x16", nvme: "2 x4 slots", note: "Core Ultra 200 gives 16 lanes for graphics plus 8 for two CPU-attached M.2 drives. The chipset has its own link." },
    "LGA1200": { cpu: 20, gpu: "x16", nvme: "1 x4 slot", note: "10th and 11th gen give 16 graphics lanes plus 4 for one M.2 (PCIe 4.0 only on 11th gen with a 500-series board)." },
    "LGA1151": { cpu: 16, gpu: "x16", nvme: "chipset only", note: "Older Intel desktop CPUs give 16 lanes, all for graphics. M.2 drives run through the chipset." },
    "LGA1151-300": { cpu: 16, gpu: "x16", nvme: "chipset only", note: "Older Intel desktop CPUs give 16 lanes, all for graphics. M.2 drives run through the chipset." },
    "LGA1150": { cpu: 16, gpu: "x16", nvme: "chipset only", note: "Older Intel desktop CPUs give 16 lanes, all for graphics. Most boards have no NVMe slot." },
    "LGA1155": { cpu: 16, gpu: "x16", nvme: "none", note: "16 lanes for graphics, PCIe 2.0 or 3.0. No NVMe support on most boards." },
    "AM3+": { cpu: 0, gpu: "x16", nvme: "none", note: "The graphics slot runs from the chipset on this platform. No NVMe support." }
  };
  var X8_GPUS = /RTX 4060|RTX 5060|RTX 3050|RX 7600|RX 9060|RX 6600|RX 6500|Arc A3|Arc B5/;
  function rLanes(box) {
    var s = sel(); if (needParts(box, s, "mobo")) return; head(box, s);
    var L = LANES[s.cpu.socket], P = ui.panel("PCIe lane budget", "typical for this CPU platform");
    if (!L) { P.appendChild(ui.note("No lane rule for this socket.")); box.appendChild(P); return; }
    var g = el("div", "pw-stats");
    g.appendChild(ui.stat("CPU lanes for devices", String(L.cpu)));
    var x8 = X8_GPUS.test(s.gpu.name), gpuGen = (BCP.compat.pcie5Gpus.indexOf(s.gpu.id) >= 0) ? 5 : 4;
    g.appendChild(ui.stat("GPU link", x8 ? "x8" : "x16"));
    g.appendChild(ui.stat("CPU-attached M.2", L.nvme)); P.appendChild(g);
    P.appendChild(ui.note(L.note)); box.appendChild(P);
    var items = [];
    var boardGen = s.mobo.pcie5Gpu ? 5 : 4;
    if (/AM3|LGA115|LGA1200|BGA/.test(s.mobo.socket) && s.cpu.launchYear < 2019) boardGen = 3;
    if (gpuGen > boardGen) items.push(["good", "Link speed", "The card runs at the speed of the board slot, a little below its own maximum. Typical loss is 0 to 2 percent."]);
    else items.push(["good", "Link speed", "The card and the board slot match."]);
    if (x8 && boardGen < 4) items.push(["mid", "Link width", "This card uses only 8 lanes. On a PCIe 3.0 board it loses a few percent in some games, more with low VRAM."]);
    else if (x8) items.push(["info", "Link width", "This card uses only 8 lanes by design. That is normal and not a fault."]);
    else items.push(["good", "Link width", "The card has a full 16-lane link."]);
    var m2 = s.mobo.m2Slots;
    if (!m2) items.push(["mid", "M.2 drives", "This board has no M.2 slot. Use SATA drives or a PCIe adapter."]);
    else if (m2 === 1) items.push(["info", "M.2 drives", "One M.2 slot. A second NVMe drive needs an adapter card in a spare slot."]);
    else items.push(["good", "M.2 drives", m2 + " M.2 slots on the board. Only the first one or two are CPU-attached, the rest share the chipset link."]);
    items.push(["info", "Sharing", "On many boards a second M.2 slot or the lower PCIe slot shares lanes with SATA ports. Check the board manual for which ports switch off."]);
    var P2 = ui.panel("What it means for your build"); list(P2, items); box.appendChild(P2);
    box.appendChild(ui.note("Lane counts are platform-level facts. Individual boards route lanes differently, so the board manual has the final word."));
  }

  function biosNeed(s) {
    var c = s.cpu, m = s.mobo, a = c.arch || "", chip = m.chipset;
    if (c.socket === "AM4") {
      if (/Zen 3/.test(a) && /A320|B350|X370|A520|B450|X470/.test(chip) && !/A520/.test(chip)) return ["mid", "A BIOS update is needed. Ryzen 5000 on this board needs a BIOS with Zen 3 support, and many boards ship with an older one.", "Update with a flash-back button or an older CPU. Some 300-series boards support it only after an update, and 16 MB BIOS chips can drop old CPUs."];
      if (/Zen 3/.test(a) && /A520|B550|X570/.test(chip)) return ["good", "Ryzen 5000 works out of the box on 500-series boards. Very early stock may need an update.", "Check the manufacturing date sticker if the board is old stock."];
      if (/Zen 2/.test(a) && /A320|B350|X370/.test(chip)) return ["mid", "Ryzen 3000 on a 300-series board needs a BIOS update.", "Update before installing the CPU."];
      return ["good", "No BIOS update expected for this pair.", "Still update to the latest stable BIOS after the first boot."];
    }
    if (c.socket === "AM5") {
      if (/Zen 5/.test(a) && /A620|B650|X670|B650E|X670E/.test(chip)) return ["mid", "Ryzen 9000 on a 600-series board may need a BIOS update. Boards sold before mid 2024 usually do.", "Look for a flash-back button or 'Ryzen 9000 Ready' on the box."];
      return ["good", "No BIOS update expected for this pair.", "Still update to the latest stable BIOS after the first boot."];
    }
    if (c.socket === "LGA1700") {
      if (/Raptor/.test(a) && /H610|B660|Z690/.test(chip)) return ["mid", "13th and 14th gen on a 600-series board need a BIOS update.", "Use a flash-back button or an older CPU to update. Also install the latest microcode update for 13th and 14th gen stability."];
      if (/Raptor/.test(a)) return ["info", "700-series boards ship with 13th gen support. Early 14th gen stock may need an update.", "Install the latest BIOS microcode update for 13th and 14th gen stability."];
      return ["good", "No BIOS update expected for this pair.", "Still update to the latest stable BIOS after the first boot."];
    }
    if (c.socket === "LGA1200") {
      if (/Rocket/.test(a) && /H410|B460|Z490/.test(chip)) return ["mid", "11th gen on a 400-series board needs a BIOS update, and PCIe 4.0 is limited.", "Update the BIOS before installing the CPU."];
      if (/Comet/.test(a) && /B560|Z590|H510/.test(chip)) return ["info", "10th gen works on 500-series boards. PCIe 4.0 is for 11th gen only.", "No update needed in most cases."];
      return ["good", "No BIOS update expected for this pair.", "Still update to the latest stable BIOS after the first boot."];
    }
    if (c.socket === "LGA1151-300") {
      if (/B360|H310|Z370|H370/.test(chip) && c.launchYear >= 2018 && /9/.test(c.name.replace(/\D/g, "").charAt(0))) return ["mid", "9th gen on an older 300-series board needs a BIOS update (Z370 and early B360 boards).", "Update with an 8th gen CPU first."];
      return ["good", "No BIOS update expected for this pair.", "Still update to the latest stable BIOS after the first boot."];
    }
    if (c.socket === "LGA1151") {
      if (/H110|B250|Z270/.test(chip) && /Kaby/.test(a)) return ["mid", "7th gen on a 100-series board needs a BIOS update.", "Update with a 6th gen CPU first."];
      return ["good", "No BIOS update expected for this pair.", "Still update to the latest stable BIOS after the first boot."];
    }
    if (c.socket === "LGA1851") return ["good", "No BIOS update expected for this pair.", "Still update to the latest stable BIOS after the first boot (early boards ship with launch BIOS versions)."];
    return ["good", "No BIOS issues expected for this older platform.", "Update to the latest BIOS if it is not already."];
  }
  function rBios(box) {
    var s = sel(); if (needParts(box, s, "mobo")) return; head(box, s);
    var b = biosNeed(s), P = ui.panel("BIOS compatibility", "does this CPU need a BIOS update on this board");
    var ul = el("ul", "warn-list"); row(ul, b[0], "BIOS", b[1]); box.appendChild(P); P.appendChild(ul);
    P.appendChild(ui.note(b[2]));
    var P2 = ui.panel("BIOS version requirements", "typical minimums by platform");
    var t = el("table", "cmp-table"), th = el("tr"); ["CPU generation", "Board family", "Needs a BIOS update?"].forEach(function (h) { th.appendChild(el("th", null, h)); }); t.appendChild(th);
    [["Ryzen 5000 (Zen 3)", "A320, B350, X370, B450, X470", "Yes, often"], ["Ryzen 5000 (Zen 3)", "A520, B550, X570", "No, in most cases"], ["Ryzen 9000 (Zen 5)", "A620, B650, X670", "Often"], ["Intel 13th and 14th gen", "H610, B660, Z690", "Yes"], ["Intel 11th gen", "H410, B460, Z490", "Yes"], ["Intel 9th gen", "Z370 and early B360", "Yes"]].forEach(function (r) {
      var tr = el("tr"); r.forEach(function (c) { tr.appendChild(el("td", null, c)); }); t.appendChild(tr);
    });
    P2.appendChild(t); P2.appendChild(ui.note("A board needs a BIOS update when its factory BIOS predates the CPU. Many modern boards have a flash-back button that updates without a CPU. This table is a typical guide: the board vendor's CPU support list is the source of truth."));
    box.appendChild(P2);
  }

  function rHeaders(box) {
    var s = sel(); if (needParts(box, s, "mobo")) return; head(box, s);
    if (s.mobo.formFactor === "Laptop" || s.mobo.socket === "BGA") { box.appendChild(ui.note("Laptop and soldered platforms have no case, cooler or board to match. Physical fit checks do not apply.")); return; }
    var st = ui.get("hdr", { fans: 4, usbc: "yes", argb: "yes", usb3: 2 });
    var P = ui.panel("Fans, headers and front panel", "what your case needs against what boards typically offer"), out = el("div");
    var f = el("div", "hb-form");
    f.appendChild(ui.field("Case fans", ui.select([["2", "2"], ["3", "3"], ["4", "4"], ["6", "6"], ["8", "8"]], String(st.fans), function (v) { st.fans = +v; ui.set("hdr", st); draw(); })));
    f.appendChild(ui.field("Front USB-C port", ui.select([["yes", "Yes"], ["no", "No"]], st.usbc, function (v) { st.usbc = v; ui.set("hdr", st); draw(); })));
    f.appendChild(ui.field("RGB fans or strips", ui.select([["yes", "Yes"], ["no", "No"]], st.argb, function (v) { st.argb = v; ui.set("hdr", st); draw(); })));
    f.appendChild(ui.field("Front USB-A ports", ui.select([["1", "1"], ["2", "2"], ["4", "4"]], String(st.usb3), function (v) { st.usb3 = +v; ui.set("hdr", st); draw(); })));
    P.appendChild(f); box.appendChild(P); box.appendChild(out);
    function draw() {
      out.innerHTML = ""; var items = [], ff = s.mobo.formFactor, cs = s.case_, cl = s.cooler;
      var heads = ff === "ATX" ? 6 : ff === "mATX" ? 5 : 3;
      var cpuHeads = cl && cl.type === "AIO" ? 2 : 1;
      var need = st.fans + cpuHeads;
      if (need <= heads) items.push(["good", "Fan headers", "A typical board of this size has about " + heads + " fan headers. You need " + need + ". That fits."]);
      else items.push(["mid", "Fan headers", "A typical board of this size has about " + heads + " fan headers. You need " + need + ". Use a fan hub or splitter (one header can run several fans if the total draw stays under 1 A)."]);
      items.push(["info", "Fan size", "Check that case fan sizes (120 or 140 mm) match the mounts. Radiator fans must also match the radiator size."]);
      if (cl && cl.type === "AIO") items.push(["info", "AIO pump", "The pump plugs into a dedicated pump header or any full-power fan header (not a low-power one)."]);
      items.push([ "good", "Front panel", "Every case uses the same 9-pin front panel header for power, reset and LEDs. The board manual shows the pin layout."]);
      var era = s.mobo.chipset;
      var oldBoard = /H61|B75|H81|B85|Z97|H110|B250|Z270|H310|B360|Z390|A320|970/.test(era);
      if (st.usbc === "yes") items.push([oldBoard ? "mid" : "good", "Front USB-C", oldBoard ? "Older boards rarely have the USB-C front header. You would need a PCIe add-in card to use the case USB-C port." : "Boards of this generation usually have a USB-C front header (the 20-pin key-A connector). Confirm it on the board spec page."]);
      var u3 = oldBoard ? "USB 3.0 header (19-pin) on most boards from 2012 onward, but some H61 or A320 boards only have USB 2.0." : "Boards of this generation have at least one USB 3 front header (19-pin).";
      items.push(["good", "Front USB-A", u3 + (st.usb3 >= 4 ? " Four front ports usually need two headers: check the case." : "")]);
      if (st.argb === "yes") items.push(["info", "RGB", "Boards usually have one or two 3-pin ARGB headers (5V) and one 4-pin RGB header (12V). Never plug 5V ARGB into a 12V RGB header: it burns the LEDs."]);
      items.push(["info", "Audio", "The front audio header is a 9-pin HD Audio connector, present on all modern boards."]);
      if (cs && cs.fits && cs.fits.indexOf(ff) < 0) items.push(["bad", "Case", "The case does not take this board size, so header positions will not line up."]);
      var P2 = ui.panel("Header and fan check"); list(P2, items); out.appendChild(P2);
      out.appendChild(ui.note("Header counts are typical for the board size. The catalog does not store per-board headers: confirm on the board spec page."));
    }
    draw();
  }

  // data rate per link (usable Gbps)
  var LINKS = { dp14: ["DisplayPort 1.4", 25.9], hdmi21: ["HDMI 2.1", 42.6], dp21: ["DisplayPort 2.1", 77.4], hdmi20: ["HDMI 2.0", 14.4], dp12: ["DisplayPort 1.2", 17.3] };
  function gpuLinks(g) {
    var a = g.arch || "";
    if (/Blackwell|RDNA 4/.test(a)) return ["dp21", "hdmi21"];
    if (/RDNA 3/.test(a)) return ["dp21", "hdmi21"];
    if (/Ada|Ampere|RDNA 2|Battlemage|Alchemist/.test(a)) return ["dp14", "hdmi21"];
    if (/Turing|RDNA$|RDNA /.test(a)) return ["dp14", "hdmi20"];
    if (/Pascal|Polaris|Vega|Maxwell|GCN/.test(a)) return ["dp14", "hdmi20"];
    return ["dp12", "hdmi20"];
  }
  function need(m) { var p = String(m.res).split(" x "), w = +p[0], h = +p[1]; return w * h * m.refreshHz * 30 * 1.12 / 1e9; }
  function rDisplay(box) {
    var s = sel(); if (needParts(box, s)) return; head(box, s);
    var st = ui.get("disp", { n: 1, id: BCP.monitors.items[0].id }), out = el("div");
    var P = ui.panel("Display compatibility", "what the graphics card can connect to"), f = el("div", "hb-form");
    f.appendChild(ui.field("Monitor", ui.select(BCP.monitors.items.map(function (m) { return [m.id, m.name]; }), st.id, function (v) { st.id = v; ui.set("disp", st); draw(); })));
    f.appendChild(ui.field("Number of monitors", ui.select([["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]], String(st.n), function (v) { st.n = +v; ui.set("disp", st); draw(); })));
    P.appendChild(f); box.appendChild(P); box.appendChild(out);
    function draw() {
      out.innerHTML = ""; var m = BCP.monitors.items.filter(function (x) { return x.id === st.id; })[0] || BCP.monitors.items[0];
      var links = gpuLinks(s.gpu), need10 = need(m), items = [];
      var best = links.map(function (k) { return LINKS[k]; }).sort(function (a, b) { return b[1] - a[1]; })[0];
      items.push(["info", "Card outputs", "This card generation typically offers " + LINKS[links[0]][0] + " and " + LINKS[links[1]][0] + "."]);
      if (need10 <= best[1]) items.push(["good", "Signal fit", "The monitor needs about " + Math.round(need10) + " Gbps. " + best[0] + " carries " + Math.round(best[1]) + " Gbps, so it runs at full speed with no compression."]);
      else if (need10 <= best[1] * 2.4) items.push(["mid", "Signal fit", "The monitor needs about " + Math.round(need10) + " Gbps, more than " + best[0] + " carries (" + Math.round(best[1]) + " Gbps). It will use display stream compression (DSC), which is visually lossless but limits some features."]);
      else items.push(["bad", "Signal fit", "The monitor needs about " + Math.round(need10) + " Gbps. " + best[0] + " cannot carry that, even with compression."]);
      if (st.n > 1) {
        items.push([st.n <= 4 ? "good" : "bad", "Multi-monitor", st.n + " displays is within what modern cards support (up to 4)."]);
        var extra = Math.round(5 * (st.n - 1));
        items.push(["info", "GPU load", "Each extra desktop monitor adds roughly " + 5 + " percent GPU load in light use. For " + st.n + " monitors that is about " + extra + " percent. Gaming on several screens costs far more."]);
        if (s.gpu.vramGB < 8) items.push(["mid", "Video memory", "Multiple monitors with under 8 GB of video memory can run short when you also game."]);
        items.push(["info", "Cables", "Mixed refresh rates work, but a window dragged between a high and a low refresh screen can stutter. Use one cable type per monitor if possible."]);
      }
      items.push(["info", "Adapter", "HDMI to DisplayPort adapters work only in one direction and are often limited to 4K 60 Hz. Prefer a monitor with the matching native input."]);
      var P2 = ui.panel("Display check"); list(P2, items); out.appendChild(P2);
      out.appendChild(ui.note("Bandwidth is an estimate (pixels x refresh x 10-bit colour plus blanking). Output versions are typical for the card generation: confirm the exact model, since partner cards differ in port count."));
    }
    draw();
  }

  BCP.fitChecks = fitChecks;

  // ---------- completeness ----------
  // Checks every slot a build needs and says what is missing or unusable. It
  // reads only the selection and the catalog fields, so a missing part is
  // reported as missing rather than assumed.
  function rComplete(box) {
    var s = sel();
    var P = ui.panel("Missing component detection", "what a working build still needs");
    box.appendChild(P);
    var SLOTS = [
      ["cpu", "Processor", s.cpu, "Nothing runs without one."],
      ["gpu", "Graphics card", s.gpu, "No display output unless the processor has integrated graphics."],
      ["mobo", "Motherboard", s.mobo, "Nothing mounts or connects without a board."],
      ["ram", "Memory", s.ram, "The system will not boot without at least one module."],
      ["storage", "Storage", s.storage, "The machine has nowhere to install an operating system."],
      ["psu", "Power supply", s.psu, "Nothing powers on."],
      ["cooler", "CPU cooler", s.cooler, "A retail boxed CPU may include one; a tray or OEM chip does not."],
      ["case_", "Case", s.case_, "Parts can run outside a case, but nothing holds or cools them as a system."]
    ];
    var missing = SLOTS.filter(function (x) { return !x[2]; });
    var g = el("div", "pw-stats");
    g.appendChild(ui.stat("Slots checked", String(SLOTS.length)));
    g.appendChild(ui.stat("Filled", String(SLOTS.length - missing.length), missing.length ? "mid" : "good"));
    g.appendChild(ui.stat("Missing", String(missing.length), missing.length ? "bad" : "good"));
    P.appendChild(g);
    var ul = el("ul", "warn-list");
    if (!missing.length) row(ul, "good", "Every slot is filled", "The build has a processor, graphics card, board, memory, storage, power supply, cooler and case.");
    else missing.forEach(function (x) { row(ul, "bad", x[1] + " is missing", x[3]); });
    P.appendChild(ul);
    P.appendChild(ui.note("A slot counts as filled when the Calculator has a part selected for it. This check does not judge whether the parts suit each other: the Fit check and the other tabs in this lab do that."));

    if (s.cpu && s.gpu) {
      var U = ui.panel("Selected but worth a second look", "parts that are present yet may not do the job");
      box.appendChild(U);
      var items = [];
      if (s.cooler && s.cpu.tdpW && s.cooler.tdpRatingW && s.cooler.tdpRatingW < s.cpu.tdpW) items.push(["bad", "Cooler rating below the processor", s.cooler.name + " is rated " + s.cooler.tdpRatingW + " W against a " + s.cpu.tdpW + " W processor. It will run, but it may throttle under a long load."]);
      if (s.ram && s.mobo && s.ram.type !== s.mobo.ramType) items.push(["bad", "Memory type mismatch", s.ram.type + " memory in a board that takes " + s.mobo.ramType + ". The system will not post."]);
      if (s.psu && s.cpu && s.gpu) { var need = recPsu(s); if (s.psu.wattageW < need) items.push(["bad", "Power supply below the recommendation", s.psu.wattageW + " W against a recommended " + need + " W for this processor and card."]); }
      if (!s.cpu.mobile && !s.cooler) items.push(["mid", "No cooler selected", "If the processor came as a retail box it includes one; a tray chip does not."]);
      if (!items.length) items.push(["good", "Nothing flagged", "Every selected part matches the others on the checks this lab can make."]);
      list(U, items);
      U.appendChild(ui.note("These are the mismatches the catalog can catch from the fields it stores. A part the catalog does not record in detail cannot be checked."));
    }
  }

  // ---------- availability of the current build ----------
  function rAvail(box) {
    var s = sel(), PL = BCP.pricesLive;
    var P = ui.panel("Component availability checker", "what the weekly feed saw in stock for the parts in this build");
    box.appendChild(P);
    if (!PL || !PL.meta) { P.appendChild(ui.note("The weekly price feed did not load, so availability cannot be read.")); return; }
    var MAP = [["cpu", "Processor", s.cpu], ["gpu", "Graphics card", s.gpu], ["mobo", "Motherboard", s.mobo], ["ram", "Memory", s.ram], ["ssd", "Storage", s.storage], ["psu", "Power supply", s.psu], ["pcase", "Case", s.case_]];
    var rows = [], have = 0;
    MAP.forEach(function (m) {
      if (!m[2]) return;
      var r = (PL[m[0]] || {})[m[2].id];
      if (r) have++;
      rows.push([m[1], m[2].name,
        r && r.days_in_stock != null ? r.days_in_stock + " of 7" : "not in the feed",
        r && r.shops_in_stock_end != null ? r.shops_in_stock_end : "-",
        r && r.retailers_in_stock_end != null ? r.retailers_in_stock_end : "-",
        r && r.products_tracked != null ? r.products_tracked : "-"]);
    });
    if (!rows.length) { P.appendChild(ui.note("Pick parts in the Calculator first.")); return; }
    var g = el("div", "pw-stats");
    g.appendChild(ui.stat("Parts in the build", String(rows.length)));
    g.appendChild(ui.stat("With feed data", String(have), have === rows.length ? "good" : "mid"));
    g.appendChild(ui.stat("Week", PL.meta.week));
    P.appendChild(g);
    var t = el("table", "cmp-table lab-table"), h = el("tr");
    ["Part", "In the build", "Days in stock", "Shops", "Retailers", "Products behind it"].forEach(function (x) { h.appendChild(el("th", null, x)); });
    t.appendChild(h);
    rows.forEach(function (r) {
      var tr = el("tr"); tr.appendChild(el("th", null, r[0]));
      r.slice(1).forEach(function (c) { var td = el("td"); td.appendChild(el("span", "ltr", String(c))); tr.appendChild(td); });
      t.appendChild(tr);
    });
    var w = el("div", "lab-scroll"); w.appendChild(t); P.appendChild(w);
    P.appendChild(ui.note("Days in stock is how many days of the week the feed saw the entry available; shops and retailers are counts at the end of the week. Where Products behind it is above one the entry covers a group of products, so the counts describe that group rather than one exact model. This is a weekly snapshot, not live stock: it cannot tell you whether a specific part is on a shelf right now."));
    P.appendChild(ui.note("Coolers are not in the price feed, so they do not appear here."));
  }

  BCP.addHub({
    key: "fit", label: "Compat Lab", before: "dash", title: "Will it all fit?",
    intro: "Check case clearance, power plugs, PCIe lanes, BIOS needs, fan headers and display connections for the build in the Calculator.",
    subs: [
      { id: "fit", label: "Fit check", render: rFit },
      { id: "lanes", label: "PCIe lanes", render: rLanes },
      { id: "bios", label: "BIOS", render: rBios },
      { id: "headers", label: "Fans and headers", render: rHeaders },
      { id: "display", label: "Displays", render: rDisplay },
      { id: "complete", label: "Completeness", render: rComplete },
      { id: "avail", label: "Availability", render: rAvail }
    ]
  });
})();
