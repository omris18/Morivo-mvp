# App Check - what's done and what you still need to do

**Current status: ready in the code, not enforced.** The website sends App Check tokens as soon
as the reCAPTCHA key is set; the store apps are wired but switched off until the store accounts
exist; the Cloud Functions have one switch for all of them.

App Check lets Firebase check that a request really comes from the Morivo website or the store
apps, and not from a script that copied the public Firebase settings. It protects the database,
the uploaded photos and the paid AI functions from abuse and surprise costs.

## What is already in the code

- **Website** - `lib/firebase.js` starts App Check (reCAPTCHA Enterprise) when the Vercel
  environment variable `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` is set.
- **Store apps** - `lib/firebase.js` gets the token from the phone (Play Integrity on Android,
  App Attest on iPhone) through `@capacitor-firebase/app-check`, when the app is built with
  `NEXT_PUBLIC_NATIVE_APP_CHECK=1`. Needs the Android app linked in Google Play Console and the
  iOS app in an Apple developer account, so it waits for the business accounts. The test APKs
  (installed outside Google Play) can never pass Play Integrity.
- **Cloud Functions** - every callable function uses `CALLABLE` from `functions/origins.js`;
  `APP_CHECK_ENFORCED = true` there turns enforcement on for all of them at once
  (`tests/appCheck.test.cjs` makes sure no function is left out).
- **Seeing who sends tokens** - each callable call logs "Callable request verification passed"
  with `app: VALID / MISSING`; the "Diagnose function logs" workflow (severity DEFAULT) shows it.

## Steps (about 15 minutes)

1. Google Cloud console, project `morivo-mvp` -> Security -> **reCAPTCHA** -> Create key:
   type *Website*, domains: your Vercel production domain (and any custom domain).
   Copy the key ID.
2. Firebase console -> **App Check** -> Apps -> your web app -> *reCAPTCHA Enterprise* ->
   paste the key ID -> Save.
3. Vercel -> project -> Settings -> Environment Variables: add
   `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` = the key ID (Production), then redeploy.
4. Wait a day or two and look at Firebase console -> App Check -> **Metrics**. Requests should
   show as *verified*. Only then press **Enforce** for Cloud Firestore and Cloud Storage.
5. **Before enforcing, if anyone uses the Android/iOS app:** in Firebase -> App Check register
   the Android app with *Play Integrity* and the iOS app with *App Attest*, and ask Claude to add
   the native App Check plugin. Enforcing without this blocks the store apps from the database.
6. Optional, after step 4: ask Claude to turn on `enforceAppCheck` for the Cloud Functions
   (AI plan, translation, memory story, publishing) so they also refuse unverified calls.

If something breaks after enforcing, press **Unenforce** in the same screen - it takes effect
within minutes, no code change needed.
