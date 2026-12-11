const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { ALLOWED_ORIGINS } = require("./origins");
const { TERMS_VERSION } = require("./termsVersion");

// Acceptance of the terms of use and privacy policy - a required checkbox, never implied:
// - organizers when they sign up or sign in (components/Account.js, the gate in app/page.js)
//   and before creating an experience as a guest (AICreator);
// - participants when they join an experience: functions/participantIdentity.js refuses to join
//   without the current version and records the acceptance in the same transaction.
// The record (termsAcceptances/{uid}, plus a history entry per accepted version) keeps who
// accepted which version, when, how (sign-up, sign-in, create, join), from which experience,
// browser and network address - the proof that each person agreed. Server-only collection.
const CONTEXTS = ["signup", "signin", "create", "join"];

function acceptanceData(request, { context, experienceId }, now) {
  const raw = request.rawRequest || {};
  const header = name => (raw.headers && (raw.headers[name] || raw.headers[name.toLowerCase()])) || "";
  return {
    version: TERMS_VERSION, acceptedAt: now, context: CONTEXTS.includes(context) ? context : "signin",
    ...(experienceId ? { experienceId: String(experienceId).slice(0, 80) } : {}),
    email: request.auth?.token?.email || null,
    provider: request.auth?.token?.firebase?.sign_in_provider || null,
    ip: String(raw.ip || header("x-forwarded-for").split(",")[0] || "").trim().slice(0, 64) || null,
    // The whole chain as well: its first address can be set by the browser itself, while the
    // addresses Google's front end appends after it can't.
    forwardedFor: String(header("x-forwarded-for")).slice(0, 300) || null,
    userAgent: String(header("user-agent")).slice(0, 300) || null,
    // The app lets the checkbox be ticked only after both documents were opened in it, read to
    // the end and confirmed at their bottom (components/TermsDialog.js).
    readDocuments: request.data?.termsRead === true,
  };
}

// Inside a transaction: `previous` is the snapshot of termsAcceptances/{uid} read before any write.
// Writes only when this person hasn't accepted the current version yet.
function recordAcceptance(tx, db, admin, request, previous, ctx) {
  if (previous?.exists && previous.data()?.version === TERMS_VERSION) return false;
  const uid = request.auth.uid, data = acceptanceData(request, ctx, admin.firestore.FieldValue.serverTimestamp());
  tx.set(db.doc(`termsAcceptances/${uid}`), data, { merge: true });
  tx.set(db.collection(`termsAcceptances/${uid}/history`).doc(), data);
  return true;
}

function handler(admin) {
  return async request => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
    const db = admin.firestore(), d = request.data || {}, ref = db.doc(`termsAcceptances/${request.auth.uid}`);
    if (d.action === "status") {
      const snap = await ref.get();
      return { version: TERMS_VERSION, accepted: snap.exists && snap.data()?.version === TERMS_VERSION };
    }
    if (d.version !== TERMS_VERSION) throw new HttpsError("failed-precondition", "The terms were updated. Please reload and read them again.");
    const experienceId = typeof d.experienceId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(d.experienceId) ? d.experienceId : null;
    await db.runTransaction(async tx => recordAcceptance(tx, db, admin, request, await tx.get(ref), { context: d.context, experienceId }));
    return { version: TERMS_VERSION, accepted: true };
  };
}

module.exports = admin => onCall({ cors: ALLOWED_ORIGINS, maxInstances: 10, timeoutSeconds: 20 }, handler(admin));
module.exports.handler = handler;
module.exports.recordAcceptance = recordAcceptance;
module.exports.TERMS_VERSION = TERMS_VERSION;
