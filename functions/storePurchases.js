const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { X509Certificate, createHash, verify: verifySignature } = require("node:crypto");
const { ALLOWED_ORIGINS } = require("./origins");
const { canManageExperience } = require("./masterAccess");
const plans = require("./plans");

// In-app purchases (App Store / Google Play) of an experience's size tier. The app buys the
// tier's productId (plans.TIERS) and sends what the store gave it; this function checks it with
// Apple or Google itself, records the transaction once, and marks the experience paid for that
// tier's places (paidMaxParticipants - the join limit, plans.participantLimit). The app only then
// finishes / consumes the purchase with the store.
//
// OFF until payments are switched on: verifyStorePurchase refuses while `enabled` is false
// (PAYMENTS_ENABLED in index.js), whatever the app sends. Switching on is PAYMENTS_SETUP.md.
//
// Apple (StoreKit 2): the transaction is a JWS signed by Apple. Its certificate chain must lead
// to Apple Root CA - G3 (checked by fingerprint), the leaf and intermediate must carry Apple's
// App Store receipt-signing markers, and the signature must verify with the leaf's key - all
// offline, no Apple credentials needed. Sandbox purchases (TestFlight, App Review) are accepted
// and recorded as such.
// Google: the Play Developer API answers for the purchase token, using the functions' own service
// account - which must be invited in Play Console (Users and permissions) with "View financial
// data, orders and cancellation survey responses" and "Manage orders and subscriptions".
const BUNDLE_ID = "com.morivo.app";
const APPLE_ROOT_CA_G3_SHA256 = "63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79";
// DER of the extension OIDs Apple's own library requires: 1.2.840.113635.100.6.11.1 (leaf,
// App Store receipt signing) and 1.2.840.113635.100.6.2.1 (intermediate, WWDR).
const OID_LEAF = Buffer.from("060a2a864886f76364060b01", "hex");
const OID_INTERMEDIATE = Buffer.from("060a2a864886f76364060201", "hex");
const TOKEN_URL = "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";

// The account a purchase belongs to, as the stores carry it (iOS appAccountToken must be a UUID;
// Android's obfuscated account id takes the same value). Never the uid itself.
function accountToken(uid) {
  const h = createHash("sha256").update("morivo-account:" + uid).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const b64url = s => Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64");

function verifyAppleJws(jws, { now = new Date(), rootFingerprint = APPLE_ROOT_CA_G3_SHA256 } = {}) {
  const parts = String(jws || "").split(".");
  if (parts.length !== 3) throw new HttpsError("invalid-argument", "Not a store transaction.");
  let header, payload;
  try { header = JSON.parse(b64url(parts[0]).toString("utf8")); payload = JSON.parse(b64url(parts[1]).toString("utf8")); }
  catch { throw new HttpsError("invalid-argument", "Not a store transaction."); }
  if (header.alg !== "ES256" || !Array.isArray(header.x5c) || header.x5c.length !== 3) throw new HttpsError("permission-denied", "Unexpected signature.");
  const certs = header.x5c.map(c => new X509Certificate(Buffer.from(c, "base64")));
  const [leaf, intermediate, root] = certs;
  const ok = certs.every(c => new Date(c.validFrom) <= now && now <= new Date(c.validTo))
    && leaf.checkIssued(intermediate) && leaf.verify(intermediate.publicKey)
    && intermediate.checkIssued(root) && intermediate.verify(root.publicKey)
    && root.fingerprint256 === rootFingerprint
    && leaf.raw.includes(OID_LEAF) && intermediate.raw.includes(OID_INTERMEDIATE);
  if (!ok) throw new HttpsError("permission-denied", "The purchase is not signed by Apple.");
  const signed = verifySignature("sha256", Buffer.from(`${parts[0]}.${parts[1]}`), { key: leaf.publicKey, dsaEncoding: "ieee-p1363" }, b64url(parts[2]));
  if (!signed) throw new HttpsError("permission-denied", "The purchase signature does not match.");
  return payload;
}

async function googleToken(fetchImpl) {
  const res = await fetchImpl(`${TOKEN_URL}?scopes=${encodeURIComponent("https://www.googleapis.com/auth/androidpublisher")}`, { headers: { "Metadata-Flavor": "Google" } });
  if (!res.ok) throw new HttpsError("unavailable", "Could not reach Google Play.");
  return (await res.json()).access_token;
}

async function verifyGooglePurchase({ productId, purchaseToken, fetchImpl = fetch, tokenImpl = googleToken }) {
  const token = await tokenImpl(fetchImpl);
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${BUNDLE_ID}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
  const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404 || res.status === 400) throw new HttpsError("permission-denied", "Google Play does not know this purchase.");
  if (!res.ok) throw new HttpsError("unavailable", `Google Play answered ${res.status}.`);
  return res.json();
}

// fetchImpl/tokenImpl/now/appleRootFingerprint exist for the tests (tests/storePurchases.test.cjs).
function handler(admin, { enabled = false, fetchImpl, tokenImpl, now, appleRootFingerprint } = {}) {
  return async request => {
    if (!enabled) throw new HttpsError("failed-precondition", "Payments are not switched on yet.");
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
    const d = request.data || {};
    const eid = typeof d.experienceId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(d.experienceId) ? d.experienceId : null;
    // Either a size (tierId) for an unpaid experience, or an upgrade (upgradeId) of a paid one to a
    // bigger size, priced at the difference (plans.UPGRADES).
    const upgrade = d.upgradeId ? plans.UPGRADES.find(u => u.id === d.upgradeId) : null;
    const tier = upgrade ? plans.TIERS.find(t => t.id === upgrade.to) : plans.TIERS.find(t => t.id === d.tierId);
    const productId = upgrade ? upgrade.productId : tier?.productId;
    if (!eid || !tier || (d.upgradeId && !upgrade) || !["ios", "android"].includes(d.platform)) throw new HttpsError("invalid-argument", "Invalid purchase.");
    const db = admin.firestore(), expRef = db.doc(`experiences/${eid}`);
    const exp = (await expRef.get()).data();
    if (!exp) throw new HttpsError("not-found", "Experience not found.");
    if (!canManageExperience(request.auth, exp)) throw new HttpsError("permission-denied", "Only the organizer can pay for this experience.");
    // A bigger tier than needed is fine; a smaller one would not cover the group. An upgrade must
    // start from the size actually paid for.
    // (Checked in the transaction below, so sending an applied upgrade again stays harmless.)
    if (upgrade) { if (!exp.paid) throw new HttpsError("failed-precondition", "This upgrade doesn't match the size paid for."); }
    else if (tier.maxParticipants < plans.tierFor(exp).maxParticipants) throw new HttpsError("failed-precondition", "This size does not cover the group.");
    const account = accountToken(request.auth.uid);

    let transactionId, environment;
    if (d.platform === "ios") {
      const p = verifyAppleJws(d.jws, { now: now ? now() : new Date(), rootFingerprint: appleRootFingerprint });
      if (p.bundleId !== BUNDLE_ID || p.productId !== productId) throw new HttpsError("permission-denied", "This purchase is for something else.");
      // The app always buys with this account's token, so a purchase without one (or another
      // account's) is never accepted - a transaction can only pay for its own buyer's experience.
      if (String(p.appAccountToken || "").toLowerCase() !== account) throw new HttpsError("permission-denied", "This purchase belongs to another account.");
      if (p.revocationDate) throw new HttpsError("permission-denied", "This purchase was refunded.");
      transactionId = String(p.transactionId || "");
      environment = p.environment === "Sandbox" ? "sandbox" : "production";
    } else {
      const token = String(d.purchaseToken || "");
      if (!token || token.length > 4096) throw new HttpsError("invalid-argument", "Invalid purchase.");
      const g = await verifyGooglePurchase({ productId, purchaseToken: token, fetchImpl: fetchImpl || fetch, tokenImpl: tokenImpl || googleToken });
      if (Number(g.purchaseState) !== 0) throw new HttpsError("failed-precondition", "The purchase is not complete yet.");
      if (g.obfuscatedExternalAccountId !== account) throw new HttpsError("permission-denied", "This purchase belongs to another account.");
      transactionId = token;
      environment = Number(g.purchaseType) === 0 ? "sandbox" : "production";
    }
    if (!transactionId) throw new HttpsError("invalid-argument", "Invalid purchase.");

    // One purchase pays for one experience - recorded by a hash of the transaction, in the same
    // transaction that marks the experience paid. Sending it again for the same experience is fine.
    const key = `${d.platform}_${createHash("sha256").update(transactionId).digest("hex").slice(0, 40)}`;
    const purchaseRef = db.doc(`storePurchases/${key}`);
    await db.runTransaction(async tx => {
      const used = (await tx.get(purchaseRef)).data();
      if (used && used.experienceId !== eid) throw new HttpsError("already-exists", "This purchase was already used for another experience.");
      const current = (await tx.get(expRef)).data() || {};
      const ts = admin.firestore.FieldValue.serverTimestamp();
      tx.set(purchaseRef, { experienceId: eid, uid: request.auth.uid, platform: d.platform, productId, tierId: tier.id, ...(upgrade ? { upgradeId: upgrade.id } : {}), environment, ...(used ? {} : { createdAt: ts }) }, { merge: true });
      if (used) return; // already applied
      if (upgrade) {
        // Checked again inside the transaction: two upgrades at once can't both apply.
        if (plans.paidTier(current)?.id !== upgrade.from) throw new HttpsError("failed-precondition", "This upgrade doesn't match the size paid for.");
        tx.set(expRef, {
          paidMaxParticipants: tier.maxParticipants,
          paidAmount: (Number(current.paidAmount) || Math.round(plans.TIERS.find(t => t.id === upgrade.from).priceIls * 100)) + Math.round(upgrade.priceIls * 100),
          paymentUpgrades: admin.firestore.FieldValue.arrayUnion({ upgradeId: upgrade.id, key, environment }),
          upgradedAt: ts, ...(environment === "sandbox" ? { paidInSandbox: true } : {}),
        }, { merge: true });
        return;
      }
      tx.set(expRef, {
        paid: true, paidAt: ts, paidAmount: Math.round(tier.priceIls * 100), paymentProvider: d.platform === "ios" ? "app_store" : "google_play",
        paymentSessionId: key, paidMaxParticipants: tier.maxParticipants, ...(environment === "sandbox" ? { paidInSandbox: true } : {}),
      }, { merge: true });
    });
    return { ok: true, tierId: tier.id, maxParticipants: tier.maxParticipants, environment, ...(upgrade ? { upgradeId: upgrade.id } : {}) };
  };
}

module.exports = (admin, options) => onCall({ cors: ALLOWED_ORIGINS, maxInstances: 10, timeoutSeconds: 30 }, handler(admin, options));
module.exports.handler = handler;
module.exports.accountToken = accountToken;
module.exports.verifyAppleJws = verifyAppleJws;
module.exports.APPLE_ROOT_CA_G3_SHA256 = APPLE_ROOT_CA_G3_SHA256;
