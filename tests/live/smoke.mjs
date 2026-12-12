// Read-only smoke test of a deployed Morivo site (run by .github/workflows/live-smoke.yml after
// each Vercel deploy). It opens the site on desktop and phone, in Hebrew and English, and checks
// the version, the Firebase connection, every main screen, the participant join screen and the
// legal pages - without creating any trips or uploading anything.
// Usage: node tests/live/smoke.mjs <base-url> <expected-version> [out-dir]
import { chromium } from "playwright";
import fs from "node:fs";

const [base, expectedVersion, out = "live-smoke"] = process.argv.slice(2);
if (!base) { console.error("usage: smoke.mjs <base-url> <expected-version> [out-dir]"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const problems = [];
const fail = (where, what) => { problems.push(`${where}: ${what}`); console.log(`  FAIL ${what}`); };

const browser = await chromium.launch();
for (const [device, viewport, mobile] of [["desktop", { width: 1280, height: 900 }, false], ["phone", { width: 390, height: 844 }, true]]) {
  for (const locale of ["he-IL", "en-US"]) {
    const where = `${device} ${locale}`;
    console.log(`== ${where}`);
    const ctx = await browser.newContext({ viewport, locale, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const appCheckLog = [];
    page.on("response", async r => { if (/exchangeRecaptcha/.test(r.url()) && r.status() >= 400) appCheckLog.push(`exchange HTTP ${r.status()}: ${(await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 400)}`); });
    page.on("console", m => { const t = m.text(); if (/appCheck|AppCheck|recaptcha/i.test(t)) appCheckLog.push(`${m.type()}: ${t.slice(0, 300)}`); });
    page.on("console", m => { if (m.type() === "error" && !/favicon|ERR_BLOCKED_BY_CLIENT|Failed to load resource|Could not reach Cloud Firestore backend|\[Report Only\]/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    // Name the exact address of anything that fails to load (the console message doesn't).
    // The join check below uses a made-up code on purpose: the server's 404 "not found" is the expected answer.
    page.on("response", r => { if (r.status() >= 400 && !/favicon/.test(r.url()) && !(r.status() === 404 && /resolveParticipantIdentity/.test(r.url()))) errors.push(`HTTP ${r.status()} ${r.request().method()} ${r.url().slice(0, 160)}`); });
    const res = await page.goto(base, { waitUntil: "load", timeout: 60000 });
    if (!res || res.status() >= 400) { fail(where, `site answered HTTP ${res?.status()} (deployment protection or outage)`); await ctx.close(); continue; }
    await page.waitForTimeout(2500);
    const title = await page.title();
    console.log(`  page: "${title}" at ${page.url()}`);
    if (/vercel\.com\/login|vercel\.com\/sso/.test(page.url()) || /log in to vercel|vercel authentication/i.test(title + " " + (await page.locator("body").innerText().catch(() => "")).slice(0, 400))) {
      fail(where, "Vercel deployment protection asks for a Vercel login - set the LIVE_URL repository variable to the public production address");
      await ctx.close(); continue;
    }
    // App Check on the website: its reCAPTCHA Enterprise script loads when the site key is set
    // (NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY at build time - APP_CHECK_SETUP.md).
    const recaptcha = await page.evaluate(() => [...document.scripts].some(s => /recaptcha\/enterprise/.test(s.src)));
    const siteKey = await page.evaluate(() => { const f = [...document.querySelectorAll("iframe")].find(f => /recaptcha\/(enterprise|api2)\/anchor/.test(f.src)); return f ? new URL(f.src).searchParams.get("k") : "(no reCAPTCHA frame)"; });
    console.log(`  App Check (reCAPTCHA Enterprise): ${recaptcha ? `on, site key ${String(siteKey).slice(0, 10)}…` : "OFF - the site key isn't in this build"}`);
    if (recaptcha) {
      const st = await page.evaluate(() => window.__morivoAppCheckStatus ? window.__morivoAppCheckStatus() : null).catch(e => ({ error: String(e.message || e).slice(0, 200) }));
      // A headless browser may get a low reCAPTCHA score and be refused - that's App Check working.
      console.log(`  App Check token: ${st ? (st.ok ? "ok" : `refused (${st.error})`) : "no status hook"}`);
      for (const line of [...new Set(appCheckLog)].slice(0, 3)) console.log(`    ${line}`);
    }
    const status = page.locator(".firebaseStatus").first();
    if (!(await status.count())) fail(where, "no Firebase status indicator on the dashboard");
    else {
      if (!(await status.evaluate(el => el.classList.contains("connected")))) fail(where, "Firebase is NOT connected (app runs in demo mode)");
      const v = (await page.locator(".firebaseVersion").first().innerText().catch(() => "")).trim();
      if (expectedVersion && v !== `v${expectedVersion}`) fail(where, `version shows "${v}", expected v${expectedVersion}`);
      else console.log(`  version ${v}`);
    }
    // Signed out, the organizer area is the sign-in screen (components/SignInGate.js): the form
    // must be there and fit the screen. The screens behind it are checked by the full E2E run.
    const gate = page.locator(".signInGate");
    const gated = await gate.count() > 0;
    if (gated) {
      if (!(await gate.locator("input[name=email]").count())) fail(where, "the sign-in screen has no email field");
      if (!(await gate.locator(".accountGoogle").count())) fail(where, "the sign-in screen has no Google button");
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      if (sw > viewport.width + 1) fail(where, `the sign-in screen scrolls sideways (${sw}px wide)`);
      await page.screenshot({ path: `${out}/${device}-${locale}-signin.png`, fullPage: true });
    }
    const nav = mobile ? ".mobileNavIcon" : ".sidebar nav button";
    const tabs = gated ? 0 : await page.locator(nav).count();
    if (!gated && tabs < 5) fail(where, `only ${tabs} navigation buttons`);
    for (let i = 0; i < Math.min(tabs, 5); i++) {
      await page.locator(nav).nth(i).click();
      await page.waitForTimeout(1200);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      if (sw > viewport.width + 1) fail(where, `screen ${i + 1} scrolls sideways (${sw}px wide)`);
      await page.screenshot({ path: `${out}/${device}-${locale}-screen${i + 1}.png`, fullPage: true });
    }
    // Participant join screen with an unknown code: must render a form or a clear message, not crash.
    await page.goto(`${base}/?join=SMOKETEST`, { waitUntil: "load" });
    let joinText = "";
    for (let t = 0; t < 12 && joinText.length < 20; t++) { await page.waitForTimeout(1000); joinText = (await page.locator("body").innerText()).trim(); }
    console.log(`  join screen: "${joinText.replace(/\s+/g, " ").slice(0, 120)}"`);
    if (joinText.length < 20) fail(where, "join link shows an empty page");
    await page.screenshot({ path: `${out}/${device}-${locale}-join.png`, fullPage: true });
    for (const path of ["/privacy", "/terms", "/account-deletion", "/accessibility"]) {
      const r = await page.goto(`${base}${path}?lang=${locale.slice(0, 2)}`, { waitUntil: "load" });
      await page.waitForTimeout(800);
      if (!r || r.status() >= 400) { fail(where, `${path} answered HTTP ${r?.status()}`); continue; }
      const h1 = (await page.locator("h1").first().innerText().catch(() => "")).trim();
      if (!h1) fail(where, `${path} has no title`);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      if (sw > viewport.width + 1) fail(where, `${path} scrolls sideways`);
    }
    // App Check isn't enforced yet; a refused reCAPTCHA exchange means the address is missing from
    // the reCAPTCHA key's domains (a console setting) - report it, but it doesn't break the site.
    const appCheck = errors.filter(e => /firebaseappcheck|requestStorageAccess/i.test(e));
    if (appCheck.length) console.log(`  NOTE App Check refused on this address - add it to the reCAPTCHA key's domains`);
    const real = errors.filter(e => !appCheck.includes(e));
    if (real.length) fail(where, `JavaScript errors: ${[...new Set(real)].slice(0, 5).join(" | ")}`);
    await ctx.close();
  }
}
await browser.close();
console.log(problems.length ? `\n${problems.length} problem(s):\n- ${problems.join("\n- ")}` : "\nLive smoke test passed: desktop + phone, Hebrew + English, all screens, join link and legal pages.");
process.exit(problems.length ? 1 : 0);
