// Full end-to-end run against a deployed Morivo site (run by .github/workflows/live-e2e.yml, by
// hand only). It writes real data, then deletes it:
//   organizer (desktop, Hebrew): create an experience with the AI, publish it
//   participant (phone, English): open the join link, join, complete missions with photos/words
//   organizer: see the participant live, open the memory book (desktop + phone), change the
//   design, export the print layout
//   cleanup: delete the test experience from the dashboard (always attempted)
// Usage: node tests/live/e2e.mjs <base-url> [out-dir]
import { chromium } from "playwright";
import fs from "node:fs";

const [base, out = "live-e2e"] = process.argv.slice(2);
// Demo mode (.github/workflows/store-demo-account.yml): the account App Review and Google Play
// sign in with. Same run, but with that fixed account (signed in, or signed up the first time),
// in English, and nothing is deleted at the end - the reviewers find a real experience with a
// participant, photos and a memory book. An account that already has an experience is left as is.
const DEMO = process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD ? { email: process.env.DEMO_EMAIL, password: process.env.DEMO_PASSWORD } : null;
if (!base) { console.error("usage: e2e.mjs <base-url> [out-dir]"); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const results = [];
const step = async (name, fn) => {
  const t = Date.now();
  try { const note = await fn(); results.push(`PASS ${name}${note ? ` - ${note}` : ""}`); console.log(`PASS ${name}${note ? ` - ${note}` : ""} (${Math.round((Date.now() - t) / 1000)}s)`); return true; }
  catch (e) { results.push(`FAIL ${name} - ${String(e.message || e).split("\n")[0].slice(0, 300)}`); console.log(`FAIL ${name}: ${e.stack || e}`); return false; }
};
const errorsOf = page => {
  const list = [];
  page.on("pageerror", e => list.push(`pageerror: ${e.message.slice(0, 200)}`));
  page.on("console", m => { if (m.type() === "error" && !/favicon|Failed to load resource|Could not reach Cloud Firestore backend|ERR_BLOCKED_BY_CLIENT|\[Report Only\]/.test(m.text())) list.push(`console: ${m.text().slice(0, 200)}`); });
  page.on("response", r => { if (r.status() >= 500) list.push(`HTTP ${r.status()} ${r.url().slice(0, 140)}`); });
  return list;
};
// The side menu by screen name (data-view), not position: inside an experience it changes.
const VIEWS = ["dashboard", "ai", "studio", "runtime", "memory"];
const nav = (page, i) => page.locator(`.sidebar nav button[data-view="${VIEWS[i]}"]`).first().click();
// Both documents must be opened, read to the end and confirmed before the checkbox unlocks.
const readTermsDocs = async (page, scope) => {
  for (const kind of ["terms", "privacy"]) {
    const btn = scope.locator(`.termsDocBtn[data-doc="${kind}"]:not(.read)`);
    if (!(await btn.count())) continue;
    await btn.click();
    await page.locator(".legalReaderConfirm button").click();
    await page.locator(".legalReaderOverlay").waitFor({ state: "detached", timeout: 5000 });
  }
};
// The terms and privacy checkbox (components/TermsDialog.js): tick it and confirm when asked.
const acceptTerms = async (page, timeout = 8000) => {
  const dialog = page.locator(".termsDialog");
  if (!(await dialog.waitFor({ state: "visible", timeout }).then(() => true).catch(() => false))) return false;
  await readTermsDocs(page, dialog);
  await dialog.locator("input[type=checkbox]").check();
  await dialog.locator("button.primary").click();
  await dialog.waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  return true;
};
// Pre-trip coordination (hotel/place polls) can open on its own over the map: vote and close it.
const dismissPolls = async page => {
  for (let i = 0; i < 4; i++) {
    const overlay = page.locator(".missionPopupOverlay");
    if (!(await overlay.count()) || await page.locator(".missionPopupCard .missionType").count()) return;
    const opt = overlay.locator(".locationPollOption, .itineraryOptionRow input, button[aria-pressed]").first();
    if (await opt.count()) { await opt.click().catch(() => {}); await page.waitForTimeout(1200); }
    const close = overlay.locator(".missionPopupClose").first();
    if (await close.count()) await close.click().catch(() => {}); else await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
  }
};

const browser = await chromium.launch();
const orgCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: DEMO ? "en-US" : "he-IL" });
const org = await orgCtx.newPage();
const orgErrors = errorsOf(org);
org.on("dialog", d => d.accept());
let joinUrl = "", created = false, demoHasExperience = false;

try {
  await step("organizer opens the site and signs up", async () => {
    await org.goto(base, { waitUntil: "load", timeout: 60000 });
    // Organizing needs an account (components/SignInGate.js): sign up a fresh test account with
    // email and password. It is deleted again at the end (cleanup).
    const gate = org.locator(".signInGate");
    await gate.waitFor({ timeout: 30000 });
    const version = (await org.locator(".firebaseVersion").first().innerText().catch(() => "")).trim();
    if (DEMO) {
      // Sign in; the first time there is no account yet, so sign up instead.
      await gate.locator(".accountSwitch").click();
      await gate.locator("input[name=email]").fill(DEMO.email);
      await gate.locator("input[name=password]").fill(DEMO.password);
      await gate.locator(".accountForm button[type=submit]").click();
      const signedIn = await org.waitForSelector(".sidebar nav button", { timeout: 15000 }).then(() => true).catch(() => false);
      if (signedIn) {
        await acceptTerms(org, 4000);
        await org.waitForTimeout(4000);
        demoHasExperience = (await org.locator(".experienceInfo h3").count()) > 0;
        return `${version} · demo account signed in${demoHasExperience ? " (already has an experience - left as is)" : ""}`;
      }
      await gate.locator(".accountSwitch").click();
    }
    await readTermsDocs(org, gate);
    await org.locator("#account-terms").check();
    await gate.locator("input[name=email]").fill(DEMO ? DEMO.email : `e2e-${Date.now()}@example.com`);
    await gate.locator("input[name=password]").fill(DEMO ? DEMO.password : `E2e-${Math.random().toString(36).slice(2)}-Pw1`);
    await gate.locator(".accountForm button[type=submit]").click();
    await org.waitForSelector(".sidebar nav button", { timeout: 30000 });
    await acceptTerms(org, 4000);
    return DEMO ? `${version} · demo account created` : version;
  });

  const planned = !demoHasExperience && await step("organizer creates an experience with the AI", async () => {
    await nav(org, 1);
    await org.waitForSelector("textarea.aiPrompt", { timeout: 20000 });
    await org.fill("textarea.aiPrompt", DEMO
      ? "A relaxed team afternoon for 5 people in Central Park, New York. Just 4 missions: a group photo at Bethesda Fountain, an easy riddle, an open question about the funniest moment of the year, and a short story to write together."
      : "ערב גיבוש קצר לצוות של 5 אנשים בפארק הירקון בתל אביב. רק 3 משימות: צילום קבוצתי, שאלה פתוחה על הרגע הכי מצחיק, וחידה קלה.");
    const s1 = org.locator('.aiFormStep[data-step="1"]');
    await s1.locator("select").first().selectOption({ index: 4 }); // "Team Building" - a one-day group experience, no family set-up
    const loc = s1.locator("input:not([type=file])").first();
    if (await loc.count()) await loc.fill(DEMO ? "Central Park, New York" : "פארק הירקון, תל אביב");
    await org.locator(".stepNavBtns .primary").click();
    // The first step forward asks to accept the terms (once per account).
    if (await acceptTerms(org)) console.log("  terms accepted (required checkbox)");
    const s2 = org.locator('.aiFormStep[data-step="2"]');
    await s2.waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
    const dur = s2.locator("select").first();
    if (await dur.count()) await dur.selectOption({ index: 1 });
    const ppl = s2.locator('input[type="number"]').first();
    if (await ppl.count()) await ppl.fill("5");
    await org.locator(".stepNavBtns .primary").click();
    await org.waitForSelector(".aiBuildButton", { timeout: 10000 });
    await org.screenshot({ path: `${out}/01-creator-step3.png`, fullPage: true });
    await org.click(".aiBuildButton");
    // Planning, then the itinerary review ("approve and build"), then Studio.
    const deadline = Date.now() + 8 * 60000;
    let approved = false;
    while (Date.now() < deadline) {
      if (await org.locator(".studioWorkspace").count()) break;
      const err = org.locator(".planError");
      if (await err.count() && await err.first().isVisible()) throw new Error(`plan error: ${await err.first().innerText()}`);
      if (!approved) {
        const approve = org.locator("button.primary:not(.aiBuildButton)").filter({ hasText: "✦" });
        if (await approve.count() && await approve.first().isVisible()) { await org.screenshot({ path: `${out}/02-itinerary.png`, fullPage: true }); await approve.first().click(); approved = true; }
      }
      await org.waitForTimeout(3000);
    }
    await org.waitForSelector(".studioWorkspace", { timeout: 5000 });
    created = true;
    const missions = await org.locator(".flowNode").count();
    await org.screenshot({ path: `${out}/03-studio.png`, fullPage: true });
    if (missions < 2) throw new Error(`only ${missions} missions in Studio`);
    return `${missions} missions, title "${(await org.locator(".studioHeader h2").first().innerText()).trim()}"`;
  });

  const published = planned && await step("organizer publishes and gets a join link", async () => {
    await org.click("#publish-experience");
    const input = org.locator("#experience-share input[readonly]").first();
    await input.waitFor({ timeout: 90000 });
    for (let i = 0; i < 30 && !/join=/.test(joinUrl); i++) { joinUrl = await input.inputValue(); await org.waitForTimeout(1000); }
    if (!/join=/.test(joinUrl)) throw new Error(`no join link (got "${joinUrl}")`);
    await org.screenshot({ path: `${out}/04-published.png`, fullPage: true });
    // The demo experience lives on and the log is public: don't print its join code.
    return DEMO ? "join link created (the code is shown in the app)" : joinUrl;
  });

  if (published) {
    const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US", isMobile: true, hasTouch: true });
    const phone = await phoneCtx.newPage();
    const phoneErrors = errorsOf(phone);
    const joined = await step("participant joins from a phone", async () => {
      await phone.goto(joinUrl, { waitUntil: "load", timeout: 60000 });
      // A join link asks to accept the terms before anything else.
      if (await acceptTerms(phone, 20000)) console.log("  participant accepted the terms (required checkbox)");
      const name = phone.locator(".participantJoin input").first();
      await name.waitFor({ timeout: 30000 });
      await phone.screenshot({ path: `${out}/05-join.png` });
      await name.fill("Noa");
      const joinTerms = phone.locator("#join-terms");
      if (await joinTerms.count()) { await readTermsDocs(phone, phone.locator(".participantJoin")); await joinTerms.check(); }
      await phone.locator(".participantJoin button.primary").click();
      await phone.waitForSelector(".destinationDay", { timeout: 40000 });
      await phone.waitForTimeout(2500);
      const poll = await phone.locator(".missionPopupOverlay").count();
      if (poll) await phone.screenshot({ path: `${out}/06a-coordination.png` });
      await dismissPolls(phone);
      await phone.screenshot({ path: `${out}/06-journey.png` });
      return `${await phone.locator(".destinationDay").count()} stops on the map${poll ? ", a pre-trip poll opened and was answered" : ""}`;
    });

    if (joined) await step("participant completes missions (photos, words, answers)", async () => {
      const done = [];
      let uploadConsentSeen = false;
      const photos = ["marketing/src/harness/p1.jpg", "marketing/src/harness/p2.jpg"].filter(f => fs.existsSync(f));
      for (let round = 0; round < 6; round++) {
        await dismissPolls(phone);
        const stop = phone.locator("button.destinationDay.today").first();
        if (!(await stop.count())) break;
        const title = await stop.getAttribute("aria-label");
        await stop.click();
        const card = phone.locator(".missionPopupCard").first();
        await card.waitFor({ timeout: 10000 });
        const kind = (await card.locator(".missionType").first().innerText().catch(() => "")).trim();
        const files = card.locator('input[type="file"][multiple]');
        if (await files.count()) await files.first().setInputFiles(photos);
        if (await card.locator("textarea.noteInput").count()) await card.locator("textarea.noteInput").fill("The moment everyone laughed at the same time.");
        const puzzle = card.locator(`input[placeholder]`).first();
        if (!(await files.count()) && await puzzle.count() && !(await card.locator("textarea.noteInput").count())) await puzzle.fill("Yarkon");
        const quiz = card.locator("button[aria-pressed]").first();
        if (await quiz.count()) await quiz.click();
        const branch = card.locator(".branchChoiceBtn").first();
        if (await branch.count()) await branch.click();
        await phone.screenshot({ path: `${out}/07-mission-${round + 1}.png` });
        const go = card.locator("button.primary");
        if (await go.count() && await go.first().isEnabled()) await go.first().click();
        // The first upload/answer on a device asks for consent (components/ConsentDialog.js).
        const consent = phone.locator(".consentCard button.primary");
        if (await consent.first().waitFor({ timeout: 2500 }).then(() => true).catch(() => false)) {
          if (!uploadConsentSeen) uploadConsentSeen = true;
          await consent.first().click();
        }
        // Wait for the upload/save to finish and the card to close or the map to move on.
        for (let i = 0; i < 40; i++) { await phone.waitForTimeout(1000); if (!(await phone.locator(".missionPopupCard").count())) break; }
        if (await phone.locator(".missionPopupCard").count()) { await phone.keyboard.press("Escape"); await phone.locator(".missionPopupClose").first().click().catch(() => {}); }
        const nowTitle = await phone.locator("button.destinationDay.today").first().getAttribute("aria-label").catch(() => null);
        if (nowTitle === title) { done.push(`${kind || "?"}: could not complete "${title}"`); break; }
        done.push(`${kind || "?"}${await files.count() ? ` (+${photos.length} photos)` : ""}`);
      }
      await phone.screenshot({ path: `${out}/08-journey-after.png` });
      if (!done.some(d => !/could not complete/.test(d))) throw new Error(`no mission completed: ${done.join("; ")}`);
      return done.join("; ") + (uploadConsentSeen ? " · upload consent shown and accepted" : "");
    });
    if (phoneErrors.length) results.push(`NOTE participant page errors: ${[...new Set(phoneErrors)].slice(0, 5).join(" | ")}`);
    await phoneCtx.close();

    await step("organizer sees the participant in Runtime", async () => {
      await nav(org, 3);
      await org.waitForTimeout(4000);
      await org.screenshot({ path: `${out}/09-runtime.png`, fullPage: true });
      const text = await org.locator("main").innerText();
      if (!/Noa/.test(text)) throw new Error("participant Noa not shown in Runtime");
      // The trip illustration is drawn in the background when the route is first opened.
      let art = null;
      for (let i = 0; i < 40 && !art; i++) { art = await org.locator(".routeArt").first().evaluate(el => ({ url: getComputedStyle(el).backgroundImage.slice(5, 120), size: getComputedStyle(el).backgroundSize, w: el.clientWidth, h: el.clientHeight })).catch(() => null); if (!art) await org.waitForTimeout(3000); }
      if (art) { await org.locator(".routeJourneyMap").first().screenshot({ path: `${out}/09b-route-art.png` }); console.log(`  route illustration: ${JSON.stringify(art)}`); }
      return `Noa listed; trip illustration ${art ? `shown ${art.w}x${art.h}, ${art.size}` : "NOT shown within 2 minutes"}`;
    });

    await step("memory book shows the uploaded photos (desktop)", async () => {
      await nav(org, 4);
      const stage = org.locator("[aria-roledescription]").first();
      await stage.waitFor({ timeout: 30000 });
      await org.waitForTimeout(3000);
      const range = org.locator('input[type="range"]').first();
      const max = Number(await range.getAttribute("max"));
      let uploaded = 0;
      for (let v = 0; v <= max; v++) {
        await range.evaluate((el, v) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, String(v)); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, v);
        await org.waitForTimeout(700);
        uploaded += await stage.locator('img[src*="firebasestorage"],img[src*="storage.googleapis"]').count();
        if (v < 8) await stage.screenshot({ path: `${out}/10-book-desk-${String(v).padStart(2, "0")}.png` });
      }
      const sideways = await org.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      if (sideways) throw new Error("book page scrolls sideways");
      if (!uploaded) throw new Error(`book has ${max + 1} views but none shows an uploaded photo`);
      return `${max + 1} spreads, uploaded photos appear ${uploaded} times`;
    });

    await step("'Change design' changes the book", async () => {
      const stage = org.locator("[aria-roledescription]").first();
      const range = org.locator('input[type="range"]').first();
      await range.evaluate(el => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, "0"); el.dispatchEvent(new Event("input", { bubbles: true })); });
      await org.waitForTimeout(700);
      const before = await stage.screenshot();
      await org.locator("button").filter({ hasText: "✦" }).first().click();
      await org.waitForTimeout(1500);
      const after = await stage.screenshot({ path: `${out}/11-book-new-design.png` });
      if (Buffer.compare(before, after) === 0) throw new Error("the cover looks identical after changing the design");
      return "cover changed";
    });

    await step("memory book on a phone-size screen", async () => {
      await org.setViewportSize({ width: 390, height: 844 });
      await org.waitForTimeout(1500);
      await org.locator("[aria-roledescription]").first().screenshot({ path: `${out}/12-book-phone.png` });
      const sideways = await org.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      await org.setViewportSize({ width: 1280, height: 900 });
      if (sideways) throw new Error("scrolls sideways at phone width");
      return "single pages, no sideways scroll";
    });

    await step("print / PDF layout", async () => {
      await org.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
      await org.waitForTimeout(4000);
      const pdf = await org.pdf({ path: `${out}/13-book.pdf`, preferCSSPageSize: true, printBackground: true });
      await org.evaluate(() => window.dispatchEvent(new Event("afterprint")));
      const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
      if (pages < 4) throw new Error(`PDF has only ${pages} pages`);
      return `${pages} pages`;
    });
  }
} finally {
  await step("cleanup: delete the test experience", async () => {
    if (DEMO) return "demo account - kept for the store reviewers";
    if (!created) return "nothing was created";
    await org.setViewportSize({ width: 1280, height: 900 });
    await nav(org, 0);
    // This organizer is a fresh test account, so the test experience is its only card.
    const del = org.locator("main button.danger").first();
    await del.waitFor({ timeout: 20000 });
    const before = await org.locator("main button.danger").count();
    const calls = [];
    org.on("response", r => { if (/cloudfunctions|firestore\.googleapis/.test(r.url()) && r.request().method() === "POST") calls.push(`${r.status()} ${r.url().split("/").pop().split("?")[0].slice(0, 40)}`); });
    console.log(`  dashboard: ${before} delete button(s); clicking "${(await del.innerText()).trim()}" (enabled: ${await del.isEnabled()})`);
    console.log(`  cards: ${(await org.locator(".experienceInfo h3").allInnerTexts()).join(" / ")}`);
    await del.click();
    for (let i = 0; i < 30; i++) { await org.waitForTimeout(1000); if ((await org.locator("main button.danger").count()) < before) return "deleted"; }
    await org.screenshot({ path: `${out}/99-delete-failed.png`, fullPage: true });
    console.log(`  requests after the click: ${calls.slice(0, 12).join(", ") || "none"}`);
    console.log(`  cards now: ${(await org.locator(".experienceInfo h3").allInnerTexts()).join(" / ")}`);
    const toast = (await org.locator("[class*=toast], [role=status], [role=alert]").allInnerTexts().catch(() => [])).join(" | ").slice(0, 300);
    throw new Error(`the experience is still listed after delete${toast ? ` (message: ${toast})` : ""} - remove it by hand from the dashboard`);
  });
  await step("cleanup: delete the test account", async () => {
    if (DEMO) return "demo account - kept for the store reviewers";
    const link = org.locator(".accountDeleteLink");
    if (!(await link.count())) return "no account to delete";
    await link.click();
    await org.locator(".accountDeleteConfirm").click();
    await org.locator(".signInGate").waitFor({ timeout: 60000 });
    return "deleted";
  });
  if (orgErrors.length) results.push(`NOTE organizer page errors: ${[...new Set(orgErrors)].slice(0, 5).join(" | ")}`);
  await browser.close();
}
console.log("\n=== Summary ===\n" + results.join("\n"));
process.exit(results.some(r => r.startsWith("FAIL")) ? 1 : 0);
