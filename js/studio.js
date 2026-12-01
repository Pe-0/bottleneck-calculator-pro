/* ============================================================
 * STUDIO - Build Studio extras (rule-based, client side).
 *  Presets: Gaming / Workstation / Content creation builds by tier.
 *  Describe: read a short sentence (budget, use, game) and pick builds.
 *  Compare: two builds side by side (current, saved or preset).
 *  Path: a step-by-step upgrade plan from the current build.
 *  Drag and drop: drag parts from a list onto build slots.
 * "AI" here means plain keyword rules and the same engine as the
 * Calculator. Nothing learns, nothing is sent anywhere.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, eng = BCP.engine, el = ui.el;
  var RES = { p1080: "1080p", p1440: "1440p", p2160: "4K" };
  function hw(items, id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function chips(P, opts, val, cb) {
    var r = el("div", "mk-chips");
    opts.forEach(function (o) { var b = el("button", "mk-chip" + (o[0] === val ? " on active" : ""), o[1]); b.type = "button"; b.addEventListener("click", function () { cb(o[0]); }); r.appendChild(b); });
    P.appendChild(r);
  }
  function openCalc() { var b = document.querySelector('.tab-btn[data-view="calc"]'); if (b) b.click(); }
  function loadBuild(b, res, wl) {
    var cur = BCP.getSelection();
    var code = [b.cpu.id, b.gpu.id, b.mobo.id, b.ram.id, b.psu.id, b.cooler.id, cur.case_ ? cur.case_.id : "", b.storage.id, res, wl].join(",");
    if (BCP.applyBuildCode && BCP.applyBuildCode(code)) openCalc();
  }
  function avgFps(cpu, gpu, res, wl) {
    var cb = BCP.benchmarks.cpu[cpu.id], gs = BCP.benchmarks.gpu[gpu.id]; if (!cb || !gs) return 0;
    var sum = 0, n = 0; BCP.games.items.forEach(function (g) { sum += eng.gameFps(g, cb.gaming, gs, res, wl, gpu.vramGB); n++; });
    return n ? sum / n : 0;
  }

  // ---------- presets ----------
  var PRESETS = [
    ["gaming", "Gaming", "gaming", "value"],
    ["workstation", "Workstation", "productivity", "perf"],
    ["content", "Content creation", "content", "perf"]
  ];
  function presetPanel(box, P0) {
    var st = ui.get("st.pre", { tier: 1, res: "p1440" }), rer = function () { ui.set("st.pre", st); box.innerHTML = ""; presets(box); };
    var A = BCP.buildsApi;
    var P = ui.panel("Build presets", "gaming, workstation and content creation"); box.appendChild(P);
    P.appendChild(el("h3", "an-sub", "Tier"));
    chips(P, A.TIERS.map(function (t, i) { return [i, t[1] + " (" + ui.usd(t[2]) + ")"]; }), st.tier, function (v) { st.tier = +v; rer(); });
    P.appendChild(el("h3", "an-sub", "Resolution"));
    chips(P, [["p1080", "1080p"], ["p1440", "1440p"], ["p2160", "4K"]], st.res, function (v) { st.res = v; rer(); });
    var T = A.TIERS[st.tier];
    PRESETS.forEach(function (pr) {
      var R = ui.panel(pr[1] + " preset", ui.usd(T[2]) + " tier, " + RES[st.res]); box.appendChild(R);
      var list = A.cands(T[2], pr[2], st.res, 0.6); if (!list.length) list = A.cands(T[2], pr[2], st.res, 0);
      if (!list.length) { R.appendChild(ui.note("No catalog build fits this tier and preset.")); return; }
      var b = A.rank(list, pr[3], pr[2])[0], wl = A.wlOf(pr[2]);
      var h = eng.buildHealth({ cpu: b.cpu, gpu: b.gpu, mobo: b.mobo, ram: b.ram, psu: b.psu, cooler: b.cooler, storage: b.storage, case_: BCP.getSelection().case_, res: st.res, workload: wl });
      var d = el("div", "adv-block");
      d.appendChild(el("h3", null, b.cpu.name + " + " + b.gpu.name + " - " + ui.usd(b.total)));
      d.appendChild(el("p", "muted", [b.mobo.name, b.ram.name, b.storage.name, b.psu.name, b.cooler.name].join(", ")));
      var s = el("div", "pw-stats");
      s.appendChild(ui.stat("Performance", Math.round(b.score) + "/100"));
      s.appendChild(ui.stat("Build health", h ? h.score + "/100" : "-"));
      if (pr[2] === "gaming") s.appendChild(ui.stat("Bottleneck", b.pct + "% " + b.limiter));
      else s.appendChild(ui.stat("CPU multi-core score", String(Math.round(BCP.benchmarks.cpu[b.cpu.id].productivity))));
      if (pr[2] !== "productivity" && pr[2] !== "content") s.appendChild(ui.stat("Average FPS", Math.round(avgFps(b.cpu, b.gpu, st.res, wl)) + " fps"));
      else s.appendChild(ui.stat("Memory", b.ram.capacityGB + " GB"));
      d.appendChild(s);
      var bt = el("button", "hb-btn ghost", "Load in Calculator"); bt.type = "button"; bt.addEventListener("click", function () { loadBuild(b, st.res, wl); }); d.appendChild(bt);
      R.appendChild(d);
    });
    box.appendChild(ui.note("Presets are picked by the Calculator engine from the curated catalog. Gaming picks the best value, Workstation and Content creation pick the best performance for the tier. Prices are curated, see Data health for their dates."));
  }
  function presets(box) { presetPanel(box); }

  // ---------- describe your build ----------
  function normDigits(s) { return s.replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x660); }); }
  function parse(text) {
    var t = normDigits(String(text || "")).toLowerCase(), out = { notes: [] };
    var m = t.match(/\$\s?(\d[\d,]*)|(\d[\d,]*)\s?(?:\$|usd|dollars?|دولار)/) || t.match(/(?:budget|ميزانية|ميزانيتي)\D{0,8}(\d[\d,]*)/);
    var raw = m && (m[1] || m[2] || m[0].replace(/\D/g, ""));
    if (raw) { out.budget = parseInt(String(raw).replace(/,/g, ""), 10); if (out.budget < 400 || out.budget > 15000) { out.notes.push("Budget outside $400-$15,000, ignored."); out.budget = 0; } }
    if (!out.budget) { var n = t.match(/\b(\d{3,5})\b/g); if (n) { n.forEach(function (x) { var v = +x; if (!out.budget && v >= 400 && v <= 15000 && [720, 1080, 1440, 2160].indexOf(v) < 0 && !/hz|fps/.test(t.substr(t.indexOf(x) + x.length, 4))) out.budget = v; }); } }
    out.use = "gaming";
    if (/stream|بث|ستريم/.test(t)) out.use = "streaming";
    else if (/\bai\b|\bml\b|llm|machine learning|stable diffusion|ذكاء/.test(t)) out.use = "ai";
    else if (/program|coding|compile|develop|برمج/.test(t)) out.use = "programming";
    else if (/edit|render|video|blender|premiere|davinci|photoshop|content|مونتاج|تصميم|رندر/.test(t)) out.use = "content";
    else if (/workstation|office|work\b|productiv|excel|cad|شغل|عمل/.test(t) && !/game|gaming|لعب|العاب|ألعاب/.test(t)) out.use = "productivity";
    out.res = /4k|2160|uhd/.test(t) ? "p2160" : /1080|full ?hd|\bfhd\b/.test(t) ? "p1080" : "p1440";
    out.prio = /upgrade|future|ترقية/.test(t) ? "upgrade" : /quiet|efficien|power|cool|هادي|استهلاك/.test(t) ? "power" : /best|fastest|max|top|أقوى|اقوى/.test(t) ? "perf" : "value";
    out.game = null;
    BCP.games.items.forEach(function (g) { if (!out.game && t.indexOf(g.name.toLowerCase()) >= 0) out.game = g; });
    if (!out.game) { var words = { valorant: 1, fortnite: 1, cyberpunk: 1, warzone: 1, csgo: 1, cs2: 1, gta: 1 }; Object.keys(words).forEach(function (w) { if (!out.game && t.indexOf(w) >= 0) BCP.games.items.forEach(function (g) { if (!out.game && g.name.toLowerCase().replace(/[^a-z0-9]/g, "").indexOf(w) >= 0) out.game = g; }); }); }
    return out;
  }
  function describe(box) {
    var st = ui.get("st.desc", { q: "" });
    var P = ui.panel("Describe your build", "type what you want, in English or Arabic"); box.appendChild(P);
    var ta = el("textarea"); ta.rows = 3; ta.className = "sm-q"; ta.value = st.q; ta.placeholder = "Example: $1200 gaming PC for 1440p, mostly Cyberpunk";
    P.appendChild(ui.field("What do you want?", ta));
    var go = el("button", "hb-btn", "Find builds"); go.type = "button"; P.appendChild(go);
    var ex = el("div", "mk-chips"); ["$800 gaming PC for 1080p", "$1500 video editing and rendering", "$2500 4K gaming, best performance", "$1000 streaming setup"].forEach(function (x) { var b = el("button", "mk-chip", x); b.type = "button"; b.addEventListener("click", function () { ta.value = x; run(); }); ex.appendChild(b); });
    P.appendChild(ex);
    var out = el("div"); box.appendChild(out);
    function run() {
      st.q = ta.value; ui.set("st.desc", st); out.innerHTML = "";
      var r = parse(ta.value), A = BCP.buildsApi, wl = A.wlOf(r.use);
      var budget = r.budget || 1300, bTxt = r.budget ? ui.usd(budget) : ui.usd(budget) + " (assumed, none given)";
      var USE = { gaming: "Gaming", streaming: "Streaming", productivity: "Workstation", content: "Content creation", programming: "Programming", ai: "AI work" };
      var PR = { value: "best value", perf: "best performance", power: "power efficiency", upgrade: "upgradeability" };
      var I = ui.panel("What I understood", "keyword rules, not a language model"); out.appendChild(I);
      var s = el("div", "pw-stats");
      s.appendChild(ui.stat("Budget", bTxt)); s.appendChild(ui.stat("Use", USE[r.use])); s.appendChild(ui.stat("Resolution", RES[r.res])); s.appendChild(ui.stat("Priority", PR[r.prio]));
      if (r.game) s.appendChild(ui.stat("Game", r.game.name));
      I.appendChild(s);
      r.notes.forEach(function (n) { I.appendChild(ui.note(n)); });
      var list = A.cands(budget, r.use, r.res, r.budget ? 0 : 0.6); if (!list.length) list = A.cands(budget, r.use, r.res, 0);
      var R = ui.panel("Builds for you", "up to " + ui.usd(budget)); out.appendChild(R);
      if (!list.length) { R.appendChild(ui.note("No catalog build fits that. Try a higher budget.")); return; }
      A.rank(list, r.prio, r.use).slice(0, 3).forEach(function (b, k) {
        var d = el("div", "adv-block");
        d.appendChild(el("h3", null, (k === 0 ? "Top pick: " : "Option " + (k + 1) + ": ") + b.cpu.name + " + " + b.gpu.name + " - " + ui.usd(b.total)));
        d.appendChild(el("p", "muted", [b.mobo.name, b.ram.name, b.storage.name, b.psu.name, b.cooler.name].join(", ")));
        var line = "Performance " + Math.round(b.score) + "/100. Bottleneck " + b.pct + "% " + b.limiter + ".";
        if (r.game && wl !== "productivity") line += " " + r.game.name + ": about " + Math.round(eng.gameFps(r.game, BCP.benchmarks.cpu[b.cpu.id].gaming, BCP.benchmarks.gpu[b.gpu.id], r.res, wl, b.gpu.vramGB)) + " fps at " + RES[r.res] + ".";
        d.appendChild(el("p", null, line));
        var bt = el("button", "hb-btn ghost", "Load in Calculator"); bt.type = "button"; bt.addEventListener("click", function () { loadBuild(b, r.res, wl); }); d.appendChild(bt); R.appendChild(d);
      });
      R.appendChild(ui.note("This reads budget, use, resolution, priority and game names from your sentence. It does not understand other wording, and it does not learn. Same engine and curated prices as the Calculator."));
    }
    go.addEventListener("click", run); if (st.q) run();
  }

  // ---------- compare ----------
  function partsFromCode(code) {
    var p = String(code || "").split(","); if (p.length !== 10) return null;
    var o = { cpu: hw(BCP.cpus.items, p[0]), gpu: hw(BCP.gpus.items, p[1]), mobo: hw(BCP.motherboards.items, p[2]), ram: hw(BCP.memoryKits.items, p[3]), psu: hw(BCP.psus.items, p[4]), cooler: hw(BCP.coolers.items, p[5]), case_: hw(BCP.cases.items, p[6]), storage: hw(BCP.storage.items, p[7]), res: p[8], workload: p[9] };
    return o.cpu && o.gpu ? o : null;
  }
  function metrics(s, res, wl) {
    var cb = BCP.benchmarks.cpu[s.cpu.id], gs = BCP.benchmarks.gpu[s.gpu.id]; if (!cb || !gs) return null;
    var bn = eng.bottleneck(cb, gs, res, wl, s.cpu), h = eng.buildHealth({ cpu: s.cpu, gpu: s.gpu, mobo: s.mobo, ram: s.ram, psu: s.psu, cooler: s.cooler, storage: s.storage, case_: s.case_, res: res, workload: wl });
    var price = (BCP.prices.cpu[s.cpu.id] || 0) + (BCP.prices.gpu[s.gpu.id] || 0);
    ["mobo", "ram", "psu", "cooler", "storage"].forEach(function (k) { if (s[k]) price += s[k].priceUSD || 0; });
    var fps = avgFps(s.cpu, s.gpu, res, wl);
    return { gaming: cb.gaming, prod: cb.productivity, gpu: gs, bn: bn, health: h ? h.score : 0, price: price, fps: fps, fpd: price ? fps / price * 100 : 0, w: s.cpu.tdpW + s.gpu.tdpW, ram: s.ram ? s.ram.capacityGB : 0, vram: s.gpu.vramGB };
  }
  function options() {
    var o = [["cur", "Current build (Calculator)"]];
    try { JSON.parse(localStorage.getItem("bcp-saved-builds") || "[]").forEach(function (b, i) { if (b && b.code && partsFromCode(b.code)) o.push(["sv" + i, "Saved: " + (b.name || "Build " + (i + 1))]); }); } catch (e) {}
    var A = BCP.buildsApi; A.TIERS.forEach(function (T, i) { o.push(["pg" + i, "Gaming preset: " + T[1]]); });
    return o;
  }
  function resolve(id, res, wl) {
    if (id === "cur") { var s = BCP.getSelection(); return { s: s, name: "Current build" }; }
    if (id.indexOf("sv") === 0) { var b = JSON.parse(localStorage.getItem("bcp-saved-builds") || "[]")[+id.slice(2)]; var p = partsFromCode(b.code); return { s: p, name: b.name || "Saved build" }; }
    var A = BCP.buildsApi, T = A.TIERS[+id.slice(2)], l = A.cands(T[2], "gaming", res, 0.6); if (!l.length) return null;
    var x = A.rank(l, "value", "gaming")[0]; return { s: { cpu: x.cpu, gpu: x.gpu, mobo: x.mobo, ram: x.ram, psu: x.psu, cooler: x.cooler, storage: x.storage, case_: BCP.getSelection().case_ }, name: T[1] + " gaming preset" };
  }
  function compare(box) {
    var cur = BCP.getSelection(), st = ui.get("st.cmp", { a: "cur", b: "pg1" }), opts = options();
    if (!opts.some(function (o) { return o[0] === st.a; })) st.a = "cur"; if (!opts.some(function (o) { return o[0] === st.b; })) st.b = "pg1";
    var P = ui.panel("Build comparison", "two builds side by side"); box.appendChild(P);
    var f = el("div", "hb-form");
    f.appendChild(ui.field("Build A", ui.select(opts, st.a, function (v) { st.a = v; ui.set("st.cmp", st); draw(); })));
    f.appendChild(ui.field("Build B", ui.select(opts, st.b, function (v) { st.b = v; ui.set("st.cmp", st); draw(); })));
    P.appendChild(f); var out = el("div"); box.appendChild(out);
    function draw() {
      out.innerHTML = ""; var res = cur.res, wl = cur.workload, A = resolve(st.a, res, wl), B = resolve(st.b, res, wl);
      if (!A || !B) { out.appendChild(ui.note("One of these builds could not be loaded.")); return; }
      var ma = metrics(A.s, res, wl), mb = metrics(B.s, res, wl); if (!ma || !mb) { out.appendChild(ui.note("A part in one build has no benchmark score.")); return; }
      var R = ui.panel("Side by side", RES[res] + " from the Calculator settings"); out.appendChild(R);
      var t = el("table", "cmp-table lab-table"), h = el("tr"); ["", "Build A", "Build B"].forEach(function (x) { h.appendChild(el("th", null, x)); }); t.appendChild(h);
      function line(label, va, vb, fmt, hi) {
        var tr = el("tr"); tr.appendChild(el("th", null, label)); var a = el("td", null, fmt(va)), b = el("td", null, fmt(vb));
        if (va !== vb) { (hi ? va > vb : va < vb) ? a.className = "cmp-win" : b.className = "cmp-win"; } tr.appendChild(a); tr.appendChild(b); t.appendChild(tr);
      }
      function txt(label, a, b) { var tr = el("tr"); tr.appendChild(el("th", null, label)); tr.appendChild(el("td", null, a)); tr.appendChild(el("td", null, b)); t.appendChild(tr); }
      txt("Name", A.name, B.name);
      txt("CPU", A.s.cpu.name, B.s.cpu.name); txt("GPU", A.s.gpu.name, B.s.gpu.name);
      txt("Memory", A.s.ram ? A.s.ram.name : "-", B.s.ram ? B.s.ram.name : "-");
      line("Parts price", ma.price, mb.price, function (v) { return ui.usd(v); }, false);
      line("GPU score", ma.gpu, mb.gpu, function (v) { return String(Math.round(v)); }, true);
      line("CPU gaming score", ma.gaming, mb.gaming, function (v) { return String(Math.round(v)); }, true);
      line("CPU multi-core score", ma.prod, mb.prod, function (v) { return String(Math.round(v)); }, true);
      line("Average FPS", ma.fps, mb.fps, function (v) { return Math.round(v) + " fps"; }, true);
      line("FPS per $100", ma.fpd, mb.fpd, function (v) { return v.toFixed(1); }, true);
      line("Bottleneck", ma.bn.pct, mb.bn.pct, function (v) { return v + "%"; }, false);
      line("Build health", ma.health, mb.health, function (v) { return v + "/100"; }, true);
      line("CPU + GPU power", ma.w, mb.w, function (v) { return v + " W"; }, false);
      line("Video memory", ma.vram, mb.vram, function (v) { return v + " GB"; }, true);
      var w = el("div", "lab-scroll"); w.appendChild(t); R.appendChild(w);
      var df = mb.fps - ma.fps, dp = mb.price - ma.price;
      var v = "Build B is " + (Math.abs(df) < 1 ? "about equal in speed" : (df > 0 ? Math.round(df / Math.max(1, ma.fps) * 100) + " percent faster" : Math.round(-df / Math.max(1, ma.fps) * 100) + " percent slower")) + " than Build A and " + (dp === 0 ? "costs the same." : (dp > 0 ? ui.usd(dp) + " more." : ui.usd(-dp) + " less."));
      R.appendChild(el("p", null, v));
      R.appendChild(ui.note("Highlighted cells win that row. Scores and FPS are the Calculator engine's estimates, prices are curated, and the case price is left out so builds compare on the same parts."));
    }
    draw();
  }

  // ---------- upgrade path planner ----------
  function psuFor(cpu, gpu) {
    var rec = eng.recommendedPsuW(cpu.tdpW, gpu.tdpW), need31 = gpu.tdpW >= 300, best = null;
    BCP.psus.items.forEach(function (p) { if (p.wattageW >= rec && (!need31 || p.atx31) && (!best || p.priceUSD < best.priceUSD)) best = p; }); return best;
  }
  function plan(box) {
    var cur = BCP.getSelection(), st = ui.get("st.path", { steps: 3, budget: 300 });
    var P = ui.panel("Upgrade path planner", "a step-by-step plan from your current build"); box.appendChild(P);
    var f = el("div", "hb-form");
    f.appendChild(ui.field("Number of steps", ui.select([["2", "2"], ["3", "3"], ["4", "4"]], String(st.steps), function (v) { st.steps = +v; ui.set("st.path", st); draw(); })));
    f.appendChild(ui.field("Budget per step", ui.select([["150", "$150"], ["300", "$300"], ["500", "$500"], ["800", "$800"], ["1200", "$1,200"]], String(st.budget), function (v) { st.budget = +v; ui.set("st.path", st); draw(); })));
    P.appendChild(f); var out = el("div"); box.appendChild(out);
    function draw() {
      out.innerHTML = ""; if (!cur.cpu || !cur.gpu) { out.appendChild(ui.note("Pick a CPU and GPU in the Calculator first.")); return; }
      var res = cur.res, wl = cur.workload === "productivity" ? "gaming" : cur.workload, cpu = cur.cpu, gpu = cur.gpu, psu = cur.psu, ram = cur.ram, mobo = cur.mobo;
      var steps = [], spent = 0, start = avgFps(cpu, gpu, res, wl), cf = start;
      for (var i = 0; i < st.steps; i++) {
        var best = null;
        BCP.gpus.items.forEach(function (g) {
          var sc = BCP.benchmarks.gpu[g.id], pr = BCP.prices.gpu[g.id]; if (g.legacy || g.mobile || !sc || !pr || g.id === gpu.id || sc <= BCP.benchmarks.gpu[gpu.id]) return;
          var np = psuFor(cpu, g), extra = (psu && np && psu.wattageW < eng.recommendedPsuW(cpu.tdpW, g.tdpW)) || (psu && g.tdpW >= 300 && !psu.atx31) ? (np ? np.priceUSD : 0) : 0, cost = pr + extra;
          if (cost > st.budget) return; var nf = avgFps(cpu, g, res, wl), gain = nf - cf; if (gain < cf * 0.04) return;
          var m = { kind: "gpu", part: g, cost: cost, nf: nf, gain: gain, eff: gain, psu: extra ? np : null }; if (!best || m.eff > best.eff) best = m;
        });
        BCP.cpus.items.forEach(function (c) {
          var cb = BCP.benchmarks.cpu[c.id], pr = BCP.prices.cpu[c.id]; if (c.legacy || c.mobile || !cb || !pr || c.id === cpu.id || c.socket !== cpu.socket || cb.gaming <= BCP.benchmarks.cpu[cpu.id].gaming) return;
          if (mobo && mobo.socket !== c.socket) return; if (pr > st.budget) return; var nf = avgFps(c, gpu, res, wl), gain = nf - cf; if (gain < cf * 0.04) return;
          var m = { kind: "cpu", part: c, cost: pr, nf: nf, gain: gain, eff: gain }; if (!best || m.eff > best.eff) best = m;
        });
        if (!best && ram && ram.capacityGB < 32) {
          var kit = null; BCP.memoryKits.items.forEach(function (k) { if (mobo && k.type !== mobo.ramType) return; if (k.capacityGB >= 32 && k.priceUSD <= st.budget && (!kit || k.priceUSD < kit.priceUSD)) kit = k; });
          if (kit) { best = { kind: "ram", part: kit, cost: kit.priceUSD, nf: cf, gain: 0, eff: 0 }; ram = kit; }
        }
        if (!best) break;
        if (best.kind === "gpu") { gpu = best.part; if (best.psu) psu = best.psu; } else if (best.kind === "cpu") cpu = best.part;
        spent += best.cost; best.total = spent; best.before = cf; cf = best.nf; steps.push(best);
      }
      var R = ui.panel("Your path", "from " + cur.cpu.name + " + " + cur.gpu.name); out.appendChild(R);
      if (!steps.length) { R.appendChild(ui.note("No single upgrade within this budget gives a clear gain (at least 4 percent). Raise the budget per step, or the build is already well matched.")); return; }
      steps.forEach(function (s, k) {
        var d = el("div", "adv-block"), what = s.kind === "gpu" ? "Replace the GPU with " + s.part.name : s.kind === "cpu" ? "Replace the CPU with " + s.part.name + " (same socket)" : "Add memory: " + s.part.name;
        d.appendChild(el("h3", null, "Step " + (k + 1) + ": " + what));
        var line = "Cost " + ui.usd(s.cost) + (s.psu ? " (includes a new PSU: " + s.psu.name + ")" : "") + ". Total so far " + ui.usd(s.total) + ".";
        d.appendChild(el("p", null, line));
        d.appendChild(el("p", "muted", s.kind === "ram" ? "More memory helps multitasking and heavy games, it does not raise average FPS in this model." : "Average FPS " + Math.round(s.before) + " to " + Math.round(s.nf) + " at " + RES[res] + "."));
        R.appendChild(d);
      });
      var t = el("p", null, "Whole path: " + ui.usd(spent) + ". Average FPS " + Math.round(start) + " to " + Math.round(cf) + "."); R.appendChild(t);
      R.appendChild(ui.note("Each step picks the part with the biggest FPS gain within your step budget. Prices are new-part prices with no resale credit for the old part. A CPU step stays on your socket. Use the Upgrade tab for platform changes."));
    }
    draw();
  }

  // ---------- drag and drop ----------
  var SLOTS = [["cpu", "CPU", "cpus", "cpuId"], ["gpu", "GPU", "gpus", "gpuId"], ["mobo", "Motherboard", "motherboards", "moboId"], ["ram", "Memory", "memoryKits", "ramId"], ["psu", "Power supply", "psus", "psuId"], ["cooler", "Cooler", "coolers", "coolerId"], ["case_", "Case", "cases", "caseId"], ["storage", "Storage", "storage", "storageId"]];
  function drag(box) {
    var st = ui.get("st.dd", { cat: "gpu", q: "" }), P = ui.panel("Drag and drop", "drag a part onto its slot, or tap a part to place it"); box.appendChild(P);
    var board = el("div", "st-board"), pal = el("div", "st-pal"), msg = el("p", "muted db-line");
    P.appendChild(board); box.appendChild(ui.panel("Parts", "choose a category and search")); var PP = box.lastChild;
    var catRow = el("div", "mk-chips"); SLOTS.forEach(function (sl) { var b = el("button", "mk-chip" + (sl[0] === st.cat ? " on active" : ""), sl[1]); b.type = "button"; b.addEventListener("click", function () { st.cat = sl[0]; ui.set("st.dd", st); drawPal(); markCat(); }); catRow.appendChild(b); });
    function markCat() { [].forEach.call(catRow.children, function (b, i) { b.classList.toggle("active", SLOTS[i][0] === st.cat); b.classList.toggle("on", SLOTS[i][0] === st.cat); }); }
    PP.appendChild(catRow);
    var q = el("input"); q.type = "search"; q.className = "sm-q"; q.placeholder = "Search parts"; q.value = st.q; q.addEventListener("input", function () { st.q = q.value; ui.set("st.dd", st); drawPal(); }); PP.appendChild(q);
    PP.appendChild(pal); P.appendChild(msg);
    function place(slot, id) {
      var patch = {}; patch[slot[3]] = id; BCP.setSelection(patch); drawBoard();
      var s = BCP.getSelection(), bad = BCP.fitChecks ? BCP.fitChecks(s).filter(function (x) { return x[0] === "bad"; }).length : 0;
      msg.textContent = bad ? "Placed. " + bad + " fit problem(s): see the Compat Lab tab." : "Placed. No fit problems found.";
    }
    function drawBoard() {
      board.innerHTML = ""; var s = BCP.getSelection();
      SLOTS.forEach(function (sl) {
        var d = el("div", "st-slot"); d.setAttribute("data-slot", sl[0]); d.appendChild(el("small", "muted", sl[1])); var part = sl[0] === "case_" ? s.case_ : s[sl[0]];
        d.appendChild(el("strong", null, part ? part.name : "Not set"));
        d.addEventListener("dragover", function (e) { e.preventDefault(); d.classList.add("over"); });
        d.addEventListener("dragleave", function () { d.classList.remove("over"); });
        d.addEventListener("drop", function (e) { e.preventDefault(); d.classList.remove("over"); var raw = e.dataTransfer.getData("text/plain").split("|"); if (raw[0] === sl[0]) place(sl, raw[1]); else msg.textContent = "That part does not go in this slot."; });
        board.appendChild(d);
      });
    }
    function drawPal() {
      pal.innerHTML = ""; var sl = SLOTS.filter(function (x) { return x[0] === st.cat; })[0], s = BCP.getSelection(), items = BCP[sl[2]].items.slice();
      if (sl[0] === "mobo" && s.cpu) items = items.filter(function (m) { return m.socket === s.cpu.socket; });
      if (sl[0] === "ram" && s.mobo) items = items.filter(function (k) { return k.type === s.mobo.ramType || s.mobo.ramType === "any"; });
      var qq = (st.q || "").toLowerCase(); if (qq) items = items.filter(function (x) { return x.name.toLowerCase().indexOf(qq) >= 0; });
      var shown = items.slice(0, 40);
      if (!shown.length) pal.appendChild(ui.note("No parts match."));
      shown.forEach(function (it) {
        var c = el("button", "st-part", it.name); c.type = "button"; c.draggable = true;
        c.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", sl[0] + "|" + it.id); e.dataTransfer.effectAllowed = "copy"; });
        c.addEventListener("click", function () { place(sl, it.id); }); pal.appendChild(c);
      });
      if (items.length > shown.length) pal.appendChild(ui.note("Showing 40 of " + items.length + ". Use search to narrow the list."));
    }
    drawBoard(); drawPal();
    box.appendChild(ui.note("Placing a part changes the build in the Calculator tab. A CPU swap also moves the motherboard and memory to ones that fit the new socket."));
  }

  document.addEventListener("DOMContentLoaded", function () {
    BCP.addHub({
      key: "studio", label: "Build Studio", before: "dash", title: "Build Studio.",
      intro: "Presets for gaming, workstation and content creation, describe-your-build, build comparison, an upgrade path planner and drag and drop part selection.",
      subs: [
        { id: "presets", label: "Presets", render: presets },
        { id: "describe", label: "Describe", render: describe },
        { id: "compare", label: "Compare builds", render: compare },
        { id: "path", label: "Upgrade path", render: plan },
        { id: "drag", label: "Drag and drop", render: drag }
      ]
    });
  });
})();
