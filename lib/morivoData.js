"use client";
import {
  signInAnonymously, onAuthStateChanged, EmailAuthProvider, linkWithCredential,
  signInWithEmailAndPassword, signOut as firebaseSignOut,
  GoogleAuthProvider, linkWithPopup, signInWithPopup,
  linkWithRedirect, signInWithRedirect, getRedirectResult,
  OAuthProvider, signInWithCredential, revokeAccessToken, sendPasswordResetEmail,
} from "firebase/auth";
import {
  addDoc, collection, deleteDoc, deleteField, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where, writeBatch, runTransaction
} from "firebase/firestore";
import { deleteObject, ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { httpsCallable } from "firebase/functions";
import { auth, db, storage, functions, firebaseConfigured } from "./firebase";
import familyJourney from "../functions/familyJourney";
import journeyProgress from "../functions/journeyProgress";
import masterAccess from "../functions/masterAccess";
import {shufflePieceLayout} from "./familyPuzzle";
import {showToast} from "./toast";
import {tx} from "./i18n";

let signingIn = null;
export async function ensureUser() {
  if (!firebaseConfigured) return null;
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  if (!signingIn) signingIn = signInAnonymously(auth).finally(() => { signingIn = null; });
  await signingIn;
  return new Promise((resolve) => {
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) { stop(); resolve(user); }
    });
  });
}

export async function upgradeToEmailAccount(email, password) {
  if (!firebaseConfigured) throw new Error("Firebase is not connected");
  const user = await ensureUser();
  const credential = EmailAuthProvider.credential(email, password);
  const result = await linkWithCredential(user, credential);
  return result.user;
}

export async function signInWithEmail(email, password) {
  if (!firebaseConfigured) throw new Error("Firebase is not connected");
  const result = await signInWithEmailAndPassword(auth, email, password);
  return result.user;
}

// "Forgot password": Firebase emails a link to choose a new password, in the app's language.
// For an address with no account it succeeds silently (email enumeration protection), so the
// screen says the same thing either way.
export async function sendPasswordReset(email, lang) {
  if (!firebaseConfigured) throw new Error("Firebase is not connected");
  auth.languageCode = lang || "en";
  await sendPasswordResetEmail(auth, email);
}

export async function signOutUser() {
  if (!firebaseConfigured) return;
  await firebaseSignOut(auth);
}

// Permanently deletes the signed-in account and every trip it owns (functions/deleteAccount.js).
export async function deleteMyAccount() {
  if (!firebaseConfigured) throw new Error("Firebase is not connected");
  await revokeAppleIfLinked();
  const result = (await httpsCallable(functions, "deleteAccount", { timeout: 300000 })({ confirm: "DELETE" })).data;
  await firebaseSignOut(auth).catch(() => {});
  return result;
}

const POPUP_FALLBACK_CODES = ["auth/popup-blocked", "auth/cancelled-popup-request", "auth/operation-not-supported-in-this-environment"];

export async function signInWithGoogle() {
  if (!firebaseConfigured) throw new Error("Firebase is not connected");
  const provider = new GoogleAuthProvider();
  const current = auth.currentUser;
  if (current && current.isAnonymous) {
    try {
      const result = await linkWithPopup(current, provider);
      return result.user;
    } catch (err) {
      if (err.code === "auth/credential-already-in-use") {
        const result = await signInWithPopup(auth, provider);
        return result.user;
      }
      if (POPUP_FALLBACK_CODES.includes(err.code)) {
        await linkWithRedirect(current, provider);
        return null; // page is navigating away to Google
      }
      throw err;
    }
  }
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (err) {
    if (POPUP_FALLBACK_CODES.includes(err.code)) {
      await signInWithRedirect(auth, provider);
      return null; // page is navigating away to Google
    }
    throw err;
  }
}

// In the Android and iOS apps Google's web sign-in can't run (Google refuses embedded web views),
// so the native SDKs sign in (@capacitor-firebase/authentication, skipNativeAuth) and hand back
// a credential that signs in this same Firebase session - one account across the website and
// the apps. Apple sign-in is offered on iPhone only. A guest's work is kept by linking.
// Returns the plugin wrapped in an object, never the plugin itself from an async function:
// awaiting a value checks its .then, and on Android a Capacitor plugin answers every property as
// a native method - "FirebaseAuthentication.then() is not implemented on android" - so the
// sign-in never got past this line (tests/capacitorPlugins.test.mjs guards against it).
async function nativeAuthPlugin() {
  const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
  return { auth: FirebaseAuthentication };
}
async function signInWithNativeCredential(credential) {
  const current = auth.currentUser;
  if (current && current.isAnonymous) {
    try { return (await linkWithCredential(current, credential)).user; }
    catch (err) {
      if (err.code !== "auth/credential-already-in-use" && err.code !== "auth/email-already-in-use") throw err;
      const again = OAuthProvider.credentialFromError?.(err) || GoogleAuthProvider.credentialFromError?.(err) || credential;
      return (await signInWithCredential(auth, again)).user;
    }
  }
  return (await signInWithCredential(auth, credential)).user;
}
export async function signInWithGoogleNative() {
  if (!firebaseConfigured) throw new Error("Firebase is not connected");
  const { auth: plugin } = await nativeAuthPlugin();
  const result = await plugin.signInWithGoogle();
  const token = result?.credential;
  if (!token?.idToken && !token?.accessToken) throw Object.assign(new Error("Google sign-in was cancelled."), { code: "auth/cancelled" });
  return signInWithNativeCredential(GoogleAuthProvider.credential(token.idToken || null, token.accessToken || null));
}
export async function signInWithAppleNative() {
  if (!firebaseConfigured) throw new Error("Firebase is not connected");
  const { auth: plugin } = await nativeAuthPlugin();
  const result = await plugin.signInWithApple();
  const token = result?.credential;
  if (!token?.idToken) throw Object.assign(new Error("Apple sign-in was cancelled."), { code: "auth/cancelled" });
  return signInWithNativeCredential(new OAuthProvider("apple.com").credential({ idToken: token.idToken, rawNonce: token.nonce }));
}
// Apple requires apps that offer Sign in with Apple to revoke the user's Apple tokens when the
// account is deleted. That needs a fresh authorization code, so the person confirms with Apple
// once more. If it can't be done (not on iPhone, cancelled), the deletion still goes ahead.
async function revokeAppleIfLinked() {
  const user = auth.currentUser;
  if (!user?.providerData?.some(p => p.providerId === "apple.com")) return;
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (Capacitor.getPlatform() !== "ios") return;
    const result = await (await nativeAuthPlugin()).auth.signInWithApple();
    if (result?.credential?.authorizationCode) await revokeAccessToken(auth, result.credential.authorizationCode);
  } catch (err) { console.warn("Could not revoke the Apple token", err?.message || err); }
}

export async function completeGoogleRedirect() {
  if (!firebaseConfigured) return null;
  try {
    const result = await getRedirectResult(auth);
    return result?.user || null;
  } catch (err) {
    console.error("Google redirect sign-in failed", err);
    return null;
  }
}

export function subscribeExperiences(uid, callback) {
  if (!firebaseConfigured || !uid) return () => {};
  const q = query(collection(db, "experiences"), where("ownerUid", "==", uid));
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id:d.id, ...d.data() })));
  });
}

export async function computeOwnerStats(experiences) {
  if (!firebaseConfigured || !experiences?.length) return { participants: 0, missionsCompleted: 0, memoriesCreated: 0 };
  let participants = 0, missionsCompleted = 0, memoriesCreated = 0;
  await Promise.all(experiences.filter(exp => exp?.id).map(async (exp) => {
    const [pSnap, progSnap, mediaSnap, ansSnap] = await Promise.all([
      getDocs(collection(db, "experiences", exp.id, "participants")),
      getDocs(collection(db, "experiences", exp.id, "progress")),
      getDocs(collection(db, "experiences", exp.id, "media")),
      getDocs(collection(db, "experiences", exp.id, "answers")),
    ]);
    participants += pSnap.size;
    progSnap.docs.forEach(d => { missionsCompleted += (d.data().completedMissionIds || []).length; });
    memoriesCreated += mediaSnap.size + ansSnap.size;
  }));
  return { participants, missionsCompleted, memoriesCreated };
}

export function subscribeExperience(experienceId, callback, onError) {
  if (!firebaseConfigured || !experienceId) return () => {};
  return onSnapshot(doc(db, "experiences", experienceId), snap => {
    callback(snap.exists() ? { id:snap.id, ...snap.data() } : null);
  }, onError || (() => {}));
}

export async function createExperienceRemote(uid, data, portraitFile = null) {
  if (!firebaseConfigured) return null;
  const ref = await addDoc(collection(db, "experiences"), {
    ...data,
    ownerUid: uid,
    ownerEmail: auth.currentUser?.email || null,
    status: "draft",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  if(portraitFile) {
    try { await uploadCelebrationPortrait(ref.id,portraitFile); }
    catch(e) { showToast(tx(data.lang,"החוויה נשמרה, אך התמונה לא עלתה. אפשר לנסות שוב בניהול החי.","Experience saved, but the photo upload failed. Retry in Live management.")); }
  }
  generateExperienceArtworkRemote(ref.id).catch(()=>{});
  return ref.id;
}

// A "Save as draft" click on the multi-step AI creator form (before any AI call ever ran)
// persists the in-progress wizard state - and, once past planning, the approved itinerary and
// selections - as an ordinary experience doc flagged wizardDraft:true, so it shows up in the
// existing dashboard list alongside real experiences and can be resumed from exactly where the
// organizer left off, on any device, instead of being lost if the tab closes.
export async function saveWizardDraftRemote(uid, draftId, payload) {
  if (!firebaseConfigured) return null;
  if (draftId) {
    await setDoc(doc(db, "experiences", draftId), {
      ...payload,
      ownerUid: uid,
      wizardDraft: true,
      status: "draft",
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return draftId;
  }
  const ref = await addDoc(collection(db, "experiences"), {
    ...payload,
    ownerUid: uid,
    ownerEmail: auth.currentUser?.email || null,
    wizardDraft: true,
    status: "draft",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

// Converts a wizard draft into a real generated experience in place (same doc id) once
// generation succeeds, instead of leaving the in-progress draft behind as a stale duplicate
// alongside the newly created one.
export async function finalizeWizardDraftRemote(draftId, uid, data, portraitFile = null) {
  if (!firebaseConfigured) return null;
  await setDoc(doc(db, "experiences", draftId), {
    ...data,
    ownerUid: uid,
    ownerEmail: auth.currentUser?.email || null,
    status: "draft",
    wizardDraft: deleteField(),
    wizardPhase: deleteField(),
    wizardStep: deleteField(),
    wizardForm: deleteField(),
    wizardItinerary: deleteField(),
    wizardSelectedAttractionIds: deleteField(),
    wizardSelectedHotelIndex: deleteField(),
    wizardSelectedHotelByDestination: deleteField(),
    updatedAt: serverTimestamp(),
  }, { merge: true });
  if (portraitFile) {
    try { await uploadCelebrationPortrait(draftId, portraitFile); }
    catch (e) { showToast(tx(data.lang,"החוויה נשמרה, אך התמונה לא עלתה. אפשר לנסות שוב בניהול החי.","Experience saved, but the photo upload failed. Retry in Live management.")); }
  }
  generateExperienceArtworkRemote(draftId).catch(() => {});
  return draftId;
}

const artworkRequests = new Map();
export function generateExperienceArtworkRemote(experienceId) {
  if(artworkRequests.has(experienceId))return artworkRequests.get(experienceId);
  const promise=(async()=>{await ensureUser();const call=httpsCallable(functions,"generateExperienceArtwork",{timeout:190000});return (await call({experienceId})).data;})();
  artworkRequests.set(experienceId,promise);
  promise.finally(()=>artworkRequests.delete(experienceId)).catch(()=>{});
  return promise;
}
export function generateCelebrationCartoonRemote(experienceId) {
  if(!firebaseConfigured)return Promise.reject(new Error("Firebase is not connected"));
  const call=httpsCallable(functions,"generateCelebrationCartoon",{timeout:190000});
  return (async()=>{await ensureUser();return (await call({experienceId})).data})();
}
export async function uploadCelebrationPortrait(experienceId,file) {
  if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>10*1024*1024)throw new Error("Choose a JPG, PNG or WebP image up to 10 MB.");
  const user=await ensureUser(),expRef=doc(db,"experiences",experienceId),exp=(await getDoc(expRef)).data();
  const token=await user.getIdTokenResult();
  if(!masterAccess.canManageExperience({uid:user.uid,token:token.claims},exp))throw new Error("Only the organizer or master can upload this photo.");
  const path=`experiences/${experienceId}/media/${user.uid}/portrait-${Date.now()}`;
  const photoRef=storageRef(storage,path);
  await uploadBytes(photoRef,file,{contentType:file.type});
  const portrait={url:await getDownloadURL(photoRef),storagePath:path};
  await updateDoc(expRef,{celebrationPortrait:portrait});
  if(exp.celebrationPortrait?.storagePath)await deleteObject(storageRef(storage,exp.celebrationPortrait.storagePath)).catch(()=>{});
  return portrait;
}

function withTimeout(promise,ms,message) {
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms)});
  return Promise.race([promise,timeout]).finally(()=>clearTimeout(timer));
}
export async function uploadFamilyPhoto(experienceId,file,familyId=null) {
  if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>10*1024*1024)throw new Error("Choose a JPG, PNG or WebP image up to 10 MB.");
  return withTimeout((async()=>{
    const user=await ensureUser(),expRef=doc(db,"experiences",experienceId),exp=(await getDoc(expRef)).data();
    const token=await user.getIdTokenResult();
    if(!masterAccess.canManageExperience({uid:user.uid,token:token.claims},exp))throw new Error("Only the organizer or master can upload this photo.");
    if(exp.families?.length&&!exp.families.some(f=>f.id===familyId))throw new Error("Select a family.");
    const target=familyId?doc(db,"experiences",experienceId,"familyBooks",familyId):expRef;
    const path=familyId?`experiences/${experienceId}/families/${familyId}/media/${user.uid}/puzzle-${Date.now()}`:`experiences/${experienceId}/media/${user.uid}/family-${Date.now()}`;
    const photoRef=storageRef(storage,path);
    await uploadBytes(photoRef,file,{contentType:file.type});
    // The photo's own shape, so the puzzle grid shows it without stretching (lib/familyPuzzle.js).
    let aspect=null;try{const bmp=await createImageBitmap(file);aspect=Math.round(bmp.width/bmp.height*1000)/1000;bmp.close?.()}catch{}
    const familyPuzzle={url:await getDownloadURL(photoRef),storagePath:path,totalPieces:8,layout:shufflePieceLayout(8),...(aspect?{aspect}:{})};
    await setDoc(target,{familyPuzzle},{merge:true});
    return familyPuzzle;
  })(),45000,"Upload timed out. Check your connection and try again.");
}
// Draws the uploaded family photo as a cartoon for the puzzle (functions/familyPuzzleCartoon.js).
export async function generateFamilyPuzzleCartoonRemote(experienceId,familyId=null) {
  if (!firebaseConfigured) return null;
  await ensureUser();
  const result = await httpsCallable(functions, "generateFamilyPuzzleCartoon", { timeout: 190000 })({ experienceId, familyId });
  return result.data;
}
export async function removeFamilyPuzzle(experienceId,familyId=null) {
  const target=familyId?doc(db,"experiences",experienceId,"familyBooks",familyId):doc(db,"experiences",experienceId);
  await setDoc(target,{familyPuzzle:null},{merge:true});
}
export async function reshuffleFamilyPuzzleLayout(experienceId,totalPieces,familyId=null) {
  const layout=shufflePieceLayout(totalPieces||8);
  await withTimeout(updateDoc(familyId?doc(db,"experiences",experienceId,"familyBooks",familyId):doc(db,"experiences",experienceId),{"familyPuzzle.layout":layout}),20000,"This is taking too long. Check your connection and try again.");
  return layout;
}

export async function deleteExperienceRemote(experience) {
  if (!firebaseConfigured || !experience?.id) return;
  // Server-side (functions/deleteExperience.js): removes every subcollection, file and join code,
  // which the browser isn't allowed to (participant sessions, invitations, translations...).
  await ensureUser();
  await httpsCallable(functions, "deleteExperience", { timeout: 300000 })({ experienceId: experience.id });
}

export async function updateExperienceRemote(experienceId, patch) {
  if (!firebaseConfigured || !experienceId) return;
  await updateDoc(doc(db, "experiences", experienceId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

export async function reorderExperienceRemote(experienceId,order,expectedOrder) {
 await ensureUser();
 return (await httpsCallable(functions,"reorderExperience")({experienceId,order,expectedOrder})).data;
}
export async function updateMissionRemote(experienceId,original,edited) {
 const ref=doc(db,"experiences",experienceId);
 const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.keys(v).sort().reduce((o,k)=>(o[k]=v[k],o),{}):v);
 let changed=false;
 await runTransaction(db,async tx=>{
  const exp=(await tx.get(ref)).data(),current=exp?.flow?.find(m=>m.id===original.id);
  if(!current||canonical(current)!==canonical(original))throw new Error("המשימה השתנתה בינתיים. פתחו אותה מחדש לפני שמירה.");
  const merged={...current,...edited,id:original.id};
  changed=canonical(current)!==canonical(merged);
  tx.update(ref,{flow:exp.flow.map(m=>m.id===original.id?merged:m),updatedAt:serverTimestamp()});
 });
 // Editing a live mission can make a participant's earlier completion stale (wrong
 // answer key, changed instructions, etc), so anyone who already finished it gets
 // reset and can complete it again against the new content.
 if(changed){
  try{ await resetMissionForAllParticipants(experienceId,original.id,edited.title||original.title); }
  catch(e){ console.error("Failed to reset participant progress after mission edit:",e); }
 }
}

// Removes a single mission's completion/skip state from one progress doc, recomputing
// the participant's current position and deducting any points it had awarded.
function computeMissionReset(progress,flow,missionId){
 const p=journeyProgress.normalizeProgress(progress,flow);
 if(!p.completedMissionIds.includes(missionId)&&!p.skippedMissionIds.includes(missionId))return null;
 const mission=flow.find(m=>m.id===missionId);
 const wasCompleted=p.completedMissionIds.includes(missionId);
 const deducted=wasCompleted?Math.max(0,Math.min(500,Number(mission?.points??100)||0)):0;
 const completedMissionIds=p.completedMissionIds.filter(id=>id!==missionId);
 const skippedMissionIds=p.skippedMissionIds.filter(id=>id!==missionId);
 const next=journeyProgress.normalizeProgress({...p,completedMissionIds,skippedMissionIds,currentMissionId:null,journeyEnded:false},flow);
 return {...next,points:Math.max(0,(p.points||0)-deducted)};
}

export async function resetMissionForParticipant(experienceId,targetUid,missionId) {
 if(!firebaseConfigured)return;
 const r=doc(db,"experiences",experienceId,"progress",targetUid);
 let old={},missionTitle="";
 await runTransaction(db,async tx=>{
  const s=await tx.get(r),exp=await tx.get(doc(db,"experiences",experienceId)),flow=exp.data()?.flow||[];
  old=s.exists()?s.data():{};
  missionTitle=flow.find(m=>m.id===missionId)?.title||"";
  const next=computeMissionReset(old,flow,missionId);
  if(next)tx.set(r,{...next,updatedAt:serverTimestamp()},{merge:true});
 });
 await addDoc(collection(db, "experiences", experienceId, "events"), {
  type:"organizer_reset", text:`↺ Organizer reset "${missionTitle}" for ${old.participantName||"a participant"}`,
  uid:targetUid, missionId, createdAt:serverTimestamp(),
 });
}

export async function resetMissionForAllParticipants(experienceId,missionId,missionTitle) {
 if(!firebaseConfigured)return;
 const exp=await getDoc(doc(db,"experiences",experienceId)),flow=exp.data()?.flow||[];
 const progressSnap=await getDocs(collection(db,"experiences",experienceId,"progress"));
 const batch=writeBatch(db);
 let touched=0;
 progressSnap.docs.forEach(d=>{
  const next=computeMissionReset(d.data(),flow,missionId);
  if(next){batch.set(d.ref,{...next,updatedAt:serverTimestamp()},{merge:true});touched++}
 });
 if(!touched)return;
 await batch.commit();
 await addDoc(collection(db, "experiences", experienceId, "events"), {
  type:"organizer_mission_reset", text:`↺ Organizer edited "${missionTitle||"a mission"}" — progress reset for ${touched} participant${touched===1?"":"s"}`,
  missionId, createdAt:serverTimestamp(),
 });
}

// Publishing happens on the server (functions/publishExperience.js): it is the only place that
// can check a payment was really made, and firestore.rules refuses these writes from a client.
// Resolves to {joinCode} once live, or {paymentRequired, participants, amount, currency} when
// payment has to come first.
export async function publishExperienceRemote(experience) {
  if (!firebaseConfigured) return null;
  await ensureUser();
  const result = await httpsCallable(functions, "publishExperience")({ experienceId: experience.id });
  return result.data;
}

// Unlocks a paid free sample: the server has the AI write the whole experience
// (functions/index.js completeExperience). Planning plus writing every mission of a long trip
// can take several minutes.
export async function completeExperienceRemote(experienceId) {
  if (!firebaseConfigured) return null;
  await ensureUser();
  const result = await httpsCallable(functions, "completeExperience", { timeout: 900000 })({ experienceId });
  return result.data;
}

const participantIdentities = new Map();
export async function participantUser(experienceId) {
  const user = await ensureUser();
  const saved = participantIdentities.get(experienceId);
  if(saved?.authUid===user.uid)return {uid:saved.uid,familyId:saved.familyId||null};
  const session=await getDoc(doc(db,"experiences",experienceId,"participantSessions",user.uid));
  return {uid:session.data()?.participantId||user.uid,familyId:session.data()?.familyId||null};
}
async function resolveParticipant(input) {
  const user = await ensureUser();
  const { data } = await httpsCallable(functions, "resolveParticipantIdentity")(input);
  if (data.uid && input.action !== "create") participantIdentities.set(data.experienceId, { authUid: user.uid, uid: data.uid, familyId:data.familyId||null });
  return data;
}
// termsVersion: the terms version the person accepted (lib/terms.js) - the server refuses to join
// without the current one and records the acceptance with the join.
export async function joinExperienceByCode(code, participantName="", termsVersion=null) {
  return resolveParticipant({ action: "join", code, name: participantName, ...(termsVersion ? { termsVersion, termsRead: true } : {}) });
}
export async function addParticipantCode(experienceId, ownerUid, name, participantId) {
  const result = await resolveParticipant({ action: "create", experienceId, name, ...(participantId ? { participantId } : {}) });
  return result.code;
}

export function subscribeParticipantCodes(experienceId, callback, onError, ownerUid) {
  if (!firebaseConfigured || !experienceId || !ownerUid) return () => {};
  const q = query(collection(db, "participantCodes"), where("experienceId", "==", experienceId), where("ownerUid", "==", ownerUid));
  return onSnapshot(q, snap => {
    const rows = snap.docs.map(d => ({ code: d.id, ...d.data() }));
    // No orderBy in the query (avoids needing a composite index) - sort client-side so the
    // list doesn't reshuffle on every write. A doc not yet confirmed by the server has a null
    // createdAt; treat it as "now" so it sorts last instead of jumping around.
    rows.sort((a, b) => (a.createdAt?.toMillis() ?? Date.now()) - (b.createdAt?.toMillis() ?? Date.now()));
    callback(rows);
  }, onError);
}

// Removes a participant completely (functions/removeParticipant.js) - their records, photos,
// device sessions and personal links - and frees their place. For an invitation nobody used yet,
// only the invitation is deleted.
export async function removeParticipantCode(code, experienceId, participantId) {
  if (!firebaseConfigured) return;
  await httpsCallable(functions, "removeParticipant")({ experienceId, code, ...(participantId ? { participantId } : {}) });
}

export async function joinExperienceByPersonalCode(pcode, termsVersion=null) {
  return resolveParticipant({ action: "personal", code: pcode, ...(termsVersion ? { termsVersion, termsRead: true } : {}) });
}

export function subscribeParticipants(experienceId, callback) {
  if (!firebaseConfigured || !experienceId) return () => {};
  return onSnapshot(collection(db, "experiences", experienceId, "participants"), snap => {
    callback(snap.docs.map(d => ({ id:d.id, ...d.data() })));
  });
}

export function subscribeEvents(experienceId, callback) {
  if (!firebaseConfigured || !experienceId) return () => {};
  const q = query(collection(db, "experiences", experienceId, "events"), orderBy("createdAt","desc"), limit(8));
  return onSnapshot(q, snap => {
    callback(snap.docs.map(d => ({ id:d.id, ...d.data() })));
  });
}

export function subscribeMyProgress(experienceId, uid, callback) {
  if (!firebaseConfigured || !experienceId || !uid) return () => {};
  return onSnapshot(doc(db,"experiences",experienceId,"progress",uid), snap =>
    callback(snap.exists()?snap.data():{uid,completedMissionIds:[],currentMissionIndex:0,points:0}));
}
export function subscribeAllProgress(experienceId, callback, familyId=null) {
  if (!firebaseConfigured || !experienceId) return () => {};
  return onSnapshot(familyId?query(collection(db,"experiences",experienceId,"progress"),where("familyId","==",familyId)):collection(db,"experiences",experienceId,"progress"), snap =>
    callback(snap.docs.map(d=>({uid:d.id,...d.data()}))));
}
export async function initializeProgress(experienceId,uid){
  if(!firebaseConfigured)return;
  const identity=await participantUser(experienceId);
  const r=doc(db,"experiences",experienceId,"progress",uid);
  await runTransaction(db,async tx=>{const s=await tx.get(r),exp=await tx.get(doc(db,"experiences",experienceId));if(!s.exists())tx.set(r,{...(identity.familyId?{familyId:identity.familyId}:{}),...journeyProgress.normalizeProgress({uid,points:0},exp.data()?.flow||[]),updatedAt:serverTimestamp()})});
}
export async function skipMissionForParticipant(experienceId, targetUid, flowLength) {
  if (!firebaseConfigured) return;
  const r = doc(db, "experiences", experienceId, "progress", targetUid);
  let old={};
  await runTransaction(db,async tx=>{const s=await tx.get(r),exp=await tx.get(doc(db,"experiences",experienceId)),flow=exp.data()?.flow||[];old=s.exists()?s.data():{};const p=journeyProgress.normalizeProgress(old,flow);if(p.currentMissionId)tx.set(r,{...journeyProgress.advanceProgress(p,flow,p.currentMissionId,{skip:true}),updatedAt:serverTimestamp()},{merge:true})});
  await addDoc(collection(db, "experiences", experienceId, "events"), {
    type:"organizer_skip", text:`⏭ Organizer skipped a mission for ${old.participantName||"a participant"}`,
    uid:targetUid, createdAt:serverTimestamp(),
  });
}

export async function awardBonusPoints(experienceId, targetUid, amount) {
  if (!firebaseConfigured) return;
  const r = doc(db, "experiences", experienceId, "progress", targetUid);
  const s = await getDoc(r);
  const old = s.exists() ? s.data() : { completedMissionIds:[], currentMissionIndex:0, points:0 };
  await setDoc(r, { ...old, points:(old.points||0)+amount, updatedAt:serverTimestamp() }, { merge:true });
  await addDoc(collection(db, "experiences", experienceId, "events"), {
    type:"organizer_bonus", text:`🎁 Organizer awarded +${amount} bonus points to ${old.participantName||"a participant"}`,
    uid:targetUid, createdAt:serverTimestamp(),
  });
}

export function subscribeAnswers(experienceId, callback, familyId=null) {
  if (!firebaseConfigured || !experienceId) return () => {};
  const q = familyId?query(collection(db,"experiences",experienceId,"answers"),where("familyId","==",familyId)):query(collection(db, "experiences", experienceId, "answers"), orderBy("createdAt", "desc"));
  return onSnapshot(q, snap => callback(snap.docs.map(d => ({ id:d.id, ...d.data() }))));
}

export async function saveMissionAnswer(experienceId, mission, text, participantName="Participant") {
  if (!firebaseConfigured) return;
  const user = await participantUser(experienceId);
  await addDoc(collection(db, "experiences", experienceId, "answers"), {
    uid:user.uid, ...(user.familyId?{familyId:user.familyId}:{}), participantName, missionId:mission?.id||"", missionTitle:mission?.title||"Mission",
    text, createdAt:serverTimestamp(),
  });
  await addDoc(collection(db, "experiences", experienceId, "events"), {
    type:"answer", text:`📝 ${participantName} shared a memory for ${mission?.title||"a mission"}`,
    uid:user.uid, missionId:mission?.id||"", createdAt:serverTimestamp(),
  });
}

export function subscribeLocationVotes(experienceId, callback) {
  if (!firebaseConfigured || !experienceId) return () => {};
  return onSnapshot(collection(db, "experiences", experienceId, "locationVotes"), snap => callback(snap.docs.map(d => ({ id:d.id, ...d.data() }))));
}

// One doc per participant PER mission (not just per participant) - an experience can have
// several poll-style missions (a hotel poll per destination, an attractions poll...), and each
// needs its own vote record so voting on one doesn't overwrite a participant's vote on another.
// optionIds is always an array - a single-choice poll (hotel) sends one id, a multi-select poll
// (attractions) sends however many the participant picked.
// customOption carries a participant-written suggestion ({id,name,why}) that isn't in the
// mission's preset options - passed on every vote that references it (not just the first) so
// its name stays recoverable even if the original suggester later changes their own vote.
export async function castLocationVote(experienceId, missionId, optionIds, participantName="Participant", customOption=null) {
  if (!firebaseConfigured) return;
  const user = await participantUser(experienceId);
  const data = {
    uid: user.uid, missionId, optionIds: Array.isArray(optionIds) ? optionIds : [optionIds], participantName, updatedAt: serverTimestamp(),
  };
  if (customOption) data.customOption = customOption;
  await setDoc(doc(db, "experiences", experienceId, "locationVotes", `${user.uid}_${missionId}`), data);
}

export function subscribeMessages(experienceId, callback) {
  if (!firebaseConfigured || !experienceId) return () => {};
  const q = query(collection(db, "experiences", experienceId, "messages"), orderBy("createdAt", "desc"));
  return onSnapshot(q, snap => callback(snap.docs.map(d => ({ id:d.id, ...d.data() }))));
}

export async function sendOrganizerMessage(experienceId, text) {
  if (!firebaseConfigured || !experienceId || !text.trim()) return;
  const user = await ensureUser();
  await addDoc(collection(db, "experiences", experienceId, "messages"), {
    text: text.trim(), fromUid:user.uid, createdAt:serverTimestamp(),
  });
}

export async function completeJourneyMission(experienceId,mission,index,name="Participant",nextIndex=null){
  const user=await participantUser(experienceId), r=doc(db,"experiences",experienceId,"progress",user.uid);
  const next=await runTransaction(db,async tx=>{
    const s=await tx.get(r),exp=await tx.get(doc(db,"experiences",experienceId)),flow=familyJourney.familyFlow(exp.data(),s.data()?.familyId||user.familyId);
    if(exp.data()?.paused)throw new Error("החוויה מושהית כרגע.");
    const old=s.exists()?s.data():{};
    const branchTarget=nextIndex&&typeof nextIndex==="object"?nextIndex.nextMissionId:Number.isFinite(nextIndex)?flow[nextIndex]?.id||null:undefined;
    const next={...journeyProgress.advanceProgress(old,flow,mission.id,{branchTarget,awardedPoints:mission.points}),uid:user.uid,participantName:name,updatedAt:serverTimestamp()};
    tx.set(r,next,{merge:true});return next;
  });
  await addDoc(collection(db,"experiences",experienceId,"events"),{type:"journey_progress",text:`🚀 ${name} completed ${mission.title}`,uid:user.uid,missionId:mission.id,createdAt:serverTimestamp()});
  return next;
}

// Reports (functions/reportContent.js): anyone in the experience reports a photo, an answer or a
// participant; the organizer handles their experience's reports and master sees every open one.
export async function reportContentRemote({experienceId,targetType,targetId,reason,note=""}) {
  if (!firebaseConfigured) return;
  await ensureUser();
  await httpsCallable(functions, "reportContent")({ experienceId, targetType, targetId, reason, note });
}
export function subscribeExperienceReports(experienceId, ownerUid, callback) {
  if (!firebaseConfigured || !experienceId || !ownerUid) return () => {};
  return onSnapshot(query(collection(db, "reports"), where("experienceId", "==", experienceId), where("ownerUid", "==", ownerUid), where("status", "==", "open")),
    snap => callback(snap.docs.map(d => ({ id: d.id, ...d.data() }))), () => callback([]));
}
export function subscribeOpenReports(callback) {
  if (!firebaseConfigured) return () => {};
  return onSnapshot(query(collection(db, "reports"), where("status", "==", "open"), limit(200)),
    snap => callback(snap.docs.map(d => ({ id: d.id, ...d.data() }))), () => callback([]));
}
export async function removeAnswer(experienceId, answerId) {
  if (!firebaseConfigured) return;
  await deleteDoc(doc(db, "experiences", experienceId, "answers", answerId));
}
export async function resolveReport(reportId) {
  if (!firebaseConfigured) return;
  await updateDoc(doc(db, "reports", reportId), { status: "resolved", resolvedAt: serverTimestamp() });
}

// The participant skips their current mission (no points). Any mission can be skipped - a photo
// mission, a location checkpoint - so nobody has to upload or share a location to go on.
export async function skipJourneyMission(experienceId,mission,name="Participant"){
  const user=await participantUser(experienceId), r=doc(db,"experiences",experienceId,"progress",user.uid);
  const next=await runTransaction(db,async tx=>{
    const s=await tx.get(r),exp=await tx.get(doc(db,"experiences",experienceId)),flow=familyJourney.familyFlow(exp.data(),s.data()?.familyId||user.familyId);
    if(exp.data()?.paused)throw new Error("החוויה מושהית כרגע.");
    const next={...journeyProgress.advanceProgress(s.exists()?s.data():{},flow,mission.id,{skip:true}),uid:user.uid,participantName:name,updatedAt:serverTimestamp()};
    tx.set(r,next,{merge:true});return next;
  });
  await addDoc(collection(db,"experiences",experienceId,"events"),{type:"journey_skip",text:`⏭ ${name} skipped ${mission.title}`,uid:user.uid,missionId:mission.id,createdAt:serverTimestamp()});
  return next;
}

export async function translateExperienceRemote(experienceId, targetLang) {
  if (!firebaseConfigured || !experienceId || !targetLang) return null;
  const call = httpsCallable(functions, "translateExperience");
  const result = await call({ experienceId, targetLang });
  return result.data;
}

export function subscribeSiteAsset(key, callback) {
  if (!firebaseConfigured || !key) return () => {};
  return onSnapshot(doc(db, "siteAssets", key), snap => {
    callback(snap.exists() ? snap.data().url : null);
  }, () => callback(null));
}

export async function generateBrandImageRemote(key, context) {
  if (!firebaseConfigured) return null;
  const call = httpsCallable(functions, "generateBrandImage");
  const result = await call(context ? { key, context } : { key });
  return result.data?.url || null;
}

// Starts a Stripe Checkout session for one experience and returns the hosted payment page URL
// to redirect to - the actual price (participant count * price per participant) is computed
// server-side (functions/payments.js), never trusted from the client.
export async function createCheckoutSessionRemote(experienceId, successUrl, cancelUrl) {
  if (!firebaseConfigured) return null;
  const call = httpsCallable(functions, "createCheckoutSession");
  const result = await call({ experienceId, successUrl, cancelUrl });
  return result.data;
}

export function subscribeFamilyInvites(id,callback){if(!firebaseConfigured||!id)return()=>{};return onSnapshot(collection(db,"experiences",id,"familyInvites"),s=>callback(s.docs.map(d=>({id:d.id,...d.data()}))))}
export function subscribeFamilyBook(id,familyId,callback){return onSnapshot(doc(db,"experiences",id,"familyBooks",familyId),s=>callback(s.data()||{}))}
export async function saveFamilyBook(id,familyId,patch){await setDoc(doc(db,"experiences",id,"familyBooks",familyId),patch,{merge:true})}

export async function updateFamilyMission(experienceId,familyId,original,edited){
 const ref=doc(db,"experiences",experienceId);
 await runTransaction(db,async tx=>{
  const exp=(await tx.get(ref)).data();
  if(!exp?.families?.some(f=>f.id===familyId))throw new Error("Family not found");
  const current=familyJourney.familyFlow(exp,familyId).find(m=>m.id===original.id);
  const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,k)=>(o[k]=x[k],o),{}):x);
  if(!current||canonical(current)!==canonical(original))throw new Error("המשימה השתנתה. פתחו אותה מחדש.");
  tx.update(ref,{familyMissionOverrides:{...exp.familyMissionOverrides,[familyId]:{...exp.familyMissionOverrides?.[familyId],[original.id]:{...edited,id:original.id,summary:""}}},updatedAt:serverTimestamp()});
 });
}

export async function restoreFamilyMission(experienceId,familyId,missionId){
 const ref=doc(db,"experiences",experienceId);
 await runTransaction(db,async tx=>{
  const exp=(await tx.get(ref)).data();
  const overrides={...exp.familyMissionOverrides?.[familyId]};
  delete overrides[missionId];
  tx.update(ref,{familyMissionOverrides:{...exp.familyMissionOverrides,[familyId]:overrides},updatedAt:serverTimestamp()});
 });
}
