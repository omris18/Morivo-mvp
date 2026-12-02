# App Check - what's done and what you still need to do

**Current status: prepared in the code, switched off.** Nothing changes until you add a key.

App Check lets Firebase check that a request really comes from the Morivo website (and later
the store apps) and not from a script that copied the public Firebase settings. It protects the
database, the uploaded photos and the paid AI functions from abuse and surprise costs.

## What is already in the code

- `lib/firebase.js` starts App Check on the website when the Vercel environment variable
  `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` is set. Without it, nothing happens.
- It does **not** run inside the Android/iOS app: reCAPTCHA doesn't work there. The store apps
  need Play Integrity (Android) and App Attest (iOS) first - see step 5.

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
