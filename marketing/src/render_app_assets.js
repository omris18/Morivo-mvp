// Renders every native app image from the Morivo logo, so the icon, splash screens and store
// graphics always match public/morivo-icon.svg. Run from the repo root:
//   node marketing/src/render_app_assets.js
// Writes straight into ios/ and android/ (app icon, launch images) and into store/graphics/
// (Play Store icon and feature graphic). Needs Playwright's Chromium (pre-installed in the
// Claude cloud container; elsewhere: npx playwright install chromium).
const path = require("path");
const fs = require("fs");
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("/opt/node-tools/node_modules/playwright-core")); }

const ROOT = path.resolve(__dirname, "../..");
const font = f => "file://" + path.join(ROOT, "node_modules/@fontsource", f);
const BG = "#050b13";

// The logo mark: the M and the cyan "destination" dot, in a 128 box.
const MARK = `<path d="M32 90V46L64 76L96 46V90" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><circle cx="96" cy="30" r="9" fill="#5fd0e8"/>`;
const GRAD = `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#4c3fb5"/></linearGradient>`;
// Square, full bleed: the stores and iOS cut their own rounded corners.
const squareIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="100%" height="100%"><defs>${GRAD}</defs><rect width="128" height="128" fill="url(#g)"/><g transform="translate(64 62) scale(.82) translate(-64 -62)">${MARK}</g></svg>`;
const roundedIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="100%" height="100%"><defs>${GRAD}</defs><rect width="128" height="128" rx="30" fill="url(#g)"/>${MARK}</svg>`;

const css = `
@font-face{font-family:Cormorant;font-weight:600;src:url(${font("cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2")})}
@font-face{font-family:Frank;font-weight:500;src:url(${font("frank-ruhl-libre/files/frank-ruhl-libre-hebrew-500-normal.woff2")})}
@font-face{font-family:Frank;font-weight:700;src:url(${font("frank-ruhl-libre/files/frank-ruhl-libre-hebrew-700-normal.woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:100%;height:100%;overflow:hidden}`;

// Launch screen: the rounded logo over the word "Morivo", centred on the app's dark background.
// `logo` is the logo's size in px; everything else scales from it.
const splash = (logo, transparent) => `<style>${css}
body{display:grid;place-items:center;background:${transparent ? "transparent" : BG}}
.l{display:flex;flex-direction:column;align-items:center;gap:${logo * .16}px}
.i{width:${logo}px;height:${logo}px;filter:drop-shadow(0 ${logo * .06}px ${logo * .18}px rgba(109,79,216,.45))}
.w{font:600 ${logo * .42}px/1 Cormorant,serif;color:#f4efe6;letter-spacing:.02em}</style>
<div class="l"><div class="i">${roundedIcon}</div><div class="w">Morivo</div></div>`;

const feature = `<style>${css}
body{background:radial-gradient(120% 140% at 85% 20%,#2a1f63 0%,#0b1426 55%,${BG} 100%);color:#f4efe6;display:flex;align-items:center;justify-content:space-between;padding:0 74px;direction:rtl;position:relative}
.t{max-width:560px}.k{font:500 26px/1.2 Frank,serif;color:#9fe3f2;margin-bottom:18px}
h1{font:700 64px/1.08 Frank,serif;margin-bottom:22px}p{font:500 27px/1.45 Frank,serif;color:#d8d2e8}
.b{display:flex;flex-direction:column;align-items:center;gap:16px}.i{width:230px;height:230px;filter:drop-shadow(0 18px 40px rgba(109,79,216,.55))}
.w{font:600 58px/1 Cormorant,serif;letter-spacing:.02em}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.08) 1.2px,transparent 1.3px);background-size:26px 26px;mask-image:linear-gradient(90deg,#000,transparent 60%);pointer-events:none}</style>
<div class="dots"></div>
<div class="t"><div class="k">טיולים · משימות · ספר זיכרונות</div><h1>הטיול נגמר.<br>הסיפור נשאר.</h1><p>מתארים את הטיול, Morivo בונה מסלול ומשימות לכל המשפחה, ובסוף מחכה ספר זיכרונות מוכן.</p></div>
<div class="b"><div class="i">${roundedIcon}</div><div class="w">Morivo</div></div>`;

const page = body => `<!doctype html><meta charset="utf-8">${body}`;

async function shot(browser, html, w, h, file, { transparent = false } = {}) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.setContent(page(html), { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // An opaque page is saved as an RGB PNG (no alpha channel) - App Store Connect rejects an
  // app icon that has one. Only the Android launcher/splash pictures keep transparency.
  await p.screenshot({ path: file, omitBackground: transparent });
  await p.close();
  console.log("wrote", path.relative(ROOT, file), `${w}x${h}`);
}

(async () => {
  const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const ios = path.join(ROOT, "ios/App/App/Assets.xcassets");
  const res = path.join(ROOT, "android/app/src/main/res");
  const store = path.join(ROOT, "store/graphics");

  // iOS: one 1024 icon (Xcode makes every size from it) and the launch image. The launch image
  // is shown "aspect fill" in a 2732 square, so on a phone only its middle ~45% is visible -
  // the logo stays well inside that.
  await shot(browser, `<style>${css}</style>${squareIcon}`, 1024, 1024, path.join(ios, "AppIcon.appiconset/AppIcon-512@2x.png"));
  for (const f of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"])
    await shot(browser, splash(420), 2732, 2732, path.join(ios, "Splash.imageset", f));

  // Android: the launch theme's background is a layer list (dark colour + this centred
  // picture), so the logo is never stretched to the screen's shape. xxxhdpi = 4px per dp.
  await shot(browser, splash(360, true), 640, 820, path.join(res, "drawable-xxxhdpi/splash_logo.png"), { transparent: true });
  for (const [d, s] of [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]]) {
    await shot(browser, `<style>${css}</style>${roundedIcon}`, s, s, path.join(res, `mipmap-${d}/ic_launcher.png`), { transparent: true });
    await shot(browser, `<style>${css}body{border-radius:50%;overflow:hidden}</style>${squareIcon}`, s, s, path.join(res, `mipmap-${d}/ic_launcher_round.png`), { transparent: true });
  }

  // Store listing graphics.
  await shot(browser, `<style>${css}</style>${squareIcon}`, 512, 512, path.join(store, "play-icon-512.png"));
  await shot(browser, feature, 1024, 500, path.join(store, "play-feature-graphic-1024x500.png"));
  await shot(browser, `<style>${css}</style>${squareIcon}`, 1024, 1024, path.join(store, "app-store-icon-1024.png"));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
