# Payments — what's done and what you still need to do

> **Free sample + size tiers (Dec 2026):** new organizers start with a free *sample* - the AI
> writes only its first 3 missions, with no hotel search, a single family and no AI drawing
> (`functions/plans.js`). Paying for the experience's size tier unlocks it:
> `completeExperience` (functions/index.js) has the AI build the whole experience and the
> organizer publishes it. Prices are per experience by group size (`TIERS` in
> `functions/plans.js`: up to 6 / 15 / 30 / 60 participants - the prices there are
> placeholders). Inside the apps the upgrade button will be an App Store / Google Play in-app
> purchase of the tier's `productId` (consumable); on the website, the Israeli gateway.
> **Switching on:** `PAYMENTS_ENABLED = true` in functions/index.js **and**
> `NEXT_PUBLIC_PAYMENTS_LIVE=1` in Vercel and the app build, in the same release, once a payment
> provider is connected (until then the upgrade button says payment is coming soon). Before
> that, `?sample=1` on the site previews the whole sample flow with a free upgrade; `?sample=0`
> turns the preview off. When switching on, existing draft experiences are not samples: they
> keep publishing through the payment check in publishExperience.
>
> **Read first (Dec 2026):** Stripe does not let Israeli-registered businesses accept payments,
> so before payments go live the Stripe integration below has to move to an Israeli gateway
> (Grow/Meshulam, Cardcom, Tranzila, PayMe...). Also: inside the Android/iOS apps no price, buy
> button or "pay on the website" text may appear (store rules) - payments happen on the website
> only. Details in Hebrew: `store/STORE_GUIDE_HE.md`, section "תשלומים".

**Current status: built, but not yet switched on.** The two new functions
(`createCheckoutSession`, `stripeWebhook`) are written but commented out in `functions/index.js`
- the first deploy attempt with them active failed the *entire* deploy (not just these two
functions), because they reference secrets that didn't exist yet. Once you've done steps 1–4
below, ask Claude to uncomment those lines in `functions/index.js`, set `PAYMENTS_ENABLED` to
`true` right above them, and push - that's a small follow-up, not a rebuild.

Until then publishing is free: the `publishExperience` function is the only way an experience
goes live (the database refuses it from a browser), and it only asks for payment once
`PAYMENTS_ENABLED` is `true`.

Publishing a draft experience in Studio will require payment first, priced per participant
(adults + children for a family trip, or the participant count for any other experience type).
The organizer pays once through a secure page Stripe hosts itself — nothing here ever touches a
card number — and the publish button unlocks automatically once the payment confirms.

This only covers the **website and Android app**. iOS was intentionally left out of this round —
Apple requires using its own In-App Purchase system (15–30% commission) for a digital
service like this one, which is a separate, bigger piece of work if you want it later.

## What's already built

- `functions/payments.js` — `createCheckoutSession` (starts a payment) and `stripeWebhook`
  (Stripe calls this itself once a payment completes, to mark the experience paid).
- Studio's publish button shows a "💳 Pay & publish" state until the experience is paid, then
  behaves exactly as before.
- Firestore rules were tightened so only Stripe's own webhook can ever mark an experience paid —
  not something an organizer could fake from their browser.
- The price is one constant, `PRICE_PER_PARTICIPANT` in `functions/payments.js` (currently a
  **placeholder: 20.00 ILS per participant**) — change that one number and push to update the
  price everywhere at once. No other file needs to change.

## What you need to do before this actually works

### 1. Create a Stripe account

Go to [stripe.com](https://stripe.com) and sign up. You'll land in **test mode** by default —
good, test it there first with Stripe's fake card numbers before ever taking a real payment.

### 2. Get your secret key

Stripe dashboard → Developers → API keys → copy the **Secret key** (starts with `sk_test_...` in
test mode, `sk_live_...` once you switch to live mode).

### 3. Store that key as a Firebase secret

This is the one step that needs a command run with your own Firebase login (I can't do this
part myself — it has to come from an account with access to your Firebase project). If that's
not you, ask whoever manages the Firebase project, or use the Google Cloud Console option below.

**Command line** (needs the Firebase CLI and to be logged into the `morivo-mvp` project):
```
firebase functions:secrets:set STRIPE_SECRET_KEY
```
It'll prompt you to paste the key — paste it and press enter.

**Or, no command line needed:** Google Cloud Console → your `morivo-mvp` project → Security →
Secret Manager → Create Secret → name it exactly `STRIPE_SECRET_KEY` → paste the key as the
value.

### 4. Register the webhook (after the next deploy)

Once this code is deployed, find the webhook's exact URL — it should be this (Firebase's standard
pattern for a function named `stripeWebhook` in this project), but confirm it in the
[Firebase console](https://console.firebase.google.com/project/morivo-mvp/functions) → Functions
→ `stripeWebhook` → copy its **Trigger URL**, since the exact format can vary:
```
https://us-central1-morivo-mvp.cloudfunctions.net/stripeWebhook
```
In Stripe dashboard → Developers → Webhooks → Add endpoint:
- **Endpoint URL**: the URL you copied
- **Events to send**: select `checkout.session.completed`

After creating it, Stripe shows a **Signing secret** (starts with `whsec_...`) — store that one
the same way as step 3, but as `STRIPE_WEBHOOK_SECRET` instead.

### 5. Test it

In Stripe's test mode, use card number `4242 4242 4242 4242`, any future expiry date, any CVC.
Create a draft experience, click "Pay & publish," pay with that test card, and confirm the
button unlocks and publishing goes through.

### 6. Go live

Stripe dashboard → toggle out of test mode → repeat steps 2–4 with your **live** keys (Stripe
keeps test and live keys/webhooks completely separate) — update the two secrets with the live
values, and register a second webhook endpoint (same URL) for live mode.

## Changing the price later

Edit `PRICE_PER_PARTICIPANT` in `functions/payments.js` (it's in agorot/cents — `2000` = 20.00),
push to `main`, and it deploys automatically.
