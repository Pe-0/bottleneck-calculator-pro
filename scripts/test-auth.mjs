// Mocked test for the sign-in error mapping. No network, no production attempts.
import fs from "node:fs";
import vm from "node:vm";

const src = fs.readFileSync(process.env.HOME + "/bcp/js/auth.js", "utf8");
const noop = () => {};
const ctx = {
  window: {}, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ textContent: "", innerHTML: "" }), body: {} },
  location: { search: "", pathname: "/", origin: "https://bcalc.mooo.com", hash: "" },
  navigator: {}, localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  console, setTimeout, clearTimeout, Promise, JSON, Date, String, Number, RegExp, Math
};
ctx.BCP = {};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(src, ctx);

const f = ctx.BCP && ctx.BCP.authErrorText;
if (typeof f !== "function") { console.error("FAIL: authErrorText not exposed"); process.exit(1); }

const RATE = "Too many sign-in attempts from this connection. Wait a few minutes, then try again.";
const cases = [
  ["429 status", f({ status: 429, message: "Request rate limit reached" }, "in"), RATE],
  ["over_request code", f({ code: "over_request_rate_limit" }, "in"), RATE],
  ["email rate limit text", f({ message: "email rate limit exceeded" }, "in"), RATE],
  ["too many words", f({ message: "Too many requests" }, "in"), RATE],
  ["bad password generic", f({ message: "Invalid login credentials" }, "in"), "Could not sign in. Check the details and try again."],
  ["unconfirmed email", f({ message: "Email not confirmed" }, "in"), "Confirm your email first: open the link we sent, then sign in."],
  ["network", f({ message: "Failed to fetch" }, "in"), "Could not reach the sign-in service. Check your connection and try again."],
  ["signup generic", f({ message: "User already registered" }, "up"), "Could not create the account. Try again in a moment."],
  ["reset generic", f({ message: "something odd" }, "reset"), "Could not send the reset link. Try again in a moment."],
  ["reset rate limit", f({ status: 429 }, "reset"), "Too many reset requests. Wait a few minutes, then try again."],
  ["null error", f(null, "in"), "Could not sign in. Check the details and try again."],
  ["undefined error", f(undefined, "in"), "Could not sign in. Check the details and try again."]
];

let bad = 0;
for (const [name, got, want] of cases) {
  const ok = got === want;
  if (!ok) bad++;
  console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : `\n  got:  ${got}\n  want: ${want}`));
}
// The raw provider text must never reach the form.
const leaked = cases.some(([n, got]) => /invalid login credentials|rate limit exceeded|already registered/i.test(String(got)));
console.log(leaked ? "FAIL provider text leaks through" : "PASS provider text never surfaces");
if (leaked) bad++;
console.log(bad === 0 ? "ALL PASS" : bad + " FAILED");
process.exit(bad === 0 ? 0 : 1);
