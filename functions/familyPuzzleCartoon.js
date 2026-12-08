const {onCall, HttpsError} = require("firebase-functions/v2/https");
const { ALLOWED_ORIGINS } = require("./origins");
const {randomUUID} = require("crypto");
const {OpenAI, toFile} = require("openai");
const {isLockedSample} = require("./plans");
const {canManageExperience} = require("./masterAccess");
const {consumeAiQuota} = require("./aiQuota");
const {geminiImage} = require("./geminiImage");

// Turns the family photo the organizer uploaded for the puzzle into a cartoon illustration - the
// picture the 8 puzzle pieces are cut from (familyPuzzle.cartoonUrl, 3:2). The uploaded photo
// stays as it is; until the drawing is ready (or if it fails) the puzzle uses the photo.
// Families trips keep one puzzle per family, in experiences/{id}/familyBooks/{familyId}.
module.exports = function familyPuzzleCartoon(admin, secret, geminiSecret) {
  return onCall({secrets:[secret,geminiSecret].filter(Boolean),cors: ALLOWED_ORIGINS,timeoutSeconds:180,memory:"512MiB",maxInstances:3}, async request => {
    if (!request.auth) throw new HttpsError("unauthenticated","Sign in first.");
    const id = request.data?.experienceId, familyId = request.data?.familyId || null;
    if (typeof id !== "string" || !id || id.includes("/")) throw new HttpsError("invalid-argument","Experience required.");
    if (familyId !== null && (typeof familyId !== "string" || familyId.includes("/"))) throw new HttpsError("invalid-argument","Bad family.");
    const db = admin.firestore(), expRef = db.collection("experiences").doc(id);
    const exp = (await expRef.get()).data();
    if (!exp) throw new HttpsError("not-found","Experience not found.");
    if (!canManageExperience(request.auth,exp)) throw new HttpsError("permission-denied","Only the organizer or master can create the puzzle picture.");
    if (isLockedSample(exp)) throw new HttpsError("failed-precondition","The illustrated puzzle comes with the full experience.");
    const ref = familyId ? expRef.collection("familyBooks").doc(familyId) : expRef;
    const puzzle = (await ref.get()).data()?.familyPuzzle;
    if (!puzzle?.storagePath) throw new HttpsError("failed-precondition","Upload a family photo first.");
    if (puzzle.cartoonUrl) return {url: puzzle.cartoonUrl};
    await consumeAiQuota(admin, request.auth, "image", exp.lang);
    try {
      const bucket = admin.storage().bucket();
      const [buffer] = await bucket.file(puzzle.storagePath).download();
      // A style transform of the organizer's own photo, so everyone stays recognizable.
      const prompt = "Turn this family photo into a warm, joyful cartoon illustration in a storybook style: soft rounded shapes, bright cheerful colors. Keep every person in the photo, the same number of people, each one recognizable but gently stylized, not photorealistic. Fill the whole frame edge to edge with the family and a simple pleasant background - the picture will be cut into 8 puzzle pieces, so put interesting detail across the whole image. No text, no logos, no watermark.";
      let b64 = null, mimeType = "image/png";
      try {
        const client = new OpenAI({apiKey:secret.value().trim()});
        const file = await toFile(buffer,"family.png",{type:"image/png"});
        const result = await client.images.edit({model:"gpt-image-1",image:file,prompt,size:"1536x1024",n:1});
        b64 = result.data?.[0]?.b64_json || null;
        if (!b64) throw new Error("Empty image");
      } catch (openaiErr) {
        console.error("OpenAI family cartoon failed, trying Gemini", openaiErr.message);
        const g = await geminiImage({apiKey:geminiSecret?.value?.().trim(), prompt, image:buffer, aspectRatio:"3:2"});
        b64 = g.b64; mimeType = g.mimeType;
      }
      const ext = mimeType.includes("jpeg") ? "jpg" : mimeType.includes("webp") ? "webp" : "png";
      const path = `experiences/${id}/artwork/puzzle-${familyId || "all"}-${randomUUID()}.${ext}`, token = randomUUID();
      await bucket.file(path).save(Buffer.from(b64,"base64"),{contentType:mimeType,metadata:{cacheControl:"private,max-age=86400",metadata:{firebaseStorageDownloadTokens:token}}});
      const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
      let saved = false;
      await db.runTransaction(async tx => {
        const current = (await tx.get(ref)).data()?.familyPuzzle;
        // Only if the organizer hasn't replaced or removed the photo in the meantime.
        if (current?.storagePath === puzzle.storagePath) {
          tx.set(ref,{familyPuzzle:{...current,cartoonUrl:url,cartoonStoragePath:path,cartoonAspect:1.5}},{merge:true});
          saved = true;
        }
      });
      if (!saved) await bucket.file(path).delete().catch(()=>{});
      return {url: saved ? url : null};
    } catch (err) {
      console.error("Family puzzle cartoon failed",err.message);
      throw new HttpsError("unavailable","Could not draw the puzzle picture. The photo is used for now - try again later.");
    }
  });
};
