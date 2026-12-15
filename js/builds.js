/* ============================================================
 * BUILDS HUB - recommended builds by tier, use case, game, software,
 * resolution and priority, with ratings, alternatives and one-click
 * load into the Calculator. Builds are assembled by the engine from the
 * curated catalog; these are recommendations, not sold prebuilt PCs.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, eng = BCP.engine, el = ui.el;
  var RES = { p1080: "1080p", p1440: "1440p", p2160: "4K" };
  var TIERS = [["entry", "Entry-level", 700], ["mid", "Mid-range", 1300], ["high", "High-end", 2200], ["enth", "Enthusiast", 3500], ["flag", "Flagship", 6000]];
  var USE = [["gaming", "Gaming"], ["streaming", "Streaming (game + encode)"], ["productivity", "Workstation / productivity"], ["content", "Content creation"], ["programming", "Programming"], ["ai", "AI / ML workstation"]];
  var PRIO = [["perf", "Best performance"], ["value", "Best value"], ["power", "Best power efficiency"], ["upgrade", "Best upgradeability"]];
  var S = ui.get("bd.s", { tier: "mid", use: "gaming", res: "p1440", prio: "value", budget: 0, game: "", sw: "" });
  function save() { ui.set("bd.s", S); }
  function cb(c) { return BCP.benchmarks.cpu[c.id]; }
  function gs(g) { return BCP.benchmarks.gpu[g.id]; }
  function budgetOf() { return S.budget > 0 ? S.budget : TIERS.filter(function (t) { return t[0] === S.tier; })[0][2]; }
  function wlOf(u) { return u === "gaming" ? "gaming" : u === "streaming" ? "streaming" : "productivity"; }

  function cands(budget, use, res, floor) {
    var list = eng.generateBuilds(budget, wlOf(use), res, 120).filter(function (b) { return !floor || b.total >= budget * floor; });
    var thr = function (c) { return c.cpu.threads; };
    list.forEach(function (b) {
      b.score = b.eff;
      if (use === "content") b.score = 0.55 * cb(b.cpu).productivity + 0.45 * gs(b.gpu);
      if (use === "programming") b.score = 0.8 * cb(b.cpu).productivity + 0.1 * Math.min(100, thr(b) * 3) + 0.1 * (b.ram.capacityGB >= 32 ? 100 : 40);
      if (use === "ai") b.score = 0.7 * Math.min(100, b.gpu.vramGB * 4.2) + 0.3 * gs(b.gpu);
    });
    return list;
  }
  function rank(list, prio, use) {
    function pw(b) { return b.cpu.tdpW + b.gpu.tdpW; }
    function up(b) { var s = 0; if (/AM5|1851/.test(b.cpu.socket)) s += 50; else if (/AM4|1700/.test(b.cpu.socket)) s += 20; s += Math.min(20, (b.mobo.ramSlots || 2) * 5); s += Math.min(15, (b.psu.wattageW - eng.recommendedPsuW(b.cpu.tdpW, b.gpu.tdpW)) / 20); s += b.mobo.m2Slots >= 3 ? 10 : 4; s += b.mobo.pcie5Gpu ? 5 : 0; return s; }
    var key = { perf: function (b) { return b.score; }, value: function (b) { return b.score / b.total; }, power: function (b) { return b.score / pw(b); }, upgrade: function (b) { return up(b) * 2 + b.score * 0.5; } }[prio];
    return list.slice().sort(function (a, b) { return key(b) - key(a); });
  }
  function grade(s) { return s >= 90 ? "A" : s >= 80 ? "B" : s >= 65 ? "C" : s >= 50 ? "D" : "F"; }
  function selOf(b, res, wl) { var cur = BCP.getSelection(); return { cpu: b.cpu, gpu: b.gpu, mobo: b.mobo, ram: b.ram, psu: b.psu, cooler: b.cooler, storage: b.storage, case_: cur.case_, res: res, workload: wl }; }
  function fpsFor(b, g, res, wl) { return eng.gameFps(g, cb(b.cpu).gaming, gs(b.gpu), res, wl, b.gpu.vramGB); }
  function load(b, res, wl) { var cur = BCP.getSelection(); var code = [b.cpu.id, b.gpu.id, b.mobo.id, b.ram.id, b.psu.id, b.cooler.id, cur.case_ ? cur.case_.id : "", b.storage.id, res, wl].join(","); if (BCP.applyBuildCode) { BCP.applyBuildCode(code); var t = document.querySelector('.tab-btn[data-view="calc"]'); if (t) t.click(); } }
  function chips(P, opts, val, cb2) { var r = el("div", "mk-chips"); opts.forEach(function (o) { var b = el("button", "mk-chip" + (o[0] === val ? " on active" : ""), o[1]); b.type = "button"; b.addEventListener("click", function () { cb2(o[0]); }); r.appendChild(b); }); P.appendChild(r); }

  function card(P, b, k, ctx) {
    var wl = wlOf(S.use), res = S.res, h = eng.buildHealth(selOf(b, res, wl)), hs = h ? h.score : 0, d = el("div", "adv-block");
    d.appendChild(el("h3", null, (k === 0 ? "Top pick: " : "Option " + (k + 1) + ": ") + b.cpu.name + " + " + b.gpu.name + " - " + ui.usd(b.total)));
    d.appendChild(el("p", "muted", [b.mobo.name, b.ram.name, b.storage.name, b.psu.name, b.cooler.name].join(", ")));
    var st = el("div", "pw-stats"); st.appendChild(ui.stat("Performance index", String(Math.round(b.score)))); st.appendChild(ui.stat("Value", Math.round(100 * (b.score / b.total) / ctx.bestVal) + "/100")); st.appendChild(ui.stat("Compatibility", grade(hs) + " (" + hs + ")")); st.appendChild(ui.stat("Bottleneck", b.pct + "% " + b.limiter)); d.appendChild(st);
    var g = S.game && BCP.games.items.filter(function (x) { return x.id === S.game; })[0];
    var line = []; if (g && wl !== "productivity") line.push(g.name + ": about " + fpsFor(b, g, res, wl) + " fps at " + RES[res]);
    var sw = S.sw && BCP.software.items.filter(function (x) { return x.id === S.sw; })[0];
    if (sw) { var ok = b.ram.capacityGB >= sw.ramGB; line.push(sw.name + ": needs about " + sw.ramGB + " GB RAM, this build has " + b.ram.capacityGB + " GB" + (ok ? "" : " (below the guidance)")); }
    if (S.use === "ai") line.push("GPU memory " + b.gpu.vramGB + " GB (the main limit for local AI models)");
    if (line.length) d.appendChild(el("p", null, line.join(". ") + "."));
    var bt = el("button", "hb-btn ghost", "Load in Calculator"); bt.type = "button"; bt.addEventListener("click", function () { load(b, res, wl); }); d.appendChild(bt); P.appendChild(d);
  }

  function recommend(box) {
    var rer = function () { save(); box.innerHTML = ""; recommend(box); }, P = ui.panel("Recommended builds", "pick a tier, use and priority"); box.appendChild(P);
    P.appendChild(el("h3", "an-sub", "Tier")); chips(P, TIERS.map(function (t) { return [t[0], t[1] + " (" + ui.usd(t[2]) + ")"]; }), S.tier, function (v) { S.tier = v; S.budget = 0; rer(); });
    P.appendChild(el("h3", "an-sub", "Use")); chips(P, USE, S.use, function (v) { S.use = v; rer(); });
    P.appendChild(el("h3", "an-sub", "Priority")); chips(P, PRIO, S.prio, function (v) { S.prio = v; rer(); });
    var f = el("div", "hb-form");
    f.appendChild(ui.field("Resolution", ui.select([["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]], S.res, function (v) { S.res = v; rer(); })));
    var bi = el("input"); bi.type = "number"; bi.min = 400; bi.max = 15000; bi.step = 50; bi.placeholder = ui.usd(budgetOf()).replace("$", ""); bi.value = S.budget || ""; bi.addEventListener("change", function () { var v = parseInt(bi.value, 10); S.budget = v > 0 ? Math.min(15000, v) : 0; rer(); }); f.appendChild(ui.field("Budget override (USD)", bi, "Leave empty to use the tier"));
    f.appendChild(ui.field("For a game", ui.select([["", "Any"]].concat(BCP.games.items.map(function (g) { return [g.id, g.name]; })), S.game, function (v) { S.game = v; rer(); })));
    f.appendChild(ui.field("For software", ui.select([["", "Any"]].concat(BCP.software.items.map(function (g) { return [g.id, g.name]; })), S.sw, function (v) { S.sw = v; rer(); })));
    P.appendChild(f);
    var budget = budgetOf(), list = cands(budget, S.use, S.res, S.budget > 0 ? 0 : 0.6); if (!list.length) list = cands(budget, S.use, S.res, 0);
    var R = ui.panel(RES[S.res] + " " + (USE.filter(function (u) { return u[0] === S.use; })[0][1]) + " builds up to " + ui.usd(budget), PRIO.filter(function (p) { return p[0] === S.prio; })[0][1].toLowerCase()); box.appendChild(R);
    if (!list.length) { R.appendChild(ui.note("No catalog build fits this tier and use. Try another tier or a budget override.")); return; }
    var bestVal = Math.max.apply(null, list.map(function (b) { return b.score / b.total; })), ctx = { bestVal: bestVal };
    var ranked = rank(list, S.prio, S.use); ranked.slice(0, 3).forEach(function (b, k) { card(R, b, k, ctx); });
    if (ranked.length > 3) {
      R.appendChild(el("h3", "an-sub", "Alternatives")); var t = el("table", "cmp-table lab-table"), h = el("tr"); ["Build", "Price", "Perf", "Bottleneck"].forEach(function (x) { h.appendChild(el("th", null, x)); }); t.appendChild(h);
      ranked.slice(3, 9).forEach(function (b) { var tr = el("tr"); [b.cpu.name + " + " + b.gpu.name, ui.usd(b.total), Math.round(b.score) + "/100", b.pct + "% " + b.limiter].forEach(function (x, i) { tr.appendChild(el(i ? "td" : "th", null, x)); }); t.appendChild(tr); }); var w = el("div", "lab-scroll"); w.appendChild(t); R.appendChild(w);
    }
    R.appendChild(ui.note("Parts are chosen by the same engine as the Calculator from the curated catalog, priced with curated figures (see Data health for their dates). Performance is the balanced score on the benchmark scale (RTX 4090 = 100). For content, programming and AI use, the score is a labeled heuristic that weights CPU multi-core, GPU and memory. These are recommended part lists you assemble, not sold prebuilt PCs, and no store or seller is involved."));
  }

  function monthly(box) {
    var P = ui.panel("Best value by tier", "this data refresh, gaming at 1440p"); box.appendChild(P);
    var wk = BCP.pricesLive && BCP.pricesLive.meta && BCP.pricesLive.meta.week || "n/a";
    var t = el("table", "cmp-table lab-table"), h = el("tr"); ["Tier", "Build", "Price", "Perf"].forEach(function (x) { h.appendChild(el("th", null, x)); }); t.appendChild(h);
    var hist = ui.get("bd.hist", {}), now = {};
    TIERS.forEach(function (T) {
      var l = cands(T[2], "gaming", "p1440", 0.6); if (!l.length) return; var b = rank(l, "value", "gaming")[0]; now[T[0]] = b.total;
      var tr = el("tr"); [T[1] + " (" + ui.usd(T[2]) + ")", b.cpu.name + " + " + b.gpu.name, ui.usd(b.total), Math.round(b.score) + "/100"].forEach(function (x, i) { tr.appendChild(el(i ? "td" : "th", null, x)); }); t.appendChild(tr);
    });
    var w = el("div", "lab-scroll"); w.appendChild(t); P.appendChild(w);
    hist[wk] = now; ui.set("bd.hist", hist);
    P.appendChild(ui.note("Picked by the engine from the highest score per dollar among builds that use at least 60% of the tier budget. This is not an editor's or community choice: nobody curates it. Data week " + wk + "."));
    var P2 = ui.panel("Build price tracking", "recorded on this device each time the data week changes"); box.appendChild(P2);
    var ks = Object.keys(hist).sort(); if (ks.length < 2) P2.appendChild(ui.note("One data week recorded so far (" + ks[0] + "). Come back after the next weekly refresh to see changes. History is stored on this device only."));
    var t2 = el("table", "cmp-table lab-table"), h2 = el("tr"); h2.appendChild(el("th", null, "Tier")); ks.forEach(function (k) { h2.appendChild(el("th", null, k)); }); t2.appendChild(h2);
    TIERS.forEach(function (T) { var tr = el("tr"); tr.appendChild(el("th", null, T[1])); ks.forEach(function (k) { tr.appendChild(el("td", null, hist[k][T[0]] ? ui.usd(hist[k][T[0]]) : "-")); }); t2.appendChild(tr); }); var w2 = el("div", "lab-scroll"); w2.appendChild(t2); P2.appendChild(w2);
  }

  function byGame(box) {
    var P = ui.panel("Best builds for a game", "most FPS per dollar at your resolution"); box.appendChild(P);
    var rer = function () { save(); box.innerHTML = ""; byGame(box); };
    var f = el("div", "hb-form"); f.appendChild(ui.field("Game", ui.select(BCP.games.items.map(function (g) { return [g.id, g.name]; }), S.game || BCP.games.items[0].id, function (v) { S.game = v; rer(); })));
    f.appendChild(ui.field("Resolution", ui.select([["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]], S.res, function (v) { S.res = v; rer(); })));
    f.appendChild(ui.field("Target FPS", ui.select([["60", "60"], ["90", "90"], ["120", "120"], ["144", "144"]], String(S.fps || 60), function (v) { S.fps = +v; rer(); }))); P.appendChild(f);
    var g = BCP.games.items.filter(function (x) { return x.id === (S.game || BCP.games.items[0].id); })[0], tgt = S.fps || 60, rows = [];
    TIERS.forEach(function (T) { cands(T[2], "gaming", S.res).forEach(function (b) { b.fps = fpsFor(b, g, S.res, "gaming"); b.tier = T[1]; rows.push(b); }); });
    var seen = {}; var ok = rows.filter(function (b) { return b.fps >= tgt; }).sort(function (a, b) { return a.total - b.total; }).filter(function (b) { var k = b.cpu.id + b.gpu.id; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 6);
    var R = ui.panel("Cheapest builds that reach " + tgt + " fps", g.name + " at " + RES[S.res]); box.appendChild(R);
    if (!ok.length) R.appendChild(ui.note("No catalog build up to $6,000 reaches " + tgt + " fps in this game at " + RES[S.res] + ". Try a lower target or resolution."));
    ok.forEach(function (b, k) { var d = el("div", "adv-block"); d.appendChild(el("h3", null, b.cpu.name + " + " + b.gpu.name + " - " + ui.usd(b.total))); d.appendChild(el("p", null, "About " + b.fps + " fps. " + [b.mobo.name, b.ram.name, b.psu.name].join(", ") + ".")); var bt = el("button", "hb-btn ghost", "Load in Calculator"); bt.type = "button"; bt.addEventListener("click", function () { load(b, S.res, "gaming"); }); d.appendChild(bt); R.appendChild(d); });
    R.appendChild(ui.note("FPS is the engine's estimate from the game's baseline and the benchmark scores, not a measurement. Prices are curated."));
  }

  // ---------- 6. flagship builds ----------
  // Six fixed jobs, each with a price ceiling. For every one the engine assembles
  // its top-scoring build inside that ceiling, plus the cheapest build that keeps
  // within 10% of that score. Nothing here is hand-picked or sponsored.
  var FLAG = [
    ["g4k", "4K gaming flagship", 6000, "gaming", "p2160", "The heaviest gaming target in the catalog: the most frames at 4K, price second."],
    ["g1440", "High-refresh 1440p flagship", 3500, "gaming", "p1440", "Aimed at high refresh rates at 1440p rather than 4K detail."],
    ["stream", "Streaming flagship", 4500, "streaming", "p1440", "Enough graphics for 1440p play while the processor carries the encode."],
    ["content", "Content creation flagship", 5000, "content", "p1440", "Weights multi-core and graphics together for editing and rendering."],
    ["ai", "Local AI workstation flagship", 6000, "ai", "p1440", "Graphics memory first, because the model size you can run follows VRAM."],
    ["dev", "Developer workstation flagship", 4000, "programming", "p1440", "Weights multi-core, thread count and 32 GB of memory or more."]
  ];

  function meanFps(b, res, wl) {
    var c = cb(b.cpu), g = gs(b.gpu), games = BCP.games.items;
    if (!c || !g || !games.length) return 0;
    var sum = 0;
    games.forEach(function (gm) { sum += eng.gameFps(gm, c.gaming, g, res, wl, b.gpu.vramGB) || 0; });
    return Math.round(sum / games.length);
  }

  function factLine(text) { var p = el("p", "muted"); p.appendChild(el("span", "ltr", text)); return p; }

  function upLines(b) {
    var L = [];
    if (/AM5/.test(b.cpu.socket)) L.push("AM5 socket: a later processor generation can drop into the same board.");
    else if (/1851/.test(b.cpu.socket)) L.push("LGA1851 socket: one more processor generation is expected on this board.");
    else if (/AM4/.test(b.cpu.socket)) L.push("AM4 socket: no new processors are coming for this board.");
    else L.push("The board socket is not one of the long-lived ones in the database.");
    L.push(b.mobo.ramSlots + " memory slots, " + (b.ram.modules || 2) + " used by the kit.");
    L.push(b.mobo.m2Slots + " M.2 slot" + (b.mobo.m2Slots === 1 ? "" : "s") + " for extra drives.");
    L.push(b.psu.wattageW + " W supply against " + eng.recommendedPsuW(b.cpu.tdpW, b.gpu.tdpW) + " W recommended.");
    return L;
  }

  // The engine's pick for one job, plus the cheapest build that holds within 10% of it.
  function pickFor(F) {
    var list = cands(F[2], F[3], F[4], 0);
    if (!list.length) return null;
    var top = rank(list, "perf", F[3])[0];
    var near = list.filter(function (b) { return b.score >= top.score * 0.9 && b.total < top.total * 0.95; });
    near.sort(function (a, b) { return a.total - b.total; });
    return { top: top, value: near[0] || null };
  }

  function loadBtn(b, res, wl) {
    var bt = el("button", "hb-btn ghost", "Load in Calculator"); bt.type = "button";
    bt.addEventListener("click", function () { load(b, res, wl); });
    return bt;
  }

  function flagCard(box, F) {
    var wl = wlOf(F[3]), res = F[4], pk = pickFor(F);
    var P = ui.panel(F[1], "up to " + ui.usd(F[2]));
    if (!pk) { P.appendChild(ui.note("No catalog build fits this ceiling. Try Recommended builds with a different budget.")); box.appendChild(P); return; }
    var b = pk.top, h = eng.buildHealth(selOf(b, res, wl)), hs = h ? h.score : 0;
    P.appendChild(el("p", null, F[5]));
    P.appendChild(el("h3", "an-sub", b.cpu.name + " + " + b.gpu.name + " - " + ui.usd(b.total)));
    P.appendChild(el("p", "muted", [b.mobo.name, b.ram.name, b.storage.name, b.psu.name, b.cooler.name].join(", ") + "."));
    var st = el("div", "pw-stats");
    st.appendChild(ui.stat("Performance index", String(Math.round(b.score))));
    st.appendChild(ui.stat("Bottleneck at " + RES[res], b.pct + "% " + b.limiter));
    st.appendChild(ui.stat("Compatibility", grade(hs) + " (" + hs + ")"));
    st.appendChild(ui.stat("Silicon draw", (b.cpu.tdpW + b.gpu.tdpW) + " W"));
    P.appendChild(st);
    var ul = el("div", "chk-list");
    var fd = el("div", "warn info");
    fd.appendChild(el("p", null, "Average frames per second across the " + BCP.games.items.length + " games in the database, high presets, no upscaling."));
    [["1080p", meanFps(b, "p1080", wl)], ["1440p", meanFps(b, "p1440", wl)], ["4K", meanFps(b, "p2160", wl)]].forEach(function (r) {
      fd.appendChild(factLine(r[0] + "  ·  " + r[1] + " fps"));
    });
    ul.appendChild(fd);
    var u = el("div", "warn ok");
    u.appendChild(el("p", null, "Upgrade path"));
    upLines(b).forEach(function (ln) { u.appendChild(el("p", "muted", ln)); });
    ul.appendChild(u);
    P.appendChild(ul);
    P.appendChild(loadBtn(b, res, wl));
    if (b.total < F[2] * 0.8) P.appendChild(ui.note("This is " + ui.usd(F[2] - b.total) + " under the ceiling because nothing in the catalog scores higher for this job. The ceiling is headroom here, not a spending target."));
    P.appendChild(el("h3", "an-sub", "Best value under the same ceiling"));
    if (pk.value) {
      var v = pk.value, vh = eng.buildHealth(selOf(v, res, wl));
      P.appendChild(el("p", null, v.cpu.name + " + " + v.gpu.name + " - " + ui.usd(v.total)));
      P.appendChild(el("p", "muted", [v.mobo.name, v.ram.name, v.storage.name, v.psu.name, v.cooler.name].join(", ") + "."));
      var vs = el("div", "pw-stats");
      vs.appendChild(ui.stat("Performance index", String(Math.round(v.score))));
      vs.appendChild(ui.stat("Of the top score", Math.round(100 * v.score / b.score) + "%"));
      vs.appendChild(ui.stat("Of the top price", Math.round(100 * v.total / b.total) + "%"));
      vs.appendChild(ui.stat("Compatibility", grade(vh ? vh.score : 0) + " (" + (vh ? vh.score : 0) + ")"));
      P.appendChild(vs);
      P.appendChild(loadBtn(v, res, wl));
    } else {
      P.appendChild(ui.note("No cheaper build in the catalog keeps within 10% of this score, so there is nothing to save here without giving up real performance."));
    }
    box.appendChild(P);
  }

  function flagship(box) {
    var picks = FLAG.map(function (F) { return { F: F, pk: pickFor(F) }; });
    var P = ui.panel("Six flagship jobs", "each one the engine's top-scoring build inside a fixed ceiling");
    P.appendChild(el("p", null, "A flagship here is the strongest part list the engine can assemble for one specific job at a price ceiling, not a curated or sponsored machine. Every card also shows the cheapest build that stays within 10% of that pick. Change the ceiling or the job in Recommended builds if you want a different shape."));
    var ul = el("div", "chk-list"), gpuSeen = {}, topGpu = null, topN = 0;
    picks.forEach(function (o) {
      var b = o.pk && o.pk.top; if (!b) return;
      gpuSeen[b.gpu.id] = (gpuSeen[b.gpu.id] || 0) + 1;
      if (gpuSeen[b.gpu.id] > topN) { topN = gpuSeen[b.gpu.id]; topGpu = b.gpu.name; }
      var d = el("div", "warn info");
      d.appendChild(el("p", null, o.F[1]));
      d.appendChild(factLine(ui.usd(b.total) + "  ·  index " + Math.round(b.score) + "  ·  " + b.cpu.name + " + " + b.gpu.name + (o.pk.value ? "  ·  value " + ui.usd(o.pk.value.total) : "")));
      ul.appendChild(d);
    });
    P.appendChild(ul);
    if (topN > 1) {
      P.appendChild(el("p", "muted", "Most picks share one graphics card"));
      P.appendChild(factLine(topN + " of " + FLAG.length + "  ·  " + topGpu));
      P.appendChild(ui.note("That card leads every graphics score in the catalog, so those ceilings are headroom rather than a target. The processor and the value pick under each card are what actually change."));
    }
    P.appendChild(ui.note("The performance index uses the benchmark anchors: RTX 4090 = 100 graphics, 9950X = 100 multi-core. It is an index, not a percentage, so a build can score above 100 when it beats the anchor."));
    P.appendChild(ui.note("Ceilings cover the whole part list the engine assembles (processor, graphics, board, memory, drive, power supply, cooler) at curated prices; a case is not included because you pick it in the calculator. Every figure is an estimate from the benchmarks layer, not a measurement on your machine. Nobody sells these and no store is involved: the lists are yours to source."));
    box.appendChild(P);
    FLAG.forEach(function (F) { flagCard(box, F); });
  }

  BCP.buildsApi = { cands: cands, rank: rank, TIERS: TIERS, wlOf: wlOf };

  BCP.buildRank = { cands: cands, rank: rank, load: load, fpsFor: fpsFor, wlOf: wlOf, TIERS: TIERS };

  document.addEventListener("DOMContentLoaded", function () {
    BCP.addHub({ key: "builds", label: "Builds", before: "dash", title: "Recommended builds.", intro: "Part lists picked by the engine for your tier, use, game or software, with ratings and alternatives. Load any of them into the Calculator.",
      subs: [{ id: "rec", label: "Recommended builds", render: recommend }, { id: "game", label: "By game", render: byGame }, { id: "tier", label: "Value by tier", render: monthly }, { id: "flag", label: "Flagship builds", render: flagship }] });
  });
})();
