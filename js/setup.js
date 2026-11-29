/* ============================================================
 * SETUP - Complete Setup Builder (rule-based).
 * Picks a monitor from the app's monitor catalog using the
 * Calculator build, and gives class-level guidance (not product
 * specs) for keyboard, mouse, headset, mic and webcam.
 * No peripheral database, no live prices: price ranges are
 * typical US street ranges and are labeled as guidance.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el, eng = BCP.engine;

  var USES = [["gaming", "Gaming"], ["streaming", "Streaming"], ["work", "Work and study"], ["creative", "Creative work"]];
  var BUDGETS = [["300", "$300"], ["500", "$500"], ["800", "$800"], ["1200", "$1,200"], ["2000", "$2,000"], ["3000", "$3,000"]];
  var SHARE = {
    gaming:    { monitor: .55, keyboard: .12, mouse: .10, headset: .15, mic: .08, webcam: 0 },
    streaming: { monitor: .40, keyboard: .08, mouse: .08, headset: .10, mic: .18, webcam: .16 },
    work:      { monitor: .55, keyboard: .14, mouse: .09, headset: .08, mic: .04, webcam: .10 },
    creative:  { monitor: .62, keyboard: .08, mouse: .08, headset: .06, mic: .08, webcam: .08 }
  };
  var LABEL = { keyboard: "Keyboard", mouse: "Mouse", headset: "Headset", mic: "Microphone", webcam: "Webcam" };

  // Class guidance per category and tier. Not products: what to look for at that price.
  var GUIDE = {
    keyboard: {
      entry: "Wired full-size or tenkeyless, membrane or basic mechanical. Look for a 1000 Hz polling rate and a solid frame.",
      mid: "75% or tenkeyless mechanical with hot-swappable switches. Linear switches for games, tactile for typing. Wired or 2.4 GHz wireless.",
      high: "Hot-swappable with magnetic (Hall-effect) switches and rapid trigger for fast games, or a heavy gasket-mounted board for typing. Wired or low-latency 2.4 GHz.",
      work: "Tactile or quiet switches, a layout you can type on for hours, and Bluetooth with multi-device switching if you use a laptop too."
    },
    mouse: {
      entry: "Wired, 1000 Hz, a sensor around 6,000 to 8,000 DPI is already plenty. Pick the shape that fits your hand.",
      mid: "Wireless under 70 g with a 1000 Hz polling rate. DPI numbers above 20,000 are marketing, 800 to 1600 DPI is what most players use.",
      high: "Ultralight (under 60 g) wireless. 4000 Hz and higher polling rates cost CPU time, so they suit fast CPUs and esports titles.",
      work: "Ergonomic or vertical shape, silent clicks, a precise scroll wheel, Bluetooth multi-device."
    },
    headset: {
      entry: "Wired stereo (3.5 mm or USB). Skip virtual surround: stereo with good drivers is more accurate.",
      mid: "Closed-back with a detachable microphone, USB or 2.4 GHz wireless. Comfort and clamp force matter more than driver size.",
      high: "Low-latency 2.4 GHz wireless, long battery life, a clear detachable microphone. Noise cancelling is a bonus for noisy rooms.",
      work: "Comfortable for long calls, a clear boom microphone, Bluetooth plus a USB dongle, optional noise cancelling."
    },
    mic: {
      entry: "Your headset microphone is enough. Spend the money on the monitor or headset instead.",
      mid: "USB cardioid microphone (plug and play). Place it close to your mouth and use a pop filter.",
      high: "XLR dynamic microphone with an audio interface (the interface is a separate cost). Dynamic mics ignore room noise better than condensers.",
      work: "A headset boom microphone or a small USB microphone is enough for calls."
    },
    webcam: {
      entry: "1080p at 30 fps is enough for calls. Good light matters more than the camera.",
      mid: "1080p at 30 to 60 fps with autofocus. 60 fps looks smoother when streaming.",
      high: "A good 1080p60 webcam, or a mirrorless or phone camera through a capture card. 4K webcams rarely help, because most platforms compress to 1080p.",
      work: "1080p at 30 fps with a privacy shutter is enough for meetings."
    }
  };
  var MIN = { keyboard: 20, mouse: 15, headset: 20, mic: 20, webcam: 20 };
  // Typical US street price per tier (guidance midpoints, USD)
  var MID = { keyboard: { entry: 30, mid: 70, high: 140 }, mouse: { entry: 20, mid: 55, high: 110 }, headset: { entry: 30, mid: 90, high: 200 }, mic: { entry: 0, mid: 70, high: 250 }, webcam: { entry: 25, mid: 65, high: 150 } };
  var RANGE = { keyboard: { entry: "$20 to $40", mid: "$40 to $100", high: "$100 and up" }, mouse: { entry: "$15 to $30", mid: "$30 to $80", high: "$80 and up" }, headset: { entry: "$20 to $50", mid: "$50 to $140", high: "$140 and up" }, mic: { entry: "$0 (use the headset mic)", mid: "$40 to $110", high: "$110 and up" }, webcam: { entry: "$20 to $40", mid: "$40 to $100", high: "$100 and up" } };
  var CUT = { keyboard: [40, 100], mouse: [30, 80], headset: [50, 140], mic: [40, 110], webcam: [40, 100] };

  function tierOf(cat, alloc) { var c = CUT[cat]; return alloc < c[0] ? "entry" : alloc < c[1] ? "mid" : "high"; }
  function pixels(m) { var p = m.res.split(" x "); return (+p[0]) * (+p[1]) / (1920 * 1080); }

  function medianFps(m, sel) {
    var cb = BCP.benchmarks.cpu[sel.cpu.id], gs = BCP.benchmarks.gpu[sel.gpu.id];
    var f = BCP.games.items.map(function (g) { return Math.round(eng.gameFps(g, cb.gaming, gs, m.fpsRes, sel.workload, sel.gpu.vramGB) * m.fpsScale); }).sort(function (a, b) { return a - b; });
    return f[Math.floor(f.length / 2)];
  }

  function monitorPicks(use, limit, sel) {
    var rows = BCP.monitors.items.map(function (m) {
      var med = medianFps(m, sel), usable = Math.min(m.refreshHz, med), pix = Math.sqrt(pixels(m));
      var score;
      if (use === "gaming" || use === "streaming") score = usable * pix;
      else score = pix * 100 + (m.panel === "IPS" ? 15 : m.panel === "OLED" ? 10 : 0) + Math.min(m.refreshHz, 100) * 0.2;
      return { m: m, med: med, score: score, ok: m.priceUSD <= limit };
    });
    var inB = rows.filter(function (r) { return r.ok; }).sort(function (a, b) { return b.score - a.score; });
    if (inB.length) return { rows: inB.slice(0, 3), over: false };
    return { rows: rows.sort(function (a, b) { return a.m.priceUSD - b.m.priceUSD; }).slice(0, 1), over: true };
  }

  function fit(r) {
    var ratio = r.med / r.m.refreshHz;
    if (ratio >= 1) return ["good", "Your build can reach this refresh rate in most games (estimate)."];
    if (ratio >= 0.6) return ["good", "Close to the refresh rate in most games. Esports titles will go above it."];
    if (ratio >= 0.35) return ["mid", "Playable, but demanding games will sit below the refresh rate."];
    return ["bad", "The build is too weak for this panel in demanding games."];
  }

  function render(box) {
    var sel = BCP.getSelection();
    var st = ui.get("setup", { use: "gaming", budget: "800" });
    var out = el("div");
    var P = ui.panel("Plan your desk", "monitor, keyboard, mouse, headset, mic and webcam");
    var row = el("div", "hb-form");
    row.appendChild(ui.field("What do you use the PC for?", ui.select(USES, st.use, function (v) { st.use = v; ui.set("setup", st); draw(); })));
    row.appendChild(ui.field("Budget for the desk setup", ui.select(BUDGETS, st.budget, function (v) { st.budget = v; ui.set("setup", st); draw(); }), "Monitor plus peripherals. The PC itself is not included."));
    P.appendChild(row);
    box.appendChild(P); box.appendChild(out);

    function draw() {
      out.innerHTML = "";
      if (!sel || !sel.cpu || !sel.gpu) { out.appendChild(ui.note("Pick a CPU and GPU in the Calculator first.")); return; }
      var budget = +st.budget, sh = SHARE[st.use], total = 0;
      var cfg = el("p", "muted db-line", sel.cpu.name + " + " + sel.gpu.name + " (from the Calculator tab)");
      out.appendChild(cfg);

      var M = ui.panel("Monitor", "matched to your build"); out.appendChild(M);
      var mp = monitorPicks(st.use, budget * sh.monitor * 1.15, sel);
      mp.rows.forEach(function (r, i) {
        var f = fit(r);
        var card = el("div", "gm-card mn-card");
        var head = el("div", "gm-head"); head.appendChild(el("strong", null, r.m.name)); head.appendChild(el("span", "gm-genre muted", i === 0 ? "Top pick" : "Alternative")); card.appendChild(head);
        var stats = el("div", "gm-stats"); stats.appendChild(el("span", "muted", r.m.panel + " · " + r.m.res + " · " + r.m.refreshHz + " Hz")); stats.appendChild(el("span", "gm-fps", r.med + " fps median est.")); stats.appendChild(el("span", "mn-price", ui.usd(r.m.priceUSD))); card.appendChild(stats);
        var ul = el("ul", "warn-list mn-verdict"); ul.appendChild(el("li", "warn " + f[0], f[1])); card.appendChild(ul);
        M.appendChild(card);
        if (i === 0) total += r.m.priceUSD;
      });
      if (mp.over) M.appendChild(ui.note("Your monitor share is below the cheapest panel in the catalog, so this is the cheapest one. Raise the budget or use the monitor you already have."));
      M.appendChild(ui.note("Panels are the app's own indicative catalog, not live prices. Use a DisplayPort cable for anything above 1440p at 165 Hz."));

      var Pp = ui.panel("Peripherals", "what to look for, not product picks"); out.appendChild(Pp);
      ["keyboard", "mouse", "headset", "mic", "webcam"].forEach(function (cat) {
        var alloc = budget * sh[cat], skip = sh[cat] === 0 || alloc < MIN[cat];
        var card = el("div", "gm-card mn-card");
        var head = el("div", "gm-head"); head.appendChild(el("strong", null, LABEL[cat]));
        if (skip) {
          head.appendChild(el("span", "gm-genre muted", "Optional")); card.appendChild(head);
          card.appendChild(el("p", "muted", cat === "mic" ? "Use your headset microphone and save the money." : cat === "webcam" ? "Skip it unless you make calls or stream." : "Your budget leaves little here: pick the cheapest model that is comfortable."));
          if (cat !== "mic" && cat !== "webcam") total += MID[cat].entry;
          Pp.appendChild(card); return;
        }
        var tier = tierOf(cat, alloc);
        head.appendChild(el("span", "gm-genre muted", (tier === "entry" ? "Entry tier" : tier === "mid" ? "Mid tier" : "High tier")));
        card.appendChild(head);
        var g = (st.use === "work" || (st.use === "creative" && (cat === "keyboard" || cat === "mouse" || cat === "headset"))) && tier !== "high" ? GUIDE[cat].work : GUIDE[cat][tier];
        card.appendChild(el("p", null, g));
        var s = el("div", "gm-stats"); s.appendChild(el("span", "muted", "Typical price")); s.appendChild(el("span", "mn-price", RANGE[cat][tier])); card.appendChild(s);
        total += MID[cat][tier];
        Pp.appendChild(card);
      });

      var S = ui.panel("Setup total", "estimate"); out.appendChild(S);
      var stats2 = el("div", "pw-stats");
      stats2.appendChild(ui.stat("Estimated setup cost", ui.usd(total), total > budget * 1.1 ? "bad" : "good"));
      stats2.appendChild(ui.stat("Your budget", ui.usd(budget)));
      S.appendChild(stats2);
      S.appendChild(ui.note(total > budget * 1.1 ? "This plan runs over your budget. Lower the monitor tier first, it is the biggest part." : "This plan fits your budget."));
      if (total < budget * 0.8) S.appendChild(ui.note("You have room left. Put it into the monitor first, then the headset or mouse."));
      S.appendChild(ui.note("Rule-based guidance. The monitor comes from the app's catalog and your build. Peripherals are described by class and typical US price range, not by product, and nothing here is a live quote."));
    }
    draw();
  }

  document.addEventListener("DOMContentLoaded", function () {
    BCP.addHub({ key: "setup", label: "Setup", before: "dash", title: "Plan the whole desk.", intro: "Pick a monitor that your build can feed, then see what to look for in a keyboard, mouse, headset, microphone and webcam for your budget.", subs: [{ id: "plan", label: "Desk setup", render: render }] });
  });
})();
