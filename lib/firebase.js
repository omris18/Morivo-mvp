"use client";
import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, CustomProvider, getToken as getAppCheckToken } from "firebase/app-check";
import { Capacitor } from "@capacitor/core";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

let app = null;
let auth = null;
let db = null;
let storage = null;
let functions = null;

if (firebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  // App Check (see APP_CHECK_SETUP.md): proves requests come from the real Morivo website, so a
  // copied API key can't be used to hammer the database or the AI functions. Off until a
  // reCAPTCHA Enterprise site key is configured; web only - reCAPTCHA can't run inside the
  // Capacitor app, which needs its own native provider before enforcement is switched on.
  const appCheckKey = process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
  if (appCheckKey && typeof window !== "undefined" && !Capacitor.isNativePlatform()) {
    try {
      const appCheck = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(appCheckKey), isTokenAutoRefreshEnabled: true });
      // For the live smoke test (tests/live/smoke.mjs): can this page get an App Check token, and
      // if not, why. Says only ok / the error code - never the token.
      window.__morivoAppCheckStatus = async () => {
        try { const r = await getAppCheckToken(appCheck, false); return { ok: !!r?.token }; }
        catch (e) { return { ok: false, error: String(e?.code || e?.message || e).slice(0, 300) }; }
      };
    } catch (e) { console.error("App Check could not start", e); }
  }
  // In the store apps the token comes from the phone itself - Play Integrity on Android, App
  // Attest on iPhone - through @capacitor-firebase/app-check. Off until those are registered in
  // the Firebase console (they need the Google Play and Apple developer accounts): set
  // NEXT_PUBLIC_NATIVE_APP_CHECK=1 for the app builds then. The plugin is handed over inside an
  // object: awaiting a Capacitor plugin itself breaks on Android (its .then is read as a native call).
  if (process.env.NEXT_PUBLIC_NATIVE_APP_CHECK === "1" && typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    try {
      const ready = import("@capacitor-firebase/app-check").then(async ({ FirebaseAppCheck }) => {
        await FirebaseAppCheck.initialize({ isTokenAutoRefreshEnabled: true });
        return { plugin: FirebaseAppCheck };
      });
      initializeAppCheck(app, {
        provider: new CustomProvider({ getToken: async () => { const { plugin } = await ready; const r = await plugin.getToken({ forceRefresh: false }); return { token: r.token, expireTimeMillis: r.expireTimeMillis || Date.now() + 30 * 60 * 1000 }; } }),
        isTokenAutoRefreshEnabled: true,
      });
    } catch (e) { console.error("App Check (app) could not start", e); }
  }
  auth = getAuth(app);
  // Every change is kept on the device (IndexedDB) until the server confirms it: if the phone,
  // the app or the internet drops in the middle of a save, the change is sent on the next
  // visit instead of being lost, and the last data shows at once even before the server answers.
  try {
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    console.warn("Offline cache unavailable, using memory only", e);
    db = getFirestore(app);
  }
  storage = getStorage(app);
  functions = getFunctions(app);
}

export { app, auth, db, storage, functions };
