// Removes one experience completely: its join codes (shared and per family), personal
// participant codes, every Storage file under it and the document with all of its
// subcollections (progress, media, answers, sessions, invites, books, votes, translations...).
// Used by deleteExperience (one trip) and deleteAccount (every trip an organizer owns).
async function removeExperience(admin, id) {
  const db = admin.firestore(), bucket = admin.storage().bucket();
  for (const col of ['publicExperiences', 'participantCodes', 'reports']) {
    const codes = await db.collection(col).where('experienceId', '==', id).get();
    for (let i = 0; i < codes.docs.length; i += 400) { const batch = db.batch(); codes.docs.slice(i, i + 400).forEach(c => batch.delete(c.ref)); await batch.commit(); }
  }
  const [stored] = await bucket.getFiles({ prefix: `experiences/${id}/` });
  await bucket.deleteFiles({ prefix: `experiences/${id}/`, force: true });
  await db.recursiveDelete(db.collection('experiences').doc(id));
  return stored.length;
}
module.exports = { removeExperience };
