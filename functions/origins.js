// The only web pages allowed to call Morivo's Cloud Functions from a browser. Someone who copies
// the code and puts it on their own website gets refused by the browser (CORS), so a copy can't
// run on Morivo's server and AI budget. (Calls from outside a browser are bounded by sign-in,
// ownership checks and the daily AI limits - and by App Check once it is enforced.)
const ALLOWED_ORIGINS = [
  // The live site and every Vercel deployment of it (the Vercel project is "morivo"; each deploy
  // gets morivo-<id>-omris18s-projects.vercel.app, the alias is morivo-mvp-omris18s-projects).
  /^https:\/\/morivo(-[a-z0-9]+)*-omris18s-projects\.vercel\.app$/,
  // The project's own production address that Vercel assigned (the one the organizer uses).
  "https://morivo-mvp-l6ep.vercel.app",
  // Morivo's own domain once it is connected - exactly these names, with or without www.
  // Add the real one here if it is different.
  /^https:\/\/(www\.)?(morivo|getmorivo|morivoapp|trymorivo)\.(com|app|co\.il)$/,
  // The Android and iOS apps (Capacitor serves the app from these).
  "https://localhost",
  "capacitor://localhost",
  "ionic://localhost",
  // Local development.
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];
// App Check on every callable function: when on, a call must carry a valid App Check token -
// proof it comes from the real Morivo website or store apps - or it is refused, whoever is
// signed in. OFF until every client sends tokens (APP_CHECK_SETUP.md): the website does once
// the reCAPTCHA key is set; the store apps need Play Integrity / App Attest, which need the
// Google Play and Apple developer accounts. Turning it on is this one line.
const APP_CHECK_ENFORCED = false;
// The options every callable function starts from (tests/appCheck.test.cjs checks they all do).
const CALLABLE = { cors: ALLOWED_ORIGINS, enforceAppCheck: APP_CHECK_ENFORCED };
module.exports = { ALLOWED_ORIGINS, APP_CHECK_ENFORCED, CALLABLE };
