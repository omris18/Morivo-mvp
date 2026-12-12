// Records the raw material for a demo video on a deployed Morivo site (run by
// .github/workflows/demo-video.yml, by hand only). Like tests/live/e2e.mjs it writes real data and
// then deletes it, but it moves at a pace a viewer can follow, all in Hebrew, and keeps:
//   organizer.webm    desktop recording: describe a family day trip, the AI plans it, Studio,
//                     publish, later the live view and the memory book
//   participant.webm  phone recording: join by link, the map, missions with photos and words
//   marks.json        when each moment happens in each recording (seconds), for editing
//   stills/           sharp phone and desktop screenshots of the same moments
// Usage: node tests/live/demo-video.mjs <base-url> [out-dir] [he|en]
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const [base, out = "demo-video", langArg = "he"] = process.argv.slice(2);
const EN = langArg === "en";
// The app picks its language from the browser language and time zone.
const LOCALE = EN ? { locale: "en-US", timezoneId: "America/New_York" } : { locale: "he-IL" };
if (!base) { console.error("usage: demo-video.mjs <base-url> [out-dir]"); process.exit(2); }
fs.mkdirSync(`${out}/stills`, { recursive: true });
const log = [];
const say = s => { log.push(s); console.log(s); };
const marks = { organizer: [], participant: [] };
const t0 = {};
const mark = (who, name) => { const t = +((Date.now() - t0[who]) / 1000).toFixed(2); marks[who].push({ t, name }); say(`  [${who} ${t}s] ${name}`); };
const still = (page, name) => page.screenshot({ path: `${out}/stills/${name}.png` }).catch(e => say(`  still ${name} failed: ${e.message.split("\n")[0]}`));
const step = async (name, fn) => {
  try { const note = await fn(); say(`PASS ${name}${note ? ` - ${note}` : ""}`); return true; }
  catch (e) { say(`FAIL ${name} - ${String(e.message || e).split("\n")[0].slice(0, 300)}`); return false; }
};
const nav = (page, i) => page.locator(".sidebar nav button").nth(i).click();
// The side menu has two shapes: the general one, and - inside an experience - the experience's own
// (overview, edit, live, map, people, memory book, all experiences). Go to a view in whichever is shown.
const GENERAL = { dashboard: 0, ai: 1, studio: 2, runtime: 3, memory: 4 }, INSIDE = { hub: 0, studio: 1, runtime: 2, map: 3, people: 4, memory: 5, dashboard: 6 };
const go = async (page, view) => { const inside = await page.locator(".sidebar nav.sideXNav").count(); await nav(page, (inside ? INSIDE : GENERAL)[view]); };
const pause = (page, ms) => page.waitForTimeout(ms);
// A slow, even scroll a viewer can follow.
const glide = async (page, total, ms = 2500) => { const n = Math.max(1, Math.round(ms / 40)); for (let i = 0; i < n; i++) { await page.mouse.wheel(0, total / n); await page.waitForTimeout(40); } };
const readTermsDocs = async (page, scope) => {
  for (const kind of ["terms", "privacy"]) {
    const btn = scope.locator(`.termsDocBtn[data-doc="${kind}"]:not(.read)`);
    if (!(await btn.count())) continue;
    await btn.click();
    await page.locator(".legalReaderConfirm button").click();
    await page.locator(".legalReaderOverlay").waitFor({ state: "detached", timeout: 5000 });
  }
};
const acceptTerms = async (page, timeout = 8000) => {
  const dialog = page.locator(".termsDialog");
  if (!(await dialog.waitFor({ state: "visible", timeout }).then(() => true).catch(() => false))) return false;
  await readTermsDocs(page, dialog);
  await dialog.locator("input[type=checkbox]").check();
  await dialog.locator("button.primary").click();
  await dialog.waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  return true;
};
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
const setRange = (range, v) => range.evaluate((el, v) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(el, String(v)); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, v);

const PROMPT = EN ? "A family day on the island of Naxos in Greece: parents, two children aged 7 and 10, and grandparents. 5 short missions through the day: a family photo facing the sea, an open question about the tastiest food, a photo in the alleys of the old village, a photo by the waterfall, and a question about the most beautiful moment of the day. No riddles and no trivia questions." : "יום משפחתי באי נקסוס ביוון: הורים, שני ילדים בני 7 ו-10, וסבא וסבתא. 5 משימות קצרות לאורך היום: צילום משפחתי מול הים, שאלה פתוחה על המאכל הכי טעים, צילום בסמטאות הכפר הישן, צילום ליד המפל, ושאלה על הרגע הכי יפה ביום. בלי חידות ובלי שאלות ידע.";
const PHOTO_SETS = [["p1", "p2"], ["p6", "p7"], ["p9", "p10"], ["p4", "p5"]].map(set => set.map(p => `marketing/src/harness/${p}.jpg`).filter(f => fs.existsSync(f)));
const NAME = EN ? "Noa" : "נועה", PLACE = EN ? "Naxos, Greece" : "נקסוס, יוון";
const ANSWERS = EN ? ["Grilled octopus, straight off the boat. I would order it again tomorrow.", "The evening when nobody looked at a phone for two whole hours."] : ["תמנון על האש, ישר מהסירה. הייתי מזמינה אותו שוב מחר.", "הערב שבו אף אחד לא הסתכל בטלפון שעתיים שלמות."];

const browser = await chromium.launch();
const orgCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...LOCALE, recordVideo: { dir: `${out}/raw-organizer`, size: { width: 1280, height: 800 } } });
const org = await orgCtx.newPage();
t0.organizer = Date.now();
org.on("dialog", d => d.accept());
let joinUrl = "", created = false, phoneCtx = null;

try {
  await step("organizer opens the site", async () => {
    await org.goto(base, { waitUntil: "load", timeout: 60000 });
    // Organizing needs an account (components/SignInGate.js): sign up a throwaway one, as
    // tests/live/e2e.mjs does. It is deleted again at the end.
    const gate = org.locator(".signInGate");
    await gate.waitFor({ timeout: 30000 });
    await readTermsDocs(org, gate);
    await org.locator("#account-terms").check();
    await gate.locator("input[name=email]").fill(`demo-${Date.now()}@example.com`);
    await gate.locator("input[name=password]").fill(`Demo-${Math.random().toString(36).slice(2)}-Pw1`);
    await gate.locator(".accountForm button[type=submit]").click();
    await org.waitForSelector(".sidebar nav button", { timeout: 30000 });
    await acceptTerms(org, 4000);
    await pause(org, 2500);
    mark("organizer", "dashboard");
    await still(org, "org-01-dashboard");
    return (await org.locator(".firebaseVersion").first().innerText().catch(() => "")).trim();
  });

  const planned = await step("organizer describes a family day trip and the AI plans it", async () => {
    await nav(org, 1);
    await org.waitForSelector("textarea.aiPrompt", { timeout: 20000 });
    await pause(org, 1200);
    mark("organizer", "creator-open");
    await org.locator("textarea.aiPrompt").click();
    await org.locator("textarea.aiPrompt").pressSequentially(PROMPT, { delay: 14 });
    mark("organizer", "prompt-typed");
    const s1 = org.locator('.aiFormStep[data-step="1"]');
    await s1.locator("select").first().selectOption({ index: 2 }); // one-day family trip
    await pause(org, 500);
    const loc = s1.locator(".fieldRow input:not([type=file])").first();
    if (await loc.count()) await loc.pressSequentially(PLACE, { delay: 40 });
    await pause(org, 1200);
    await still(org, "org-02-describe");
    mark("organizer", "step1-done");
    await org.locator(".stepNavBtns .primary").click();
    if (await acceptTerms(org)) say("  terms accepted");
    const s2 = org.locator('.aiFormStep[data-step="2"]');
    await s2.waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
    mark("organizer", "step2-open");
    const dur = s2.locator("select").first();
    if (await dur.count()) await dur.selectOption({ index: 1 });
    // Who's coming: 4 adults (parents and grandparents), 2 children aged 7 and 10.
    const fam = org.locator(".familyEditor");
    if (await fam.count()) {
      const nums = fam.locator('.familyCounts input[type="number"]');
      await nums.nth(0).fill("4");
      await nums.nth(1).fill("2");
      await pause(org, 400);
      const ages = fam.locator('input[type="number"][max="17"]');
      const ageCount = await ages.count();
      for (let i = 0; i < ageCount; i++) await ages.nth(i).fill(["7", "10"][i] || "9");
      say(`  family editor: ${await nums.count()} count fields, ${ageCount} age fields`);
    } else {
      const ppl = s2.locator('input[type="number"]').first();
      if (await ppl.count()) await ppl.fill("6");
      say("  no family editor on step 2 (people count filled instead)");
    }
    await pause(org, 1500);
    await still(org, "org-03-who");
    await org.locator(".stepNavBtns .primary").click();
    const err = org.locator(".guidanceError");
    if (await err.count() && await err.first().isVisible().catch(() => false)) throw new Error(`step 2 rejected: ${await err.first().innerText()}`);
    await org.waitForSelector(".aiBuildButton", { timeout: 10000 });
    await pause(org, 1500);
    mark("organizer", "review-before-build");
    await still(org, "org-04-before-build");
    await org.click(".aiBuildButton");
    mark("organizer", "build-clicked");
    const deadline = Date.now() + 8 * 60000;
    let approved = false;
    while (Date.now() < deadline) {
      if (await org.locator(".studioWorkspace").count()) break;
      const perr = org.locator(".planError");
      if (await perr.count() && await perr.first().isVisible()) throw new Error(`plan error: ${await perr.first().innerText()}`);
      if (!approved) {
        const approve = org.locator("button.primary:not(.aiBuildButton)").filter({ hasText: "✦" });
        if (await approve.count() && await approve.first().isVisible()) {
          mark("organizer", "itinerary-shown");
          await pause(org, 1500);
          await still(org, "org-05-itinerary");
          await glide(org, 700, 3000);
          await pause(org, 800);
          await approve.first().scrollIntoViewIfNeeded();
          await pause(org, 700);
          mark("organizer", "itinerary-approve");
          await approve.first().click();
          approved = true;
        }
      }
      await org.waitForTimeout(2000);
    }
    await org.waitForSelector(".studioWorkspace", { timeout: 5000 });
    created = true;
    await pause(org, 2500);
    mark("organizer", "studio-shown");
    await still(org, "org-06-studio");
    await glide(org, 900, 4000);
    await pause(org, 1000);
    await glide(org, -900, 1500);
    mark("organizer", "studio-scrolled");
    const missions = await org.locator(".flowNode").count();
    if (missions < 2) throw new Error(`only ${missions} missions in Studio`);
    return `${missions} missions, title "${(await org.locator(".studioHeader h2").first().innerText()).trim()}"`;
  });

  const published = planned && await step("organizer publishes and gets a join link", async () => {
    await org.locator("#publish-experience").scrollIntoViewIfNeeded();
    await pause(org, 800);
    mark("organizer", "publish-click");
    await org.click("#publish-experience");
    const share = org.locator("#experience-share");
    await share.locator("input[readonly]").first().waitFor({ timeout: 90000 });
    for (let i = 0; i < 30 && !/(join|pcode)=/.test(joinUrl); i++) {
      for (const v of await org.locator("input[readonly]").evaluateAll(els => els.map(e => e.value))) if (/(join|pcode)=/.test(v)) { joinUrl = v; break; }
      await org.waitForTimeout(1000);
    }
    say(`  read-only fields after publish: ${JSON.stringify(await org.locator("input[readonly]").evaluateAll(els => els.map(e => e.value.slice(0, 120))))}`);
    if (!/(join|pcode)=/.test(joinUrl)) throw new Error(`no join link (got "${joinUrl}")`);
    await share.scrollIntoViewIfNeeded();
    await pause(org, 2500);
    mark("organizer", "published-share");
    await still(org, "org-07-published");
    await org.screenshot({ path: `${out}/stills/org-07-published-full.png`, fullPage: true });
    return joinUrl;
  });

  if (published) {
    phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ...LOCALE, isMobile: true, hasTouch: true, recordVideo: { dir: `${out}/raw-participant`, size: { width: 390, height: 844 } } });
    const phone = await phoneCtx.newPage();
    t0.participant = Date.now();
    const joined = await step("participant joins from a phone", async () => {
      await phone.goto(joinUrl, { waitUntil: "load", timeout: 60000 });
      if (await acceptTerms(phone, 20000)) say("  participant accepted the terms");
      const name = phone.locator(".participantJoin input").first();
      await name.waitFor({ timeout: 30000 });
      await pause(phone, 1500);
      mark("participant", "join-screen");
      await still(phone, "phone-01-join");
      await name.click();
      await name.pressSequentially(NAME, { delay: 140 });
      const joinTerms = phone.locator("#join-terms");
      if (await joinTerms.count()) { await readTermsDocs(phone, phone.locator(".participantJoin")); await joinTerms.check(); }
      await pause(phone, 900);
      mark("participant", "join-click");
      await phone.locator(".participantJoin button.primary").click();
      await phone.waitForSelector(".destinationDay", { timeout: 40000 });
      await pause(phone, 2500);
      await dismissPolls(phone);
      mark("participant", "map-shown");
      await pause(phone, 2000);
      await still(phone, "phone-02-map");
      await glide(phone, 500, 2500);
      await pause(phone, 800);
      await glide(phone, -500, 1200);
      mark("participant", "map-scrolled");
      return `${await phone.locator(".destinationDay").count()} stops on the map`;
    });

    if (joined) await step("participant completes missions (photos and words)", async () => {
      const done = [];
      let photoRound = 0, noteRound = 0;
      for (let round = 0; round < 7; round++) {
        await dismissPolls(phone);
        const stop = phone.locator("button.destinationDay.today").first();
        if (!(await stop.count())) break;
        const title = await stop.getAttribute("aria-label");
        await stop.scrollIntoViewIfNeeded().catch(() => {});
        await pause(phone, 900);
        mark("participant", `mission-${round + 1}-open`);
        await stop.click();
        const card = phone.locator(".missionPopupCard").first();
        await card.waitFor({ timeout: 10000 });
        await pause(phone, 2200);
        const kind = (await card.locator(".missionType").first().innerText().catch(() => "")).trim();
        await still(phone, `phone-1${round}-mission-${round + 1}-open`);
        const files = card.locator('input[type="file"][multiple]');
        const hasFiles = await files.count();
        if (hasFiles) { await files.first().setInputFiles(PHOTO_SETS[photoRound++ % PHOTO_SETS.length]); await pause(phone, 2500); }
        const note = card.locator("textarea.noteInput");
        if (await note.count()) { await note.click(); await note.pressSequentially(ANSWERS[noteRound++ % ANSWERS.length], { delay: 30 }); await pause(phone, 800); }
        const puzzle = card.locator("input[placeholder]").first();
        if (!hasFiles && await puzzle.count() && !(await note.count())) await puzzle.fill(EN ? "Naxos" : "נקסוס");
        const quiz = card.locator("button[aria-pressed]").first();
        if (await quiz.count()) await quiz.click();
        const branch = card.locator(".branchChoiceBtn").first();
        if (await branch.count()) await branch.click();
        await pause(phone, 800);
        await still(phone, `phone-1${round}-mission-${round + 1}-filled`);
        mark("participant", `mission-${round + 1}-filled (${kind})`);
        const go = card.locator("button.primary");
        if (await go.count() && await go.first().isEnabled()) { await go.first().scrollIntoViewIfNeeded().catch(() => {}); await pause(phone, 500); await go.first().click(); }
        const consent = phone.locator(".consentCard button.primary");
        if (await consent.first().waitFor({ timeout: 2500 }).then(() => true).catch(() => false)) { await pause(phone, 1200); await consent.first().click(); }
        for (let i = 0; i < 40; i++) { await phone.waitForTimeout(1000); if (!(await phone.locator(".missionPopupCard").count())) break; }
        if (await phone.locator(".missionPopupCard").count()) { await phone.keyboard.press("Escape"); await phone.locator(".missionPopupClose").first().click().catch(() => {}); }
        mark("participant", `mission-${round + 1}-done`);
        await pause(phone, 2500);
        await still(phone, `phone-1${round}-mission-${round + 1}-after`);
        const nowTitle = await phone.locator("button.destinationDay.today").first().getAttribute("aria-label").catch(() => null);
        if (nowTitle === title) { done.push(`${kind || "?"}: could not complete "${title}"`); break; }
        done.push(`${kind || "?"}${hasFiles ? " (+photos)" : ""}`);
      }
      if (!done.some(d => !/could not complete/.test(d))) throw new Error(`no mission completed: ${done.join("; ")}`);
      return done.join("; ");
    });

    if (joined) await step("participant looks at the other tabs (passport, photos)", async () => {
      // The bottom bar: whatever buttons it has, open each in turn and keep a still.
      const bar = phone.locator("nav button, .participantNav button, .bottomNav button");
      const n = Math.min(await bar.count(), 5);
      const seen = [];
      for (let i = 0; i < n; i++) {
        const b = bar.nth(i);
        if (!(await b.isVisible().catch(() => false))) continue;
        const label = (await b.innerText().catch(() => "")).trim().replace(/\s+/g, " ").slice(0, 20);
        await b.click().catch(() => {});
        await pause(phone, 2200);
        if (await phone.locator(".missionPopupCard, .missionPopupOverlay").count()) { await phone.keyboard.press("Escape"); await phone.locator(".missionPopupClose").first().click().catch(() => {}); continue; }
        mark("participant", `tab-${i} ${label}`);
        await still(phone, `phone-3${i}-tab`);
        await glide(phone, 600, 2500);
        await pause(phone, 700);
        await still(phone, `phone-3${i}-tab-scrolled`);
        await glide(phone, -600, 800);
        seen.push(label || `#${i}`);
      }
      return seen.join(", ") || "no bottom bar found";
    });
    mark("participant", "end");
    await phoneCtx.close();
    phoneCtx = null;

    await step("organizer sees the participant live", async () => {
      await go(org, "runtime");
      await pause(org, 4500);
      mark("organizer", "runtime-shown");
      await still(org, "org-08-runtime");
      await glide(org, 600, 3000);
      await pause(org, 1000);
      await org.screenshot({ path: `${out}/stills/org-08-runtime-full.png`, fullPage: true });
      await glide(org, -600, 1000);
      return (await org.locator("main").innerText()).includes(NAME) ? `${NAME} listed` : "participant name not found on the page";
    });

    await step("organizer flips through the memory book", async () => {
      await go(org, "memory");
      const stage = org.locator("[aria-roledescription]").first();
      await stage.waitFor({ timeout: 30000 });
      await pause(org, 3500);
      await stage.scrollIntoViewIfNeeded().catch(() => {});
      mark("organizer", "book-shown");
      const range = org.locator('input[type="range"]').first();
      const max = Number(await range.getAttribute("max"));
      for (let v = 0; v <= Math.min(max, 12); v++) {
        await setRange(range, v);
        await pause(org, 1700);
        mark("organizer", `book-spread-${v}`);
        await stage.screenshot({ path: `${out}/stills/org-09-book-${String(v).padStart(2, "0")}.png` }).catch(() => {});
      }
      // Every spread again at three times the pixel density, for the sample book on the website
      // (the recording itself is at 1x, so this comes after everything the video needs).
      const cdp = await orgCtx.newCDPSession(org);
      // Page.captureScreenshot with clip.scale renders the stage at 3x without touching the page's
      // metrics (an Emulation override here left the page unclickable for the cleanup step).
      const { writeFile } = await import("node:fs/promises");
      for (let v = 0; v <= max; v++) {
        await setRange(range, v);
        await pause(org, 1100);
        try {
          const b = await stage.boundingBox();
          // the clip is in document coordinates, the bounding box in viewport ones
          const sc = await org.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
          const shot = await cdp.send("Page.captureScreenshot", { format: "png", clip: { x: b.x + sc.x, y: b.y + sc.y, width: b.width, height: b.height, scale: 3 } });
          await writeFile(`${out}/stills/book-hd-${String(v).padStart(2, "0")}.png`, Buffer.from(shot.data, "base64"));
        } catch (e) { say(`  book-hd ${v} failed: ${e.message.split("\n")[0]}`); }
      }
      await cdp.detach().catch(() => {});
      await pause(org, 800);
      return `${max + 1} spreads`;
    });
  }
  // The organizer's own screens at phone size, for the website's "this is how it looks on a phone"
  // gallery: the memory book and the route. After everything the video needs.
  if (created) {
    await step("organizer screens at phone size (book, route)", async () => {
      await org.setViewportSize({ width: 390, height: 844 });
      await pause(org, 2500);
      const cdp = await orgCtx.newCDPSession(org);
      const { writeFile } = await import("node:fs/promises");
      const shot = async name => {
        const sc = await org.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
        const r = await cdp.send("Page.captureScreenshot", { format: "png", clip: { x: sc.x, y: sc.y, width: 390, height: 844, scale: 3 } });
        await writeFile(`${out}/stills/${name}.png`, Buffer.from(r.data, "base64"));
      };
      const got = [];
      const stage = org.locator("[aria-roledescription]").first();
      if (await stage.count()) {
        const range = org.locator('input[type="range"]').first();
        if (await range.count()) await setRange(range, 0);
        await stage.evaluate(el => window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 150)));
        await pause(org, 1500); await shot("orgphone-book-cover"); got.push("book");
        if (await range.count()) { await setRange(range, 2); await pause(org, 1500); await shot("orgphone-book-spread"); }
        await org.evaluate(() => window.scrollTo(0, 0)); await pause(org, 800); await shot("orgphone-book-top");
      }
      const rail = org.locator(".mobileNavRail button.mobileNavIcon");
      if (await rail.count() >= 6) {
        await rail.nth(3).click();   // map & route
        await pause(org, 4000);
        await org.locator(".experienceRoute").first().evaluate(el => window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 70))).catch(() => {});
        await pause(org, 1500); await shot("orgphone-route"); got.push("route");
        await org.evaluate(() => window.scrollBy(0, 420)); await pause(org, 1200); await shot("orgphone-route-2");
        await rail.nth(0).click(); await pause(org, 3500); await org.evaluate(() => window.scrollTo(0, 0)); await pause(org, 800); await shot("orgphone-hub"); got.push("hub");
        await org.evaluate(() => window.scrollBy(0, 600)); await pause(org, 1200); await shot("orgphone-hub-2");
      }
      await cdp.detach().catch(() => {});
      await org.setViewportSize({ width: 1280, height: 800 });
      await pause(org, 1500);
      return got.join(", ") || "nothing captured";
    });
  }
  mark("organizer", "end-of-demo");
} finally {
  if (phoneCtx) await phoneCtx.close().catch(() => {});
  await step("cleanup: delete the demo experience", async () => {
    if (!created) return "nothing was created";
    await org.setViewportSize({ width: 1280, height: 800 });
    await go(org, "dashboard");
    const del = org.locator("main button.danger").first();
    await del.waitFor({ timeout: 20000 });
    const before = await org.locator("main button.danger").count();
    await del.click();
    for (let i = 0; i < 30; i++) { await org.waitForTimeout(1000); if ((await org.locator("main button.danger").count()) < before) return "deleted"; }
    throw new Error("the demo experience is still listed after delete - remove it by hand from the dashboard");
  });
  await step("cleanup: delete the throwaway account", async () => {
    const link = org.locator(".accountDeleteLink");
    if (!(await link.count())) return "no account to delete";
    await link.click();
    await org.locator(".accountDeleteConfirm").click();
    await org.locator(".signInGate").waitFor({ timeout: 60000 });
    return "deleted";
  });
  await orgCtx.close().catch(() => {});
  await browser.close();
  // One plainly named file per recording.
  for (const who of ["organizer", "participant"]) {
    const dir = `${out}/raw-${who}`;
    const f = fs.existsSync(dir) ? fs.readdirSync(dir).find(x => x.endsWith(".webm")) : null;
    if (f) fs.renameSync(path.join(dir, f), `${out}/${who}.webm`);
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.writeFileSync(`${out}/marks.json`, JSON.stringify(marks, null, 1));
  fs.writeFileSync(`${out}/log.txt`, log.join("\n") + "\n");
}
console.log("\n=== Summary ===\n" + log.filter(l => /^(PASS|FAIL)/.test(l)).join("\n"));
process.exit(log.some(l => l.startsWith("FAIL")) ? 1 : 0);
