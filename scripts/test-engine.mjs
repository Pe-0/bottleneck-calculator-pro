// Invariants for the bottleneck engine. No network, no browser.
import fs from "node:fs";
import vm from "node:vm";

const src = fs.readFileSync(process.env.HOME + "/bcp/js/engine.js", "utf8");
const compat = fs.readFileSync(process.env.HOME + "/bcp/js/data/compat.js", "utf8");
const ctx = { window: {}, console, Math, JSON, String, Number, Date, Object, Array };
ctx.BCP = {};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(compat, ctx);
vm.runInContext(src, ctx);

const E = ctx.BCP && ctx.BCP.engine;
if (!E) { console.error("FAIL: engine not exposed"); process.exit(1); }

let bad = 0;
function check(name, ok, detail) {
  if (!ok) bad++;
  console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "  " + (detail || "")));
}

const RES = ["p1080", "p1440", "p2160"];
const WL = Object.keys(E.WORKLOADS);
const cpu = { cores: 8, threads: 16, tdpW: 120 };
const cpuBench = { gaming: 100, productivity: 100 };

// 1. Every combination returns a bounded percentage and a known limiter.
let outOfRange = 0, badLimiter = 0, worst = null;
[40, 69, 100, 140, 190].forEach((g) => {
  RES.forEach((r) => {
    WL.forEach((w) => {
      const b = E.bottleneck(cpuBench, g, r, w, cpu);
      if (!(b.pct >= 0 && b.pct <= 100)) { outOfRange++; worst = { g, r, w, pct: b.pct }; }
      if (["cpu", "gpu", "balanced"].indexOf(b.limiter) < 0) badLimiter++;
    });
  });
});
check("bottleneck percent stays within 0-100", outOfRange === 0, JSON.stringify(worst));
check("limiter is always cpu, gpu or balanced", badLimiter === 0, badLimiter + " bad");

// 2. A stronger card never needs less CPU than a weaker one.
let nonMonotonic = 0;
RES.forEach((r) => {
  WL.forEach((w) => {
    let prev = -1;
    [40, 60, 80, 100, 140].forEach((g) => {
      const need = E.bottleneck(cpuBench, g, r, w, cpu).requiredCpuScore;
      if (need < prev) nonMonotonic++;
      prev = need;
    });
  });
});
check("required CPU score grows with the card", nonMonotonic === 0, nonMonotonic + " drops");

// 3. Higher resolution asks LESS of the CPU, not more: frames come slower at
// 4K, so the card becomes the limit. This is the engine's stated model, and
// it is easy to break by editing the feed table.
let resRises = 0;
["gaming", "streaming"].forEach((w) => {
  let prev = Infinity;
  RES.forEach((r) => {
    const need = E.bottleneck(cpuBench, 100, r, w, cpu).requiredCpuScore;
    if (need > prev) resRises++;
    prev = need;
  });
});
check("required CPU score falls as resolution rises", resRises === 0, resRises + " rises");

// 4. PSU sizing grows with card power and never shrinks with CPU power.
check("recommended PSU grows with GPU power", E.recommendedPsuW(120, 450) > E.recommendedPsuW(120, 150), "");
check("recommended PSU grows with CPU power", E.recommendedPsuW(250, 300) > E.recommendedPsuW(65, 300), "");

// 5. Streaming asks more of the CPU than gaming at the same card, for a 16-thread chip.
const g1 = E.bottleneck(cpuBench, 100, "p1440", "gaming", cpu).requiredCpuScore;
const s1 = E.bottleneck(cpuBench, 100, "p1440", "streaming", cpu).requiredCpuScore;
check("streaming asks more CPU than gaming", s1 >= g1, g1 + " vs " + s1);

console.log(bad === 0 ? "ALL PASS" : bad + " FAILED");
process.exit(bad === 0 ? 0 : 1);
