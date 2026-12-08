const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { ALLOWED_ORIGINS } = require("./origins");
const { canManageExperience } = require("./masterAccess");

// Removes one participant from an experience completely, on the organizer's request, and frees
// their place (plans.participantLimit). Participants join without an email - the server knows
// them only by these records - so once they are gone nothing links the person, their browser or
// their device to the trip any more:
// - the participant record, progress, answers, votes, events and photos/videos (files too);
// - every device session (participantSessions) - firestore.rules lets a device into a trip only
//   through one, so a saved browser login or cookie no longer opens anything;
// - every personal link / NFC tag code of theirs, which stop working.
// Coming back is only possible as a NEW participant, through an invitation, taking a free place.
// An unused personal invitation (no participant yet) is simply deleted.
const MAX_BATCH = 400;

async function deleteRefs(db, refs) {
  for (let i = 0; i < refs.length; i += MAX_BATCH) {
    const batch = db.batch();
    refs.slice(i, i + MAX_BATCH).forEach(r => batch.delete(r));
    await batch.commit();
  }
}

function handler(admin) {
  return async request => {
    if (!request.auth) throw new HttpsError("unauthenticated", "Sign in first.");
    const { experienceId, code, participantId } = request.data || {};
    const clean = v => (typeof v === "string" && v && !v.includes("/") ? v : null);
    const eid = clean(experienceId);
    if (!eid) throw new HttpsError("invalid-argument", "An experience is required.");
    const db = admin.firestore(), base = `experiences/${eid}`;
    const exp = (await db.doc(base).get()).data();
    if (!exp) throw new HttpsError("not-found", "Experience not found.");
    if (!canManageExperience(request.auth, exp)) throw new HttpsError("permission-denied", "Only the organizer can remove participants.");

    let pid = clean(participantId);
    const refs = [];
    if (clean(code)) {
      const codeSnap = await db.doc(`participantCodes/${code}`).get();
      if (codeSnap.exists) {
        if (codeSnap.data().experienceId !== eid) throw new HttpsError("permission-denied", "This invitation belongs to another experience.");
        pid = pid || clean(codeSnap.data().participantId);
        refs.push(codeSnap.ref);
      }
    }
    if (!pid) { await deleteRefs(db, refs); return { removed: 0, invitations: refs.length }; }

    const byField = (path, field) => db.collection(path).where(field, "==", pid).get();
    const [codes, sessions, media, answers, votes, events] = await Promise.all([
      db.collection("participantCodes").where("experienceId", "==", eid).where("participantId", "==", pid).get(),
      byField(`${base}/participantSessions`, "participantId"),
      byField(`${base}/media`, "uid"),
      byField(`${base}/answers`, "uid"),
      byField(`${base}/locationVotes`, "uid"),
      byField(`${base}/events`, "uid"),
    ]);
    // Photos and videos: the files the media records point to, plus anything uploaded from the
    // participant's devices (uploads are stored under the device's sign-in id).
    const bucket = admin.storage().bucket();
    const paths = media.docs.map(d => d.data().storagePath).filter(p => typeof p === "string" && p.startsWith(`${base}/`));
    await Promise.all(paths.map(p => bucket.file(p).delete().catch(() => {})));
    const deviceIds = [...new Set([pid, ...sessions.docs.map(d => d.id)])];
    const familyIds = [...new Set((exp.families || []).map(f => f?.id).filter(Boolean))];
    const prefixes = deviceIds.flatMap(uid => [`${base}/media/${uid}/`, ...familyIds.map(f => `${base}/families/${f}/media/${uid}/`)]);
    await Promise.all(prefixes.map(prefix => bucket.deleteFiles({ prefix }).catch(() => {})));

    for (const snap of [codes, sessions, media, answers, votes, events]) snap.docs.forEach(d => refs.push(d.ref));
    refs.push(db.doc(`${base}/participants/${pid}`), db.doc(`${base}/progress/${pid}`));
    await deleteRefs(db, [...new Map(refs.map(r => [r.path, r])).values()]);
    const left = (await db.collection(`${base}/participants`).select().get()).size;
    await db.doc(base).update({ seatsUsed: left });
    return { removed: 1, devices: sessions.size, photos: media.size };
  };
}

module.exports = admin => onCall({ cors: ALLOWED_ORIGINS, timeoutSeconds: 120, maxInstances: 5 }, handler(admin));
module.exports.handler = handler;
