// Mocked test for the Turnstile wiring. No network, no sign-in attempt.
import fs from "node:fs";
import vm from "node:vm";

const src = fs.readFileSync(process.env.HOME + "/bcp/js/auth.js", "utf8");
const noop = () => {};
function makeCtx(sitekey) {
  const ctx = {
    window: {}, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ textContent: "", innerHTML: "", addEventListener: noop, appendChild: noop }), head: { appendChild: noop }, body: {} },
    location: { search: "", pathname: "/", origin: "https://bcalc.mooo.com", hash: "" },
    navigator: {}, localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    console, setTimeout, clearTimeout, Promise, JSON, Date, String, Number, RegExp, Math
  };
  ctx.BCP = {};
  if (sitekey) ctx.BCP.turnstileSitekey = sitekey;
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx;
}

let bad = 0;
function check(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) bad++;
  console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : `\n  got:  ${JSON.stringify(got)}\n  want: ${JSON.stringify(want)}`));
}

// 1. No sitekey configured: the feature is inert, nothing is attached to auth calls.
const off = makeCtx("");
check("off: sitekey empty", off.BCP.authCaptcha.sitekey(), "");
check("off: no options attached", off.BCP.authCaptcha.options(), null);
check("off: never blocks", off.BCP.authCaptcha.needed(), false);

// 2. Sitekey configured: blocks until the check completes, then attaches the token.
const on = makeCtx("1x00000000000000000000AA");
check("on: sitekey read from config", on.BCP.authCaptcha.sitekey(), "1x00000000000000000000AA");
check("on: blocks before the check", on.BCP.authCaptcha.needed(), true);
check("on: empty token until solved", on.BCP.authCaptcha.options(), { captchaToken: "" });
on.BCP.authCaptcha.token("test-token-123");
check("on: token stored", on.BCP.authCaptcha.token(), "test-token-123");
check("on: options carry the token", on.BCP.authCaptcha.options(), { captchaToken: "test-token-123" });
check("on: no longer blocks", on.BCP.authCaptcha.needed(), false);
on.BCP.authCaptcha.reset();
check("on: reset clears the token", on.BCP.authCaptcha.token(), "");
check("on: reset re-arms the guard", on.BCP.authCaptcha.needed(), true);

// 3. The token must reach all three provider calls, and only when configured.
const s = fs.readFileSync(process.env.HOME + "/bcp/js/auth.js", "utf8");
check("signUp passes options", /sb\.auth\.signUp\(\{ email: email, password: pass, options: cap \|\| undefined \}\)/.test(s), true);
check("signIn passes options", /sb\.auth\.signInWithPassword\(\{ email: email, password: pass, options: cap \|\| undefined \}\)/.test(s), true);
check("reset passes captchaToken", /resetPasswordForEmail\(email, \{ redirectTo: location\.origin \+ location\.pathname, captchaToken:/.test(s), true);
check("no secret key value in the client", /(?:secret|private)[A-Za-z_]*\s*[:=]\s*["']([A-Za-z0-9_-]{16,})["']/i.test(s), false);
check("no long 0x key pattern", /0x[A-Za-z0-9]{20,}/.test(s), false);

console.log(bad === 0 ? "ALL PASS" : bad + " FAILED");
process.exit(bad === 0 ? 0 : 1);
