/* ============================================================
 * PRICE HISTORY - weekly retail price movement per part.
 * Layer: prices-live (BCP.pricesLive). Weekly US retail floor prices
 * from the Pricify open dataset (CC BY 4.0), not live quotes. Only
 * parts the feed matched to the catalog appear here; a part with no
 * weekly series still shows its current week and last week's close.
 * ============================================================ */
(function () {
  "use strict";
  var BCP = window.BCP, ui = BCP.ui, el = ui.el, NS = "http://www.w3.org/2000/svg";
  var PL = BCP.pricesLive;

  var CATS = [
    { key: "cpu", label: "CPUs", items: function () { return BCP.cpus.items; } },
    { key: "gpu", label: "GPUs", items: function () { return BCP.gpus.items; } },
    { key: "mobo", label: "Motherboards", items: function () { return BCP.motherboards.items; } },
    { key: "ram", label: "Memory", items: function () { return BCP.memoryKits.items; } },
    { key: "ssd", label: "SSDs", items: function () { return BCP.storage.items; } },
    { key: "psu", label: "Power supplies", items: function () { return BCP.psus.items; } },
    { key: "pcase", label: "Cases", items: function () { return BCP.cases.items; } }
  ];

  function cat(key) { for (var i = 0; i < CATS.length; i++) if (CATS[i].key === key) return CATS[i]; return CATS[0]; }
  function nameOf(c, id) {
    var items = c.items();
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i].name;
    return id;
  }
  function seriesOf(catKey, id) { return (PL.history && PL.history[catKey] && PL.history[catKey][id]) || []; }
  function rowsOf(catKey) {
    var c = cat(catKey), priced = PL[catKey] || {}, out = [];
    Object.keys(priced).forEach(function (id) {
      var p = priced[id], s = seriesOf(catKey, id);
      out.push({
        id: id, name: nameOf(c, id), now: p.week_close, prev: p.prev_week_close,
        wow: p.change_vs_prev_week_pct, low: p.week_low, high: p.week_high,
        launch: p.launch_price, store: p.lowest_store_end, weeks: s.length, series: s
      });
    });
    return out;
  }
  function pct(v) { return v == null ? "-" : (v > 0 ? "+" : "") + Number(v).toFixed(1) + "%"; }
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

  // ---------- line chart ----------
  function chart(box, series, label) {
    var narrow = (window.innerWidth || 1024) < 700;
    var W = narrow ? 360 : 760, H = 220, padL = narrow ? 44 : 54, padR = 16, padT = 16, padB = 28;
    var s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 " + W + " " + H);
    s.setAttribute("class", "ch-svg");
    s.style.minWidth = "0";
    function add(t, a, txt) { var e = document.createElementNS(NS, t); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); if (txt != null) e.textContent = txt; s.appendChild(e); return e; }
    if (!series.length) {
      add("text", { x: W / 2, y: H / 2, "text-anchor": "middle", fill: "#5b5380", "font-size": 13 }, "No weekly series for this part yet");
      box.appendChild(s);
      return;
    }
    var vals = series.map(function (x) { return x[1]; });
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mx === mn) { mx = mn + 1; }
    var span = mx - mn, lo = mn - span * 0.15, hi = mx + span * 0.15;
    function X(i) { return padL + (series.length === 1 ? (W - padL - padR) / 2 : i * (W - padL - padR) / (series.length - 1)); }
    function Y(v) { return padT + (hi - v) * (H - padT - padB) / (hi - lo); }
    for (var g = 0; g < 4; g++) {
      var v = lo + (hi - lo) * g / 3, y = Y(v);
      add("line", { x1: padL, y1: y, x2: W - padR, y2: y, stroke: "rgba(148,163,184,.22)", "stroke-width": 1 });
      add("text", { x: padL - 8, y: y + 4, "text-anchor": "end", fill: "#5b5380", "font-size": 11 }, ui.usd(v));
    }
    var d = series.map(function (p, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p[1]).toFixed(1); }).join(" ");
    add("path", { d: d, fill: "none", stroke: "#a78bfa", "stroke-width": 2.4, "stroke-linejoin": "round" });
    var lastLabelY = -99;
    series.forEach(function (p, i) {
      var c = add("circle", { cx: X(i), cy: Y(p[1]), r: 4, fill: "#a78bfa", stroke: "#fff", "stroke-width": 1.5 });
      var t = document.createElementNS(NS, "title"); t.textContent = p[0] + ": " + ui.usd(p[1]); c.appendChild(t);
      var isKey = i === 0 || i === series.length - 1 || p[1] === mn || p[1] === mx;
      if (isKey && Math.abs(Y(p[1]) - lastLabelY) > 12) {
        var anch = i === 0 ? "start" : i === series.length - 1 ? "end" : "middle";
        add("text", { x: X(i), y: Y(p[1]) - 10, "text-anchor": anch, fill: "#5b5380", "font-size": 11 }, ui.usd(p[1]));
        lastLabelY = Y(p[1]);
      }
      if (!narrow || i % 2 === 0 || i === series.length - 1) {
        add("text", { x: X(i), y: H - 8, "text-anchor": "middle", fill: "#5b5380", "font-size": 11 }, p[0]);
      }
    });
    // Pointer readout: hover or tap a week and the exact price shows under the chart.
    var step = series.length === 1 ? 0 : (W - padL - padR) / (series.length - 1);
    var guide = add("line", { x1: X(0), y1: padT, x2: X(0), y2: H - padB, stroke: "rgba(167,139,250,.65)", "stroke-width": 1, "stroke-dasharray": "3 3", opacity: 0 });
    var readout = el("p", "muted ch-readout ltr", "Hover or tap a week to read its price.");
    function showAt(ev) {
      var r = s.getBoundingClientRect();
      if (!r.width) return;
      var vx = (ev.clientX - r.left) * (W / r.width);
      var i = step ? Math.round((vx - padL) / step) : 0;
      i = Math.max(0, Math.min(series.length - 1, i));
      guide.setAttribute("x1", X(i)); guide.setAttribute("x2", X(i)); guide.setAttribute("opacity", 1);
      var line = series[i][0] + " \u00b7 " + ui.usd(series[i][1]);
      if (i > 0 && series[i - 1][1]) line += " \u00b7 " + pct((series[i][1] - series[i - 1][1]) / series[i - 1][1] * 100);
      readout.textContent = line;
    }
    s.addEventListener("pointermove", showAt);
    s.addEventListener("pointerdown", showAt);
    s.addEventListener("pointerleave", function () { guide.setAttribute("opacity", 0); readout.textContent = "Hover or tap a week to read its price."; });
    var wrap = el("div", "lab-scroll"); wrap.appendChild(s); box.appendChild(wrap);
    box.appendChild(readout);
    var legend = el("p", "muted cmp-note", label);
    box.appendChild(legend);
  }

  // ---------- 1. per-category table ----------
  function historyTab(box) {
    var st = ui.get("ph.cat", { cat: "cpu", sort: "drop", part: "" });
    var P = ui.panel("Price history", "Weekly US retail prices, one point per week");
    box.appendChild(P);

    var host = el("div"); P.appendChild(host);

    function draw() {
      host.innerHTML = "";
      pillRow(host, CATS.map(function (c) { return [c.key, c.label]; }), st.cat, function (v) { st.cat = v; st.part = ""; ui.set("ph.cat", st); draw(); });
      var rows = rowsOf(st.cat);
      var withSeries = rows.filter(function (r) { return r.weeks > 1; }).length;
      var coverageNote = "Weekly coverage: " + withSeries + " of " + rows.length + " parts in this catalog.";
      host.appendChild(ui.note(coverageNote));
      host.appendChild(ui.note("Parts with one week of data show their current week only."));
      var sel = null;
      for (var i = 0; i < rows.length; i++) if (rows[i].id === st.part) sel = rows[i];
      if (!sel) { for (var j = 0; j < rows.length; j++) if (rows[j].weeks > 1) { sel = rows[j]; break; } }
      if (!sel) sel = rows[0];

      var CH = ui.panel(nameOf(cat(st.cat), sel.id) + " price", sel.weeks > 1 ? "Weeks tracked: " + sel.weeks : "current week only");
      host.appendChild(CH);
      stats(CH, [
        ["This week", ui.usd(sel.now)],
        ["Last week", ui.usd(sel.prev)],
        ["Week change", pct(sel.wow)],
        [(PL.meta.weeksInHistory.length) + "-week low", ui.usd(sel.low)],
        ["Lowest store", sel.store || "-"]
      ]);
      chart(CH, sel.series, "Weekly floor price, US stores. Hover a point for its week.");
      if (sel.weeks <= 1) CH.appendChild(ui.note("The feed holds one week for this part, so the panel shows this week, last week's close and the week low and high. There is no line to draw until a second week lands."));
      var srec = (PL[st.cat] || {})[sel.id] || {};
      if (srec.products_tracked > 1) CH.appendChild(ui.note("The feed grouped " + srec.products_tracked + " retail products under this entry, so the line is the floor across that group rather than the price of one exact model."));

      var row2 = el("div", "cmp-controls"); host.appendChild(row2);
      row2.appendChild(ui.field("Part", ui.select(rows.map(function (r) { return [r.id, r.name]; }), sel.id, function (v) { st.part = v; ui.set("ph.cat", st); draw(); })));
      row2.appendChild(ui.field("Sort", ui.select([["drop", "Biggest drop"], ["rise", "Biggest rise"], ["low", "Price: low to high"], ["high", "Price: high to low"]], st.sort, function (v) { st.sort = v; ui.set("ph.cat", st); draw(); })));

      var list = rows.slice().sort(function (a, b) {
        if (st.sort === "drop") return (a.wow == null ? 99 : a.wow) - (b.wow == null ? 99 : b.wow);
        if (st.sort === "rise") return (b.wow == null ? -99 : b.wow) - (a.wow == null ? -99 : a.wow);
        if (st.sort === "high") return b.now - a.now;
        return a.now - b.now;
      });
      host.appendChild(ui.note(list.length + " parts priced in this category, " + withSeries + " with a multi-week series."));
      table(host, ["Part", "Now", "Last week", "Week change", PL.meta.weeksInHistory.length + "-week low", PL.meta.weeksInHistory.length + "-week high", "Weeks", "Lowest store"],
        list.map(function (r) {
          return [r.name, ui.usd(r.now), ui.usd(r.prev), pct(r.wow), ui.usd(r.low), ui.usd(r.high), r.weeks, r.store || "-"];
        }));
      host.appendChild(ui.note("Prices are weekly US retail floor prices (Pricify open dataset, CC BY 4.0), weeks " + (PL.meta.weeksInHistory[0] || "") + " to " + (PL.meta.weeksInHistory[PL.meta.weeksInHistory.length - 1] || "") + " " + PL.meta.from.slice(0, 4) + ". Not live quotes, and only parts the feed matched to the catalog are listed."));
    }
    draw();
  }

  // ---------- 2. movers ----------
  function moversTab(box) {
    var P = ui.panel("This week's movers", "Biggest week-over-week price changes across the catalog");
    box.appendChild(P);

    var all = [];
    CATS.forEach(function (c) {
      rowsOf(c.key).forEach(function (r) { r.cat = c.label; r.catKey = c.key; all.push(r); });
    });
    var tracked = all.filter(function (r) { return r.wow != null; });
    var drops = tracked.slice().sort(function (a, b) { return a.wow - b.wow; }).filter(function (r) { return r.wow < 0; }).slice(0, 10);
    var rises = tracked.slice().sort(function (a, b) { return b.wow - a.wow; }).filter(function (r) { return r.wow > 0; }).slice(0, 10);

    stats(P, [
      ["Parts tracked", tracked.length],
      ["Weeks in the feed", PL.meta.weeksInHistory.length],
      ["Fell this week", tracked.filter(function (r) { return r.wow < 0; }).length],
      ["Rose this week", tracked.filter(function (r) { return r.wow > 0; }).length]
    ]);

    P.appendChild(el("h3", null, "Fell the most"));
    if (!drops.length) P.appendChild(ui.note("Nothing in the catalog fell this week."));
    else table(P, ["Part", "Category", "Now", "Last week", "Week change"],
      drops.map(function (r) { return [r.name, r.cat, ui.usd(r.now), ui.usd(r.prev), pct(r.wow)]; }));

    P.appendChild(el("h3", null, "Rose the most"));
    if (!rises.length) P.appendChild(ui.note("Nothing in the catalog rose this week."));
    else table(P, ["Part", "Category", "Now", "Last week", "Week change"],
      rises.map(function (r) { return [r.name, r.cat, ui.usd(r.now), ui.usd(r.prev), pct(r.wow)]; }));

    P.appendChild(ui.note("A week change compares this week's floor price with last week's close. One week is noise on a single model, so treat a single move as a signal to look, not a reason to buy."));
    P.appendChild(ui.note("Data: " + PL.meta.source + ". Attribution: " + PL.meta.attribution + " (" + PL.meta.license + ")."));
  }


  // ---------- 3. build total ----------
  // Adds up what the current build costs in each price layer and shows the
  // catalog-wide spread per category. A total that mixes the weekly feed with
  // curated estimates is labelled mixed rather than presented as one price.
  function buildTab(box) {
    var sel = BCP.getSelection();
    var PARTS = [
      ["cpu", "CPU", BCP.cpus.items, sel.cpu],
      ["gpu", "GPU", BCP.gpus.items, sel.gpu],
      ["mobo", "Motherboard", BCP.motherboards.items, sel.mobo],
      ["ram", "Memory", BCP.memoryKits.items, sel.ram],
      ["ssd", "Storage", BCP.storage.items, sel.storage],
      ["psu", "Power supply", BCP.psus.items, sel.psu],
      ["pcase", "Case", BCP.cases.items, sel.case_]
    ];
    function curated(key, it) {
      if (key === "cpu" || key === "gpu") return (BCP.prices[key] && BCP.prices[key][it.id]) || null;
      return it.priceUSD != null ? it.priceUSD : null;
    }
    var rows = [], feedSum = 0, curSum = 0, feedN = 0, curN = 0;
    PARTS.forEach(function (p) {
      var it = p[3]; if (!it) return;
      // The feed's case rows collapse to the same cheapest models across classes,
      // so a per-class case price would put a real number on the wrong case.
      var f = (p[0] === "pcase" ? null : ((PL[p[0]] || {})[it.id] || null)), c = curated(p[0], it);
      if (f) { feedSum += f.week_close; feedN++; }
      if (c != null) { curSum += c; curN++; }
      rows.push([p[1], it.name, f ? ui.usd(f.week_close) : "-", c != null ? ui.usd(c) : "-", f ? pct(f.change_vs_prev_week_pct) : "-", f && f.lowest_store_end ? f.lowest_store_end : "-"]);
    });
    var P = ui.panel("Build total", "what the current build costs in each price layer");
    box.appendChild(P);
    if (!rows.length) {
      ui.empty(P, "Pick parts in the calculator first.", "The build total adds up the parts you selected.", "Open the calculator", function () {
        document.querySelector('.tab-btn[data-view="calc"]').click();
      });
    } else {
      stats(P, [
        ["Weekly feed total", feedN ? ui.usd(Math.round(feedSum)) : "-"],
        ["Curated total", curN ? ui.usd(Math.round(curSum)) : "-"],
        ["Parts in the feed", feedN + " of " + rows.length],
        ["Parts with a curated price", curN + " of " + rows.length]
      ]);
      table(P, ["Part", "This build", "Weekly feed", "Curated estimate", "Week change", "Cheapest at"], rows);
      P.appendChild(ui.note(feedN === rows.length
        ? "Every part in this build has a weekly feed price, so the feed total is the whole build."
        : "The feed total covers only the parts the feed matched, so it is not the whole build. The curated total covers the parts that carry a curated price. Do not read one as the other."));
      P.appendChild(ui.note("Weekly feed prices are the floor price in US stores for the week in the header, not live quotes. Curated prices are the 2025-Q3 snapshot the catalog ships with. The case is shown at its curated price only: the feed's case rows are not per class."));
    }

    var A = ui.panel("Catalog price spread", "cheapest, middle and dearest priced part in each category this week");
    box.appendChild(A);
    function median(list) {
      var a = list.slice().sort(function (x, y) { return x - y; }), n = a.length;
      if (!n) return null;
      return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
    }
    var agg = [];
    CATS.forEach(function (c) {
      var priced = rowsOf(c.key).map(function (r) { return r.now; }).filter(function (v) { return v != null; });
      if (!priced.length) { agg.push([c.label, 0, "-", "-", "-"]); return; }
      agg.push([c.label, priced.length, ui.usd(Math.min.apply(null, priced)), ui.usd(Math.round(median(priced))), ui.usd(Math.max.apply(null, priced))]);
    });
    table(A, ["Category", "Priced parts", "Cheapest", "Middle", "Dearest"], agg);
    A.appendChild(ui.note("Every figure here comes from the weekly feed for the week in the header. A category with no priced parts means the feed matched nothing in it, not that the category is empty."));
  }


  // ---------- 4. coverage ----------
  // Motherboard, SSD and PSU price history are only as good as the weeks the
  // feed holds, so this tab states the coverage per category instead of
  // implying a full series everywhere.
  function coverageTab(box) {
    var P = ui.panel("What the price history can show", "how many weeks the feed holds for each category");
    box.appendChild(P);
    var rows = CATS.map(function (c) {
      var rs = rowsOf(c.key);
      var multi = rs.filter(function (r) { return r.weeks > 1; }).length;
      var weeks = rs.reduce(function (m, r) { return Math.max(m, r.weeks); }, 0);
      return [c.label, rs.length, multi, weeks + " of " + PL.meta.weeksInHistory.length,
        multi ? (multi === rs.length ? "Line for every part" : "Line where a series exists") : "This week and last week only"];
    });
    table(P, ["Category", "Priced parts", "With a multi-week series", "Weeks at most", "What the sheet shows"], rows);
    P.appendChild(ui.note("A priced part is one the feed matched to the catalog. A part with a single week still shows this week's floor price, last week's close, the week change and the week low and high, so the numbers are there even where a line cannot be drawn yet."));
    P.appendChild(ui.note("Coverage grows on its own as the weekly feed adds weeks. Nothing here is filled in or interpolated to make a chart look complete."));
    var W = ui.panel("Weeks in the feed", "the run this sheet covers");
    box.appendChild(W);
    stats(W, [
      ["Weeks", PL.meta.weeksInHistory.length],
      ["First week", PL.meta.weeksInHistory[0] || "-"],
      ["Last week", PL.meta.weeksInHistory[PL.meta.weeksInHistory.length - 1] || "-"],
      ["Week of", PL.meta.week]
    ]);
    W.appendChild(ui.note("Source: " + PL.meta.source + ". Attribution: " + PL.meta.attribution + " (" + PL.meta.license + ")."));
  }

  // ---------- 5. discounts and deals ----------
  // A discount has to compare like with like. This sheet measures the current
  // floor price against the part's own peak close in the tracked weeks, and
  // against the launch price where the feed carries one. It deliberately does
  // not compare the floor price with the feed's typical price: a floor is
  // always below a typical, so that comparison would make every part look
  // discounted when nothing had changed.
  function dealsTab(box) {
    var peak = [], launch = [];
    CATS.forEach(function (c) {
      rowsOf(c.key).forEach(function (r) {
        var row = (PL[c.key] || {})[r.id] || {};
        r.cat = c.label;
        var closes = (r.series || []).map(function (x) { return x[1]; }).filter(function (v) { return v != null; });
        if (closes.length > 1 && r.now) {
          var hi = Math.max.apply(null, closes);
          if (hi > 0) { r.hi = hi; r.off = (hi - r.now) / hi * 100; peak.push(r); }
        }
        if (row.launch_price != null && r.now) {
          r.launch = row.launch_price;
          r.vsLaunch = (row.launch_price - r.now) / row.launch_price * 100;
          launch.push(r);
        }
      });
    });
    var down = peak.filter(function (r) { return r.off >= 1; }).sort(function (a, b) { return b.off - a.off; });
    var under = launch.filter(function (r) { return r.vsLaunch >= 1; }).sort(function (a, b) { return b.vsLaunch - a.vsLaunch; });
    var over = launch.filter(function (r) { return r.vsLaunch <= -1; }).sort(function (a, b) { return a.vsLaunch - b.vsLaunch; });

    var P = ui.panel("Discounts this week", "the current floor price against the part's own peak in the tracked weeks");
    box.appendChild(P);
    stats(P, [
      ["Parts with a price series", peak.length],
      ["Off their peak", down.length],
      ["Deepest fall", down.length ? pct(down[0].off) : "-"],
      ["At their peak", peak.filter(function (r) { return r.off < 1; }).length]
    ]);
    P.appendChild(ui.note("A part is off its peak when this week's floor price is below the highest weekly close it has had in the weeks the feed covers. Same series on both sides, so the comparison is like for like. It is not a sale price or a promotion: the feed publishes neither, so check the store before buying."));

    var D = ui.panel("Furthest below their peak", "the ten biggest falls from a part's own high");
    box.appendChild(D);
    if (!down.length) D.appendChild(ui.note("Nothing in the catalog is below its own peak this week."));
    else table(D, ["Part", "Category", "Now", "Peak", "Below peak", "Cheapest at"],
      down.slice(0, 10).map(function (r) { return [r.name, r.cat, ui.usd(r.now), ui.usd(r.hi), pct(r.off), r.store || "-"]; }));

    var L = ui.panel("Against the launch price", "parts the feed carries a launch price for");
    box.appendChild(L);
    if (!launch.length) L.appendChild(ui.note("The feed carries no launch price for the parts in the catalog."));
    else {
      var combined = under.slice();
      over.forEach(function (r) { if (combined.indexOf(r) < 0) combined.push(r); });
      table(L, ["Part", "Category", "Now", "Launch price", "Change"], combined.slice(0, 12).map(function (r) {
        return [r.name, r.cat, ui.usd(r.now), ui.usd(r.launch), pct(r.vsLaunch)];
      }));
      L.appendChild(ui.note("Below the launch price means cheaper now than the price the feed records at launch; above it means dearer. Memory and storage have no launch price in the feed, so they are not listed here."));
    }

    var A = ui.panel("What this sheet does not call a discount", "why the floor price is not compared with a typical price");
    box.appendChild(A);
    A.appendChild(ui.note("The feed also carries a typical price for each part. It is not used here as a discount baseline, because the weekly figure is a floor price from the cheapest store and a floor sits below a typical almost every week, which would make the whole catalog look discounted while nothing had moved."));
  }


  // ---------- 6. lowest price finder ----------
  // The feed publishes one floor price per part and the store where it was
  // found, not a price per store, so this sheet ranks parts by price and names
  // the cheapest store. It never claims a full per-store comparison.
  function lowestTab(box) {
    var st = ui.get("ph.low", { cat: "gpu", q: "" });
    var P = ui.panel("Lowest price finder", "the cheapest parts the weekly feed prices, and where each was cheapest");
    box.appendChild(P);
    var host = el("div"); P.appendChild(host);
    var mkt = PL.market || {};
    function linkFor(catKey, rec) {
      var rows = mkt[catKey] || [], want = String((rec && rec.pricifyName) || "").toLowerCase();
      if (!want) return "";
      for (var i = 0; i < rows.length; i++) if (String(rows[i][0]).toLowerCase() === want) return rows[i][8] || "";
      return "";
    }
    function draw() {
      host.innerHTML = "";
      pillRow(host, CATS.map(function (c) { return [c.key, c.label]; }), st.cat, function (v) { st.cat = v; ui.set("ph.low", st); draw(); });
      var q = el("input"); q.type = "search"; q.className = "sm-q"; q.placeholder = "Filter by name"; q.value = st.q;
      q.addEventListener("input", function () { st.q = q.value; ui.set("ph.low", st); draw(); });
      host.appendChild(q);
      var priced = (PL[st.cat] || {});
      var rows = rowsOf(st.cat).filter(function (r) { return !st.q || r.name.toLowerCase().indexOf(st.q.toLowerCase()) >= 0; })
        .sort(function (a, b) { return a.now - b.now; });
      if (!rows.length) { host.appendChild(ui.note("No priced part matches that filter in this category.")); return; }
      var t = el("table", "cmp-table lab-table"), h = el("tr");
      ["Part", "Now", "Week low", "Lowest of the run", "Cheapest at", "Products behind it", ""].forEach(function (x) { h.appendChild(el("th", null, x)); });
      t.appendChild(h);
      rows.forEach(function (r) {
        var rec = priced[r.id] || {};
        var runLow = (r.series || []).length > 1 ? Math.min.apply(null, r.series.map(function (x) { return x[1]; })) : null;
        var tr = el("tr");
        tr.appendChild(el("th", null, r.name));
        var c1 = el("td"); c1.appendChild(el("span", "ltr", ui.usd(r.now))); tr.appendChild(c1);
        var c2 = el("td"); c2.appendChild(el("span", "ltr", ui.usd(r.low))); tr.appendChild(c2);
        var c3 = el("td"); c3.appendChild(el("span", "ltr", runLow == null ? "-" : ui.usd(runLow))); tr.appendChild(c3);
        tr.appendChild(el("td", null, r.store || "-"));
        var c5 = el("td"); c5.appendChild(el("span", "ltr", String(rec.products_tracked == null ? "-" : rec.products_tracked))); tr.appendChild(c5);
        var c6 = el("td", "mk-link"), u = linkFor(st.cat, rec);
        if (u) { var a = el("a", null, "All store prices"); a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; c6.appendChild(a); }
        tr.appendChild(c6);
        t.appendChild(tr);
      });
      var w = el("div", "lab-scroll"); w.appendChild(t); host.appendChild(w);
      stats(host, [
        ["Parts listed", rows.length],
        ["Cheapest", ui.usd(rows[0].now)],
        ["Dearest", ui.usd(rows[rows.length - 1].now)],
        ["Week", PL.meta.week]
      ]);
      host.appendChild(ui.note("Prices are the weekly floor for the week in the header, not live quotes. Cheapest at is the store where the feed found the lowest in-stock price. The feed publishes one floor price per entry rather than a price for every store, so a full per-store comparison cannot be built from it; the link opens the feed's own product page where it has one."));
      host.appendChild(ui.note("Products behind it is how many retail products the feed grouped under that entry. Where the number is above one, the price is the floor across that group, not the price of one exact model. Graphics cards carry a median of about thirty products per entry, so read their prices as a class floor."));
    }
    draw();
  }


  // ---------- 7. market trends ----------
  // Medians of the weekly floor prices per category. The set of parts the feed
  // prices can change week to week, so this is a market-level view rather than
  // a fixed basket, and the sheet says so.
  function medianOf(list) {
    var a = list.slice().sort(function (x, y) { return x - y; }), n = a.length;
    if (!n) return null;
    return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
  }
  function trendsTab(box) {
    var P = ui.panel("Market trend analysis", "the median weekly floor price of each category, week by week");
    box.appendChild(P);
    var weeks = PL.meta.weeksInHistory || [], hist = PL.history || {};
    function weekVals(catKey, w) {
      var h = hist[catKey] || {}, out = [];
      Object.keys(h).forEach(function (id) { (h[id] || []).forEach(function (pt) { if (pt[0] === w && pt[1] != null) out.push(pt[1]); }); });
      return out;
    }
    var rows = [], perCat = {};
    CATS.forEach(function (c) {
      var per = weeks.map(function (w) { var v = weekVals(c.key, w); return { w: w, n: v.length, m: v.length ? medianOf(v) : null }; });
      perCat[c.key] = per;
      var first = per.filter(function (x) { return x.m != null; })[0], last = per.slice().reverse().filter(function (x) { return x.m != null; })[0];
      if (!first || !last) { rows.push([c.label, "-", "-", "-", "no priced week"]); return; }
      var chg = (last.m - first.m) / first.m * 100;
      var counts = per.map(function (x) { return x.n; });
      rows.push([c.label, ui.usd(Math.round(first.m)) + " (" + first.w + ")", ui.usd(Math.round(last.m)) + " (" + last.w + ")", pct(chg), Math.min.apply(null, counts) + " - " + Math.max.apply(null, counts)]);
    });
    table(P, ["Category", "First week median", "Last week median", "Change", "Parts priced per week"], rows);
    P.appendChild(ui.note("Each figure is the median of the weekly floor prices the feed published that week for that category. The set of parts the feed prices changes from week to week, so this is a market-level view, not a fixed basket followed like for like, and a category whose mix shifts can move without any single part changing."));

    var D = ui.panel("Week by week", "the median for the category you pick");
    box.appendChild(D);
    var st = ui.get("ph.trend", { cat: "gpu" });
    var host = el("div"); D.appendChild(host);
    pillRow(D, CATS.map(function (c) { return [c.key, c.label]; }), st.cat, function (v) { st.cat = v; ui.set("ph.trend", st); draw(); });
    function draw() {
      host.innerHTML = "";
      var per = perCat[st.cat] || [], have = per.filter(function (x) { return x.m != null; });
      if (!have.length) { host.appendChild(ui.note("The feed has no priced week for this category.")); return; }
      var series = have.map(function (x) { return [x.w, Math.round(x.m)]; });
      chart(host, series, "Median weekly floor price across the parts the feed priced that week.");
      table(host, ["Week", "Median", "Parts priced"], per.map(function (x) { return [x.w, x.m == null ? "-" : ui.usd(Math.round(x.m)), x.n]; }));
      host.appendChild(ui.note("A week with no median means the feed published nothing for that category in that week."));
    }
    draw();
  }

  // ---------- 8. availability tracker ----------
  // The feed reports how many days an entry was in stock, how many retailers
  // and shops carried it, and how many retail products sit behind the entry.
  // It is a weekly snapshot, not live stock, and the counts belong to the
  // whole group rather than one exact model.
  function availTab(box) {
    var st = ui.get("ph.av", { cat: "gpu" });
    var P = ui.panel("Availability tracker", "what the weekly feed saw in stock, category by category");
    box.appendChild(P);
    var host = el("div"); P.appendChild(host);
    function draw() {
      host.innerHTML = "";
      pillRow(host, CATS.map(function (c) { return [c.key, c.label]; }), st.cat, function (v) { st.cat = v; ui.set("ph.av", st); draw(); });
      var recs = PL[st.cat] || {}, ids = Object.keys(recs);
      if (!ids.length) { host.appendChild(ui.note("The feed priced nothing in this category.")); return; }
      var days = ids.map(function (i) { return recs[i].days_in_stock; }).filter(function (v) { return v != null; });
      var shops = ids.map(function (i) { return recs[i].shops_in_stock_end; }).filter(function (v) { return v != null; });
      stats(host, [
        ["Entries priced", ids.length],
        ["In stock all week", days.filter(function (v) { return v === 7; }).length],
        ["Median days in stock", days.length ? medianOf(days) : "-"],
        ["Shops in stock, summed across entries", shops.length ? Math.round(shops.reduce(function (a, b) { return a + b; }, 0)) : "-"]
      ]);
      var rows = ids.map(function (i) {
        var r = recs[i];
        return [nameOf(cat(st.cat), i), r.days_in_stock == null ? "-" : r.days_in_stock + " / 7",
          r.retailers_in_stock_end == null ? "-" : r.retailers_in_stock_end,
          r.shops_in_stock_end == null ? "-" : r.shops_in_stock_end,
          r.products_in_stock_end == null ? "-" : r.products_in_stock_end,
          r.products_tracked == null ? "-" : r.products_tracked];
      }).sort(function (a, b) { return String(a[0]) < String(b[0]) ? -1 : 1; });
      table(host, ["Part", "Days in stock", "Retailers", "Shops", "Products in stock", "Products behind it"], rows);
      host.appendChild(ui.note("The shops figure is a sum over entries, so the same shop can be counted once per entry; it is not a count of distinct shops."
        + " Days in stock is how many days of the week the feed saw the entry available. Retailers, shops and products are counts at the end of the week, for the whole entry: where Products behind it is above one, the counts cover that group rather than one exact model. This is a weekly snapshot, not live stock, and it cannot tell you whether a specific card is on a shelf right now."));
      host.appendChild(ui.note("Week: " + PL.meta.week + ". Data: " + PL.meta.attribution + " (" + PL.meta.license + ")."));
    }
    draw();
  }

  // ---------- hardware price database ----------
  // One row per part in a catalog with the price the app actually uses and
  // the layer that price came from. A part with no price in either layer is
  // shown as not priced instead of being given an estimate.
  function dbTab(box) {
    var st = ui.get("phist.db", { cat: "cpu", q: "", sort: "desc" });
    var P = ui.panel("Hardware price database", "every part in the catalog, the price the app uses and the layer it came from");
    box.appendChild(P);
    var list = el("div"); P.appendChild(list);

    function rowsFor(c) {
      var feed = PL[c.key] || {}, cur = (BCP.prices && BCP.prices[c.key]) || {};
      return c.items().map(function (x) {
        var f = feed[x.id], cp = x.priceUSD != null ? x.priceUSD : (cur[x.id] != null ? cur[x.id] : null);
        return {
          name: x.name,
          price: f ? f.week_close : cp,
          src: f ? "Weekly feed" : (cp != null ? "Curated snapshot" : "Not priced"),
          wow: f ? f.change_vs_prev_week_pct : null,
          weeks: seriesOf(c.key, x.id).length
        };
      });
    }

    function results(h) {
      h.innerHTML = "";
      var c = cat(st.cat), all = rowsFor(c);
      var priced = all.filter(function (r) { return r.price != null; });
      var feed = all.filter(function (r) { return r.src === "Weekly feed"; });
      var q = (st.q || "").toLowerCase();
      var rows = (q ? priced.filter(function (r) { return r.name.toLowerCase().indexOf(q) >= 0; }) : priced.slice());
      rows.sort(st.sort === "asc" ? function (a, b) { return a.price - b.price || a.name.localeCompare(b.name); }
        : st.sort === "name" ? function (a, b) { return a.name.localeCompare(b.name); }
        : function (a, b) { return b.price - a.price || a.name.localeCompare(b.name); });
      var lo = priced.reduce(function (m, r) { return Math.min(m, r.price); }, Infinity);
      var hi = priced.reduce(function (m, r) { return Math.max(m, r.price); }, -Infinity);
      stats(h, [
        ["Parts priced", priced.length + " of " + all.length, "the rest have no price in either layer"],
        ["From the weekly feed", String(feed.length), "the rest come from the curated layer"],
        ["Cheapest", priced.length ? ui.usd(lo) : "-", "lowest price in this catalog"],
        ["Dearest", priced.length ? ui.usd(hi) : "-", "highest price in this catalog"]
      ]);
      if (!rows.length) { h.appendChild(ui.note(q ? "No part matches that name." : "This catalog has no priced parts.")); return; }
      table(h, ["Part", "Price (USD)", "Source", "Change vs last week", "Weeks of history"],
        rows.map(function (r) { return [r.name, ui.usd(r.price), r.src, r.wow == null ? "-" : "\u200E" + pct(r.wow), r.weeks || "-"]; }));
      h.appendChild(ui.note("Two price layers feed this table. The weekly feed is a US retail snapshot for one week, new in-stock products only, so it is a weekly floor price and not a live quote. Everything else comes from the curated layer. The dates and confidence for both layers are on the Data health page."));
      h.appendChild(ui.note("A part the weekly feed did not match keeps its curated price, and a part with no price in either layer is left out of the count rather than estimated."));
    }

    function draw() {
      list.innerHTML = "";
      pillRow(list, CATS.map(function (c) { return [c.key, c.label]; }), st.cat, function (v) { st.cat = v; ui.set("phist.db", st); draw(); });
      var row = el("div", "cmp-controls");
      var q = el("input"); q.type = "search"; q.className = "sm-q"; q.placeholder = "Filter by name"; q.value = st.q;
      q.addEventListener("input", function () { st.q = q.value; ui.set("phist.db", st); results(host); });
      row.appendChild(ui.field("Name", q));
      var sf = ui.field("Sort", ui.select([["desc", "Price: high to low"], ["asc", "Price: low to high"], ["name", "Name"]], st.sort, function (v) { st.sort = v; ui.set("phist.db", st); draw(); }));
      sf.style.maxWidth = "260px";
      row.appendChild(sf);
      list.appendChild(row);
      var host = el("div"); list.appendChild(host);
      results(host);
    }
    draw();
  }

  BCP.addHub({
    key: "phist", label: "Price history", before: "dash",
    title: "Price history.",
    intro: "How each part's weekly US retail price moved: this week, the weeks before it, the low and high of the run, and which store is cheapest right now.",
    subs: [
      { id: "part", label: "By part", render: historyTab },
      { id: "movers", label: "Movers", render: moversTab },
      { id: "build", label: "Build total", render: buildTab },
      { id: "coverage", label: "Coverage", render: coverageTab },
      { id: "deals", label: "Discounts", render: dealsTab },
      { id: "lowest", label: "Lowest price", render: lowestTab },
      { id: "trends", label: "Market trends", render: trendsTab },
      { id: "avail", label: "Availability", render: availTab },
      { id: "database", label: "Price database", render: dbTab }
    ]
  });
})();
