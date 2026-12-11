const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { randomUUID, createHash } = require("node:crypto");
const { ALLOWED_ORIGINS } = require("./origins");
const { isMasterToken } = require("./masterAccess");

// Feedback from inside the app, and what Morivo learns from it:
// - submitFeedback: the ⚠ button on every screen (components/FeedbackButton.js) - a bug report or
//   an idea, with the screen it came from, the app version and platform, and optionally a photo
//   (a screenshot). Saved in `feedback`, for the master inbox.
// - reportClientError: errors the app hits by itself (lib/errorReporter.js), counted per error
//   and version in `clientErrors` - one document per distinct error, so a crash that hits
//   thousands of people is one row with a big count, not thousands of documents.
// - masterInbox: the master console reads both, plus a few numbers about how the app is used
//   (experiences created, samples, published, paid, participants).
// None of these collections is open to the browser (firestore.rules has no rule for them, so
// everything is refused); the functions write and read them with the admin SDK.
// "contact": a message from the website's contact page (app/site/contact) - always with an email to answer.
const KINDS = ["bug", "idea", "other", "contact"];
const MAX_FEEDBACK_PER_DAY = 10;
// Across everyone: anonymous sign-in makes new accounts cheap, so the per-person cap alone
// wouldn't bound the inbox or the screenshots kept in Storage.
const MAX_FEEDBACK_ALL_PER_DAY = 300;
const MAX_ERRORS_PER_DAY = 40;
const MAX_IMAGE_BYTES = 1_500_000;

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const day = () => new Date().toISOString().slice(0, 10);

// The screen a report came from - never a query string or hash (join codes, personal links).
function cleanContext(c = {}) {
  const path = str(c.path, 200).split(/[?#]/)[0];
  return {
    view: str(c.view, 40), path, appVersion: str(c.appVersion, 20),
    platform: ["web", "ios", "android"].includes(c.platform) ? c.platform : "web",
    lang: str(c.lang, 8), experienceId: /^[A-Za-z0-9_-]{1,80}$/.test(String(c.experienceId || "")) ? c.experienceId : null,
    screen: str(c.screen, 20), userAgent: str(c.userAgent, 300),
    recentErrors: Array.isArray(c.recentErrors) ? c.recentErrors.slice(0, 3).map(e => str(e, 300)).filter(Boolean) : [],
  };
}

// A per-person daily cap, so the button can't be used to flood the inbox or the error counts.
async function underDailyCap(db, kind, uid, max) {
  const ref = db.doc(`feedbackLimits/${kind}_${uid}_${day()}`);
  return db.runTransaction(async tx => {
    const n = Number((await tx.get(ref)).data()?.count || 0);
    if (n >= max) return false;
    tx.set(ref, { count: n + 1, day: day() }, { merge: true });
    return true;
  });
}

function parseImage(dataUrl) {
  if (!dataUrl) return null;
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!m) throw new HttpsError("invalid-argument", "The picture could not be read.");
  const buffer = Buffer.from(m[2], "base64");
  if (buffer.length > MAX_IMAGE_BYTES) throw new HttpsError("invalid-argument", "The picture is too large.");
  return { buffer, type: m[1] };
}

function submitFeedbackHandler(admin) {
  return async request => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
    const d = request.data || {};
    const text = str(d.text, 2000);
    if (text.length < 3) throw new HttpsError("invalid-argument", "Please describe what happened.");
    const kind = KINDS.includes(d.kind) ? d.kind : "bug";
    const contact = d.wantsReply || kind === "contact" ? str(d.contact, 120) : "";
    if (kind === "contact" && !/^\S+@\S+\.\S+$/.test(contact)) throw new HttpsError("invalid-argument", "An email address is needed to answer you.");
    const image = parseImage(d.image);
    const db = admin.firestore();
    if (!(await underDailyCap(db, "feedback", request.auth.uid, MAX_FEEDBACK_PER_DAY))) throw new HttpsError("resource-exhausted", "Too many reports today.");
    if (!(await underDailyCap(db, "feedbackAll", "everyone", MAX_FEEDBACK_ALL_PER_DAY))) throw new HttpsError("resource-exhausted", "Too many reports today.");
    const ref = db.collection("feedback").doc();
    let imageUrl = null;
    if (image) {
      const token = randomUUID(), path = `feedback/${ref.id}.${image.type === "jpeg" ? "jpg" : image.type}`;
      const bucket = admin.storage().bucket();
      await bucket.file(path).save(image.buffer, { contentType: `image/${image.type}`, metadata: { metadata: { firebaseStorageDownloadTokens: token } } });
      imageUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
    }
    await ref.set({
      kind, text, contact: contact || null, imageUrl, uid: request.auth.uid,
      context: cleanContext(d.context), status: "open",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { ok: true, id: ref.id };
  };
}

function reportClientErrorHandler(admin) {
  return async request => {
    if (!request.auth) return { ok: false };
    const d = request.data || {};
    const message = str(d.message, 300);
    if (!message) return { ok: false };
    const context = cleanContext(d.context);
    const db = admin.firestore();
    if (!(await underDailyCap(db, "error", request.auth.uid, MAX_ERRORS_PER_DAY))) return { ok: false };
    const id = createHash("sha1").update(`${message}|${context.appVersion}|${context.platform}`).digest("hex").slice(0, 32);
    const ref = db.doc(`clientErrors/${id}`), now = admin.firestore.FieldValue.serverTimestamp();
    await db.runTransaction(async tx => {
      const exists = (await tx.get(ref)).exists;
      tx.set(ref, {
        message, stack: str(d.stack, 1500), source: str(d.source, 200),
        appVersion: context.appVersion, platform: context.platform, lastView: context.view, lastPath: context.path,
        lastUserAgent: context.userAgent, count: admin.firestore.FieldValue.increment(1), lastAt: now,
        ...(exists ? {} : { firstAt: now, status: "open" }),
      }, { merge: true });
    });
    return { ok: true };
  };
}

const ts = v => (v && typeof v.toMillis === "function" ? v.toMillis() : null);

async function usageStats(db) {
  const count = async q => { try { return (await q.count().get()).data().count; } catch { return null; } };
  const exps = db.collection("experiences");
  const since = days => new Date(Date.now() - days * 864e5);
  const [total, week, month, samples, live, paid, participants, openFeedback] = await Promise.all([
    count(exps), count(exps.where("createdAt", ">=", since(7))), count(exps.where("createdAt", ">=", since(30))),
    count(exps.where("sample", "==", true)), count(exps.where("status", "==", "live")), count(exps.where("paid", "==", true)),
    count(db.collectionGroup("participants")), count(db.collection("feedback").where("status", "==", "open")),
  ]);
  return { experiences: total, experiencesWeek: week, experiencesMonth: month, samples, live, paid, participants, openFeedback };
}

function masterInboxHandler(admin) {
  return async request => {
    if (!request.auth || !isMasterToken(request.auth.token)) throw new HttpsError("permission-denied", "Master only.");
    const d = request.data || {}, db = admin.firestore();
    if (d.action === "resolve") {
      const col = d.collection === "errors" ? "clientErrors" : "feedback";
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(String(d.id || ""))) throw new HttpsError("invalid-argument", "Bad id.");
      await db.doc(`${col}/${d.id}`).set({ status: d.status === "open" ? "open" : "resolved", resolvedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      return { ok: true };
    }
    const [fb, errs, stats] = await Promise.all([
      db.collection("feedback").orderBy("createdAt", "desc").limit(100).get(),
      db.collection("clientErrors").orderBy("lastAt", "desc").limit(40).get(),
      usageStats(db),
    ]);
    return {
      feedback: fb.docs.map(x => { const v = x.data(); return { id: x.id, ...v, createdAt: ts(v.createdAt), resolvedAt: ts(v.resolvedAt) }; }),
      errors: errs.docs.map(x => { const v = x.data(); return { id: x.id, ...v, firstAt: ts(v.firstAt), lastAt: ts(v.lastAt), resolvedAt: ts(v.resolvedAt) }; }),
      stats,
    };
  };
}

const opts = { cors: ALLOWED_ORIGINS, timeoutSeconds: 30 };
module.exports = admin => ({
  submitFeedback: onCall({ ...opts, maxInstances: 10 }, submitFeedbackHandler(admin)),
  reportClientError: onCall({ ...opts, maxInstances: 10 }, reportClientErrorHandler(admin)),
  masterInbox: onCall({ ...opts, maxInstances: 3 }, masterInboxHandler(admin)),
});
module.exports.handlers = { submitFeedbackHandler, reportClientErrorHandler, masterInboxHandler, cleanContext };
