/* ============================================================
 * BENCH - benchmark analysis: gaming ranking, multi-core ranking,
 * and a real-world summary of the current build across the game list.
 * All scores come from the benchmarks layer (relative performance,
 * rescaled from public suites) and are estimates, not measurements.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, eng = BCP.engine, el = ui.el;
  var B = BCP.benchmarks;
  var RES = [["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]];

  function cb(c) { return B.cpu[c.id]; }
  function gsc(g) { return B.gpu[g.id]; }
  function sel() { return BCP.getSelection(); }
  function table(box, head, rows, onRow) {
    var t = el("table", "cmp-table lab-table"), h = el("tr");
    head.forEach(function (x) { h.appendChild(el("th", null, x)); });
    t.appendChild(h);
    rows.forEach(function (r, ri) {
      var tr = el("tr");
      r.forEach(function (c, i) {
        var cell = el(i ? "td" : "th", i ? null : "ltr");
        if (c && c.nodeType === 1) cell.appendChild(c); else cell.textContent = String(c);
        tr.appendChild(cell);
      });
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
  function pillRow(box, list, active, onPick) {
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
  function pctShare(score, all) {
    var below = all.filter(function (x) { return x <= score; }).length;
    return Math.round(below / all.length * 100);
  }

  // ---------- 1. gaming ranking ----------
  function gamingTab(box) {
    var st = ui.get("bn.game", { kind: "cpu", brand: "all", legacy: 1, q: "" });
    var P = ui.panel("Gaming benchmark ranking", "Relative gaming score per part");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    function draw() {
      out.innerHTML = "";
      pillRow(out, [["cpu", "Processors"], ["gpu", "Graphics cards"]], st.kind, function (v) { st.kind = v; ui.set("bn.game", st); draw(); });

      var isCpu = st.kind === "cpu";
      var rows = (isCpu ? BCP.cpus.items : BCP.gpus.items).map(function (it) {
        var s = isCpu ? (cb(it) ? cb(it).gaming : null) : gsc(it);
        return s == null ? null : { it: it, score: s };
      }).filter(Boolean);
      if (st.legacy === 0) rows = rows.filter(function (r) { return !r.it.legacy && !r.it.mobile; });
      if (st.brand !== "all") rows = rows.filter(function (r) { return r.it.brand === st.brand; });
      var ql = (st.q || "").toLowerCase();
      if (ql) rows = rows.filter(function (r) { return r.it.name.toLowerCase().indexOf(ql) >= 0; });
      rows.sort(function (a, b) { return b.score - a.score; });
      var allScores = rows.map(function (r) { return r.score; });
      var best = rows.length ? rows[0].score : 1;

      var row2 = el("div", "cmp-controls"); out.appendChild(row2);
      row2.appendChild(ui.field("Brand", ui.select([["all", "All"], ["AMD", "AMD"], ["Intel", "Intel"], ["NVIDIA", "NVIDIA"]], st.brand, function (v) { st.brand = v; ui.set("bn.game", st); draw(); })));
      row2.appendChild(ui.field("Legacy and laptop parts", ui.select([["1", "Include"], ["0", "Hide"]], String(st.legacy), function (v) { st.legacy = +v; ui.set("bn.game", st); draw(); })));
      var qi = el("input"); qi.type = "search"; qi.placeholder = "Search a part"; qi.value = st.q;
      qi.addEventListener("input", function () { st.q = qi.value; ui.set("bn.game", st); draw(); });
      var tools = el("div", "mk-tools"); tools.appendChild(qi); out.appendChild(tools);

      if (!rows.length) {
        ui.empty(out, "No parts match this search.", "Clear the search box or include legacy and laptop parts.", "Reset filters", function () {
          st.brand = "all"; st.legacy = 1; st.q = ""; ui.set("bn.game", st); draw();
        });
        return;
      }
      out.appendChild(ui.note(rows.length + " parts with a gaming score."));
      table(out, ["Rank", "Part", "Gaming score", "Gap to the best", "Percentile", "Score per watt", "Data"],
        rows.slice(0, 40).map(function (r, i) {
          var tdp = r.it.tdpW || null;
          return [i + 1, r.it.name, r.score, i === 0 ? "Best" : (best ? "-" + Math.round((1 - r.score / best) * 100) + "%" : "-"),
            pctShare(r.score, allScores) + "%", tdp ? (r.score / tdp).toFixed(2) : "-",
            r.it.legacy ? "Legacy estimate" : r.it.mobile ? "Laptop estimate" : "Current"];
        }), function (i) { if (BCP.cards) BCP.cards.open(isCpu ? "cpu" : "gpu", rows[i].it.id); });
      if (rows.length > 40) out.appendChild(ui.note("Showing the top 40 of " + rows.length + ". Use the search box to find a specific part."));
      out.appendChild(ui.note("Scores are relative (100 = the reference part in each category), rescaled from public benchmark suites. Legacy and laptop parts are estimates."));
    }
    draw();
  }

  // ---------- 2. multi-core ranking ----------
  function synthTab(box) {
    var P = ui.panel("Multi-core benchmark ranking", "Productivity score next to gaming score");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    var rows = BCP.cpus.items.map(function (c) {
      var b = cb(c);
      if (!b || c.mobile) return null;
      return { it: c, game: b.gaming, prod: b.productivity };
    }).filter(Boolean);
    rows.sort(function (a, b) { return b.prod - a.prod; });
    var best = rows.length ? rows[0].prod : 1;

    var cur = sel().cpu;
    stats(out, [
      ["Processors ranked", rows.length],
      ["Best multi-core", rows.length ? rows[0].it.name : "-"],
      ["Your processor", cur ? cur.name : "-"],
      ["Your multi-core rank", (function () {
        if (!cur) return "-";
        for (var i = 0; i < rows.length; i++) if (rows[i].it.id === cur.id) return "#" + (i + 1) + " of " + rows.length;
        return "-";
      })()]
    ]);

    table(out, ["Rank", "Processor", "Multi-core", "Gaming", "Gaming vs multi-core", "Cores", "Score per watt"],
      rows.slice(0, 30).map(function (r, i) {
        var ratio = r.prod ? Math.round(r.game / r.prod * 100) : 0;
        var tdp = r.it.tdpW || null;
        return [i + 1, r.it.name + (cur && cur.id === r.it.id ? " (yours)" : ""), r.prod, r.game,
          ratio + "%", r.it.cores, tdp ? (r.prod / tdp).toFixed(2) : "-"];
      }));
    out.appendChild(ui.note("A gaming-to-multi-core ratio near 100% means the chip is even across both; well above 100% means it is built for games, well below means it is built for multi-threaded work."));
    out.appendChild(ui.note("Showing the top 30 by multi-core score. Scores are relative estimates from public suites."));
  }

  // ---------- 3. real world ----------
  function realTab(box) {
    var P = ui.panel("Real-world summary", "What the current build averages across the game list");
    box.appendChild(P);
    var out = el("div"); P.appendChild(out);

    var s = sel();
    if (!s.cpu || !s.gpu || !cb(s.cpu) || !gsc(s.gpu)) {
      out.appendChild(ui.note("Pick a processor and a graphics card in the calculator to see the summary."));
      return;
    }
    var c = cb(s.cpu).gaming, g = gsc(s.gpu);
    var games = BCP.games.items;
    function fpsAt(res) {
      return games.map(function (gm) { return eng.gameFps(gm, c, g, res, s.workload, s.gpu.vramGB); });
    }
    var per = {}, avg = {};
    RES.forEach(function (r) {
      per[r[0]] = fpsAt(r[0]);
      avg[r[0]] = Math.round(per[r[0]].reduce(function (a, b) { return a + b; }, 0) / games.length);
    });
    var smooth = per.p1080.filter(function (f) { return f >= 60; }).length;
    var high = per.p1080.filter(function (f) { return f >= 144; }).length;
    var drop = avg.p1080 ? Math.round((1 - avg.p2160 / avg.p1080) * 100) : 0;

    stats(out, [
      ["Average at 1080p", avg.p1080 + " fps"],
      ["Average at 1440p", avg.p1440 + " fps"],
      ["Average at 4K", avg.p2160 + " fps"],
      ["Games over 60 fps at 1080p", smooth + " of " + games.length]
    ]);
    out.appendChild(ui.note("At 1080p " + high + " of " + games.length + " games clear 144 fps, and going from 1080p to 4K costs about " + drop + "% of the average frame rate."));

    out.appendChild(el("h3", null, "Per game at 1080p"));
    table(out, ["Game", "1080p", "1440p", "4K", "CPU-sensitive"],
      games.map(function (gm, i) {
        return [gm.name, per.p1080[i] + " fps", per.p1440[i] + " fps", per.p2160[i] + " fps",
          gm.cpuWeight >= 0.7 ? "Yes" : gm.cpuWeight >= 0.5 ? "Partly" : "No"];
      }));
    out.appendChild(ui.note("Frame rates are estimates from the curated game demand data and the two scores, at ultra-ish settings with no upscaling. They are not measurements of your machine."));
  }

  // ---------- 4. result sheet ----------
  var TIERS = [["Entry", 700], ["Mid", 1300], ["High", 2200], ["Flagship", 3500]];

  function avgFps(s2) {
    var c = cb(s2.cpu), g = gsc(s2.gpu), games = BCP.games.items;
    if (!c || !g || !games.length) return 0;
    var sum = 0;
    games.forEach(function (gm) { sum += eng.gameFps(gm, c.gaming, g, s2.res, s2.workload, s2.gpu.vramGB) || 0; });
    return Math.round(sum / games.length);
  }

  function sheetLine(name, s2, total) {
    var c = cb(s2.cpu) || { gaming: 0, productivity: 0 }, g = gsc(s2.gpu) || 0;
    return [name, s2.cpu.name, s2.gpu.name, ui.usd(total), Math.round(c.productivity), Math.round(g), avgFps(s2) + " fps"];
  }

  function sheetTab(box) {
    var s2 = sel();
    var P = ui.panel("Result sheet", "One sheet for the whole build, against reference builds");
    box.appendChild(P);
    if (!s2.cpu || !s2.gpu) {
      ui.empty(P, "Pick a processor and a graphics card first.", "The sheet is built from the calculator's current build.", "Open the calculator", function () { document.querySelector('.tab-btn[data-view="calc"]').click(); });
      return;
    }
    var mine = BCP.prices ? (BCP.prices.cpu[s2.cpu.id] || 0) + (BCP.prices.gpu[s2.gpu.id] || 0) + (s2.mobo ? s2.mobo.priceUSD : 0) + (s2.ram ? s2.ram.priceUSD : 0) + (s2.psu ? s2.psu.priceUSD : 0) + (s2.cooler ? s2.cooler.priceUSD : 0) + (s2.storage ? s2.storage.priceUSD : 0) + (s2.case_ ? s2.case_.priceUSD : 0) : 0;
    var rows = [sheetLine("Your build", s2, mine)];
    var refs = [];
    TIERS.forEach(function (t) {
      var list = eng.generateBuilds(t[1], s2.workload, s2.res, 40);
      if (!list.length) return;
      list.sort(function (a, b) { return b.eff - a.eff; });
      var b = list[0];
      refs.push(b);
      rows.push(sheetLine(t[0] + " reference", { cpu: b.cpu, gpu: b.gpu, res: s2.res, workload: s2.workload }, b.total));
    });

    var c = cb(s2.cpu), g = gsc(s2.gpu), fps = avgFps(s2);
    var bn = eng.bottleneck(c, g, s2.res, s2.workload, s2.cpu) || {};
    stats(P, [
      ["Processor gaming", String(Math.round(c.gaming))],
      ["Processor multi-core", String(Math.round(c.productivity))],
      ["Graphics score", String(Math.round(g))],
      ["Average fps", fps + " fps"]
    ]);
    stats(P, [
      ["Bottleneck limit", Math.round(bn.pct == null ? 0 : bn.pct) + "% \u00b7 " + (s2.res === "p2160" ? "4K" : s2.res === "p1440" ? "1440p" : "1080p")],
      ["Side that limits", bn.limiter === "cpu" ? "Processor" : bn.limiter === "gpu" ? "Graphics card" : "Balanced"],
      ["Build cost", ui.usd(mine)],
      ["Reference builds", String(refs.length)]
    ]);

    var list = el("div", "chk-list");
    rows.forEach(function (r, ri) {
      var wrap = el("div", "warn " + (ri === 0 ? "ok" : "info"));
      var head = el("div", "chk-head rk-head");
      head.appendChild(el("strong", null, r[0]));
      head.appendChild(el("span", "chk-tag rk-score ltr", r[3]));
      wrap.appendChild(head);
      var d = el("div", "chk-detail");
      d.appendChild(el("span", "ltr", r[1] + " + " + r[2]));
      wrap.appendChild(d);
      var m = el("div", "chk-fact ltr");
      m.textContent = "multi " + r[4] + " \u00b7 graphics " + r[5] + " \u00b7 " + r[6];
      wrap.appendChild(m);
      list.appendChild(wrap);
    });
    P.appendChild(list);
    var btn = el("button", "empty-btn", "Copy the result sheet");
    btn.type = "button";
    btn.addEventListener("click", function () {
      var text = "Bottleneck Calculator Pro result sheet\n" + rows.map(function (r) { return r.join(" | "); }).join("\n") + "\nScores are relative to the RTX 4090 (100 graphics) and 9950X (100 multi-core) anchors, and frame rates are estimates averaged across the game database.";
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { btn.textContent = "Copied"; setTimeout(function () { btn.textContent = "Copy the result sheet"; }, 1600); });
    });
    P.appendChild(btn);
    P.appendChild(ui.note("Scores are relative performance from the benchmarks layer, not measured runs on your machine, and average fps is the mean across the games in the database at this resolution and workload. Reference builds are the best value picks the engine makes at 700, 1300, 2200 and 3500 USD, so the comparison shows what more money buys rather than one fixed machine."));
  }

  // ---------- 5. prediction confidence ----------
  // A rule-based provenance score: how much of each number rests on listed,
  // current data. It is not a statistical interval. The app has never measured
  // frame rates on anyone's machine, so there is no error distribution to fit;
  // the bands below are fixed rules about where the numbers come from.
  function monthsAgo(s) {
    var t = String(s || ""), q = /(\d{4})-Q(\d)/.exec(t), m = /(\d{4})-(\d{2})/.exec(t), y = null, mo = null;
    if (q) { y = +q[1]; mo = (+q[2] - 1) * 3; } else if (m) { y = +m[1]; mo = +m[2] - 1; }
    if (y == null) return null;
    var now = new Date();
    return Math.max(0, (now.getFullYear() - y) * 12 + now.getMonth() - mo);
  }
  function bandOf(pts) { return pts >= 75 ? "high" : pts >= 50 ? "medium" : "low"; }
  function bandLabel(b) { return b === "high" ? "High" : b === "medium" ? "Medium" : "Low"; }
  function bandClass(b) { return b === "high" ? "warn ok" : b === "medium" ? "warn" : "warn bad"; }
  function agePenalty(mo, good, ok) { if (mo == null) return 0; return mo <= good ? 0 : mo <= ok ? 5 : 10; }
  function clampPts(n) { return Math.max(5, Math.min(95, Math.round(n))); }
  function factP(text) { var p = el("p", "muted"); p.appendChild(el("span", "ltr", text)); return p; }
  function partConf(part, priced) {
    if (!part) return { pts: 0, band: "low", why: "Nothing selected here, so there is no score to judge." };
    if (part.legacy) return { pts: 35, band: "low", why: "The catalog flags this part as legacy. It sits outside current test suites, so its score is estimated from older data." };
    if (part.mobile) return { pts: 30, band: "low", why: "This is a mobile part, and the current benchmark tables do not cover mobile chips." };
    if (!priced) return { pts: 60, band: "medium", why: "Current part with a benchmark score, but the price layer holds no figure for it." };
    return { pts: 85, band: "high", why: "Current part with a benchmark score and a curated price." };
  }

  function confCard(label, value, pts, why, ded) {
    var b = bandOf(pts), d = el("div", bandClass(b));
    d.appendChild(el("p", null, label));
    d.appendChild(factP(value));
    d.appendChild(el("p", "muted", why));
    d.appendChild(el("p", "muted", "Confidence: " + bandLabel(b)));
    d.appendChild(factP(pts + "/100"));
    if (ded > 0) { d.appendChild(el("p", "muted", "Points taken off for estimation steps and source age")); d.appendChild(factP("-" + ded)); }
    return d;
  }

  function confTab(box) {
    var s = sel();
    var P0 = ui.panel("Prediction confidence", "how much of this build's numbers rest on listed, current data");
    box.appendChild(P0);
    if (!s.cpu || !s.gpu) {
      P0.appendChild(ui.note("Pick a processor and a graphics card in the calculator. Confidence is scored per prediction, so it needs both parts."));
      return;
    }
    var bAge = monthsAgo(B.meta.asOf), gAge = monthsAgo(BCP.games.meta.asOf), pAge = monthsAgo(BCP.prices.meta.asOf);
    var bPen = agePenalty(bAge, 2, 6), gPen = agePenalty(gAge, 6, 18), pPen = agePenalty(pAge, 2, 6);
    var cpuPriced = !!BCP.prices.cpu[s.cpu.id], gpuPriced = !!BCP.prices.gpu[s.gpu.id];
    var cpuC = partConf(s.cpu, cpuPriced), gpuC = partConf(s.gpu, gpuPriced);
    var c = cb(s.cpu), g = gsc(s.gpu), resLbl = (RES.filter(function (r) { return r[0] === s.res; })[0] || RES[1])[1];
    var pair = Math.min(cpuC.pts, gpuC.pts), priced = 0, pricedNeed = 0;
    [s.cpu, s.gpu, s.mobo, s.ram, s.psu, s.cooler, s.storage].forEach(function (p) {
      if (!p) return;
      pricedNeed++;
      var v = BCP.prices.cpu[p.id] || BCP.prices.gpu[p.id] || (p.priceUSD != null ? p.priceUSD : null);
      if (v != null) priced++;
    });
    var pricePts = clampPts((pricedNeed && priced === pricedNeed ? 80 : 55) - pPen);
    var bn = c && g ? eng.bottleneck(c, g, s.res, s.workload, s.cpu) : null;
    var preds = [
      { label: "Processor gaming score", value: c ? String(c.gaming) : "-", pts: clampPts(cpuC.pts - bPen), why: cpuC.why, ded: bPen },
      { label: "Processor multi-core score", value: c ? String(c.productivity) : "-", pts: clampPts(cpuC.pts - bPen), why: cpuC.why, ded: bPen },
      { label: "Graphics score", value: g ? String(g) : "-", pts: clampPts(gpuC.pts - bPen), why: gpuC.why, ded: bPen },
      { label: "Bottleneck percentage", value: resLbl + "  ·  " + (bn ? bn.pct + "% " + bn.limiter : "-"), pts: clampPts(pair - bPen - 5), why: "Built from both scores through the resolution and workload model, so it inherits the weaker of the two parts and adds one step of estimation.", ded: bPen + 5 },
      { label: "Average frame rate", value: resLbl + "  ·  " + (c && g ? avgFps(s) + " fps" : "-"), pts: clampPts(pair - bPen - gPen - 10), why: "Multiplies the two scores by a game baseline, which stacks a third estimate on top of the two scores.", ded: bPen + gPen + 10 },
      { label: "Build total price", value: ui.usd(buildTotal(s)), pts: pricePts, why: priced + " of " + pricedNeed + " selected parts carry a curated price. Prices are a snapshot, not live listings.", ded: 80 - pricePts }
    ];
    var overall = Math.round(preds.reduce(function (a, p) { return a + p.pts; }, 0) / preds.length);
    var worst = preds.slice().sort(function (a, b) { return a.pts - b.pts; })[0];
    var st = el("div", "pw-stats");
    st.appendChild(ui.stat("Overall", overall + "/100"));
    st.appendChild(ui.stat("Band", bandLabel(bandOf(overall))));
    st.appendChild(ui.stat("Weakest number", worst.pts + "/100"));
    P0.appendChild(st);
    P0.appendChild(el("p", "muted", "Weakest link"));
    P0.appendChild(factP(worst.label + "  ·  " + worst.value));
    P0.appendChild(ui.note("This is a provenance score with fixed rules, not a statistical interval. The app has never measured frame rates on your machine, so there is no error distribution to fit: what it can tell you is where each number comes from and how current that source is."));

    var P1 = ui.panel("Each prediction", "the number, where it comes from and how far it can move");
    box.appendChild(P1);
    preds.forEach(function (p) { P1.appendChild(confCard(p.label, p.value, p.pts, p.why, p.ded)); });

    var P2 = ui.panel("The data behind it", "each selected part, judged the same way");
    box.appendChild(P2);
    var ul = el("div", "chk-list");
    [["Processor", s.cpu, cpuC], ["Graphics card", s.gpu, gpuC]].forEach(function (r) {
      var d = el("div", bandClass(r[2].band));
      d.appendChild(el("p", null, r[0]));
      d.appendChild(factP(r[1].name));
      d.appendChild(el("p", "muted", r[2].why));
      d.appendChild(el("p", "muted", "Confidence: " + bandLabel(r[2].band)));
      d.appendChild(factP(r[2].pts + "/100"));
      ul.appendChild(d);
    });
    P2.appendChild(ul);
    P2.appendChild(ui.note("The benchmarks layer labels whole layers, not single parts: table-derived scores carry high confidence and the later curated additions medium. The catalog cannot say which of the two a given part came from, so this view treats every current part as listed data and marks legacy and mobile parts down instead."));

    var P3 = ui.panel("What would raise it", "the deductions, and what removes them");
    box.appendChild(P3);
    var tips = [];
    if (s.cpu.legacy || s.gpu.legacy) tips.push("Swap the legacy part for a current one. Legacy scores are estimated from older test suites.");
    if (!cpuPriced || !gpuPriced) tips.push("Pick a part with a curated price so the total stops understating the build.");
    if (bPen > 0) tips.push("The benchmarks layer is more than two months old. A refresh against the current test suites would tighten every score.");
    if (gPen > 0) tips.push("Game baselines date from 2025-Q3. A newer baseline set would tighten the frame-rate estimate, which is the weakest number in most builds.");
    if (!tips.length) tips.push("Nothing selected is legacy, every selected part carries a price, and both layers are current. The rest of the uncertainty belongs to the method: relative scores scaled into frame rates.");
    var tl = el("div", "chk-list");
    tips.forEach(function (t) { var d = el("div", "warn info"); d.appendChild(el("p", null, t)); tl.appendChild(d); });
    P3.appendChild(tl);
    var dates = el("div", "chk-list");
    [["Benchmarks layer", B.meta.asOf], ["Game baselines", BCP.games.meta.asOf], ["Price snapshots", BCP.prices.meta.asOf]].forEach(function (r) {
      var d = el("div", "warn info");
      d.appendChild(el("p", null, r[0]));
      d.appendChild(factP(r[1]));
      dates.appendChild(d);
    });
    P3.appendChild(dates);
    P3.appendChild(ui.note("Each layer keeps its own date and confidence. Data health lists them all with their age."));
  }

  function buildTotal(s) {
    var t = 0, any = false;
    [s.cpu, s.gpu, s.mobo, s.ram, s.psu, s.cooler, s.storage].forEach(function (p) {
      if (!p) return;
      var v = BCP.prices.cpu[p.id] || BCP.prices.gpu[p.id] || p.priceUSD;
      if (v != null) { t += v; any = true; }
    });
    return any ? t : null;
  }

  // ---------- 6. workload distribution ----------
  // The same rule-based bottleneck model the calculator uses, applied to every
  // workload and resolution combination, so the split between the two parts is
  // visible across the whole matrix instead of one cell at a time. Model output,
  // not measured utilisation.
  var DIST_WL = [["gaming", "Gaming"], ["streaming", "Streaming"], ["productivity", "Productivity"]];

  function distTab(box) {
    var s = sel();
    var P = ui.panel("Workload distribution", "Where the model puts the limit across workloads and resolutions");
    box.appendChild(P);
    var cpuB = s.cpu ? cb(s.cpu) : null, gpuS = s.gpu ? gsc(s.gpu) : null;
    if (!cpuB || gpuS == null) {
      ui.empty(P, "Pick a processor and a graphics card first.", "The distribution is computed from the current build.", "Open the calculator", function () {
        document.querySelector('.tab-btn[data-view="calc"]').click();
      });
      return;
    }
    var cells = [];
    DIST_WL.forEach(function (w) {
      RES.forEach(function (r) {
        cells.push({ wl: w[0], wlLabel: w[1], res: r[0], resLabel: r[1], bn: eng.bottleneck(cpuB, gpuS, r[0], w[0], s.cpu) });
      });
    });
    function cellFor(wl, res) {
      return cells.filter(function (x) { return x.wl === wl && x.res === res; })[0];
    }
    var cpuN = cells.filter(function (c) { return c.bn.limiter === "cpu"; }).length;
    var gpuN = cells.filter(function (c) { return c.bn.limiter === "gpu"; }).length;
    var balN = cells.filter(function (c) { return c.bn.limiter === "balanced"; }).length;
    stats(P, [["CPU-limited", String(cpuN)], ["GPU-limited", String(gpuN)], ["Balanced", String(balN)]]);
    P.appendChild(ui.note("Nine combinations: three workloads at three resolutions, each judged by the same rule-based model the calculator uses. The counts above say which part the model treats as the constraint in each combination."));

    var T = ui.panel("Every combination", "Rows are workloads, columns are resolutions");
    box.appendChild(T);
    function cellText(b) {
      // One isolated left-to-right run per cell, so Arabic keeps the number and
      // the limiter in order instead of reordering them.
      return el("span", "ltr", b.pct + "% \u00b7 " + (b.limiter === "cpu" ? "CPU" : b.limiter === "gpu" ? "GPU" : "Balanced"));
    }
    var wide = el("div", "dist-wide");
    table(wide, ["Workload", "1080p", "1440p", "4K"], DIST_WL.map(function (w) {
      var line = [w[1]];
      RES.forEach(function (r) { line.push(cellText(cellFor(w[0], r[0]).bn)); });
      return line;
    }));
    T.appendChild(wide);
    // Four columns do not fit a phone, so narrow screens get one card per workload.
    var narrow = el("div", "dist-narrow");
    DIST_WL.forEach(function (w) {
      var card = el("div", "warn info");
      card.appendChild(el("p", null, w[1]));
      RES.forEach(function (r) {
        var row = el("p", "muted");
        row.appendChild(el("span", "ltr", r[1]));
        row.appendChild(document.createTextNode(" "));
        row.appendChild(cellText(cellFor(w[0], r[0]).bn));
        card.appendChild(row);
      });
      narrow.appendChild(card);
    });
    T.appendChild(narrow);
    T.appendChild(ui.note("Each cell is the bottleneck figure for that combination and the part that limits it. A wider percentage means a wider gap between the two parts."));

    var D = ui.panel("CPU demand at the selected resolution", "How much of the processor the card needs to be fully fed");
    box.appendChild(D);
    var list = el("div", "chk-list");
    DIST_WL.forEach(function (w) {
      var b = cellFor(w[0], s.res).bn;
      var share = b.cpuScore > 0 ? Math.round(b.requiredCpuScore / b.cpuScore * 100) : 0;
      var cls = share <= 100 ? "good" : share <= 130 ? "mid" : "bad";
      var verdict = share <= 100 ? "Card fully fed" : share <= 130 ? "Processor close to the limit" : "Processor cannot keep up";
      var card = el("div", "warn " + (cls === "good" ? "ok" : cls === "mid" ? "warn" : "bad"));
      card.appendChild(el("p", null, w[1]));
      var bar = el("div", "rv-bar"), fill = el("div", "rv-fill " + cls);
      fill.style.width = Math.min(100, share) + "%";
      bar.appendChild(fill);
      card.appendChild(bar);
      var line = el("p", "muted", "CPU score needed / available");
      line.appendChild(el("span", "ltr", " " + b.requiredCpuScore + " / " + b.cpuScore));
      card.appendChild(line);
      card.appendChild(el("p", null, verdict));
      list.appendChild(card);
    });
    D.appendChild(list);
    D.appendChild(ui.note("Not measured utilisation: the app has never measured your parts. Every figure here is the same rule-based estimate the calculator shows, applied to each workload and resolution, so the split moves when you change a part or the resolution."));
  }

  BCP.addHub({
    key: "bench", label: "Benchmarks", before: "dash",
    title: "Benchmarks.",
    intro: "How the parts rank against each other in games and in multi-threaded work, and what the current build averages across the game list.",
    subs: [
      { id: "game", label: "Gaming", render: gamingTab },
      { id: "synth", label: "Multi-core", render: synthTab },
      { id: "real", label: "Real world", render: realTab },
      { id: "sheet", label: "Result sheet", render: sheetTab },
      { id: "conf", label: "Confidence", render: confTab },
      { id: "dist", label: "Load split", render: distTab }
    ]
  });
})();
