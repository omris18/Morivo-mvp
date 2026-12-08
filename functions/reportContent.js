const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { ALLOWED_ORIGINS } = require("./origins");
const { canManageExperience } = require("./masterAccess");

// A participant (or the organizer) reports a photo, an answer or a participant. The report keeps
// a small snapshot of what was reported, so it can still be reviewed if the item changes. The
// organizer sees their experience's reports in Runtime and can remove the content or the person;
// Morivo (master) sees every open report in the master console for human review. Only members of
// the experience can report, and each person has a cap per experience, so reports can't be used
// to flood anyone.
const REASONS = ["inappropriate", "harassment", "privacy", "dangerous", "other"];
const TYPES = ["media", "answer", "participant"];
const MAX_REPORTS_PER_PERSON = 30;

function handler(admin) {
  return async request => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
    const d = request.data || {};
    const clean = v => (typeof v === "string" && v && !v.includes("/") && v.length < 200 ? v : null);
    const eid = clean(d.experienceId), targetId = clean(d.targetId);
    if (!eid || !targetId || !TYPES.includes(d.targetType)) throw new HttpsError("invalid-argument", "Invalid report.");
    const reason = REASONS.includes(d.reason) ? d.reason : "other";
    const note = typeof d.note === "string" ? d.note.trim().slice(0, 500) : "";
    const db = admin.firestore(), base = `experiences/${eid}`;
    const exp = (await db.doc(base).get()).data();
    if (!exp) throw new HttpsError("not-found", "Experience not found.");
    const session = (await db.doc(`${base}/participantSessions/${request.auth.uid}`).get()).data();
    const organizer = canManageExperience(request.auth, exp);
    if (!session && !organizer) throw new HttpsError("permission-denied", "Only people in this experience can report.");
    const mine = await db.collection("reports").where("experienceId", "==", eid).where("reporterAuthUid", "==", request.auth.uid).select().get();
    if (mine.size >= MAX_REPORTS_PER_PERSON) throw new HttpsError("resource-exhausted", "Too many reports.");

    const path = { media: "media", answer: "answers", participant: "participants" }[d.targetType];
    const target = (await db.doc(`${base}/${path}/${targetId}`).get()).data();
    if (!target) throw new HttpsError("not-found", "This item no longer exists.");
    const targetUid = d.targetType === "participant" ? targetId : target.uid || null;
    const reporterId = session?.participantId || request.auth.uid;
    const reporter = session ? (await db.doc(`${base}/participants/${reporterId}`).get()).data() : null;
    const preview = d.targetType === "media"
      ? { url: typeof target.downloadURL === "string" ? target.downloadURL : null, video: String(target.contentType || "").startsWith("video/") }
      : d.targetType === "answer" ? { text: String(target.text || "").slice(0, 300) } : {};
    await db.collection("reports").add({
      experienceId: eid, experienceName: String(exp.name || "").slice(0, 120), ownerUid: exp.ownerUid || null,
      reporterAuthUid: request.auth.uid, reporterParticipantId: reporterId,
      reporterName: organizer && !session ? "Organizer" : String(reporter?.name || "").slice(0, 80),
      targetType: d.targetType, targetId, targetUid,
      targetName: String(target.participantName || target.name || "").slice(0, 80),
      ...(target.familyId ? { familyId: target.familyId } : {}),
      preview, reason, note, status: "open",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { ok: true };
  };
}

module.exports = admin => onCall({ cors: ALLOWED_ORIGINS, maxInstances: 5, timeoutSeconds: 20 }, handler(admin));
module.exports.handler = handler;
module.exports.REASONS = REASONS;
