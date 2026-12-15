// Runs every scripts/test-*.mjs and reports one line per file.
// Usage: node scripts/run-tests.mjs
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const dir = path.join(process.env.HOME, "bcp", "scripts");
const files = fs.readdirSync(dir).filter((f) => /^test-.*\.mjs$/.test(f)).sort();
if (!files.length) { console.error("No test files found in scripts/"); process.exit(1); }

let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(dir, f)], { encoding: "utf8" });
  const ok = r.status === 0;
  if (!ok) failed++;
  const tail = (r.stdout || "").trim().split("\n").pop() || (r.stderr || "").trim().split("\n").pop() || "";
  console.log((ok ? "PASS " : "FAIL ") + f + (tail ? "  (" + tail + ")" : ""));
  if (!ok) {
    console.log((r.stdout || "") + (r.stderr || ""));
  }
}
console.log(failed === 0 ? files.length + " test files passed" : failed + " of " + files.length + " test files failed");
process.exit(failed === 0 ? 0 : 1);
