const {onCall,HttpsError}=require('firebase-functions/v2/https');
// In-app account deletion (App Store 5.1.1(v), Google Play account-deletion policy, privacy law).
// Deletes, for the signed-in user: every experience they own - its subcollections (progress,
// media, answers, family books, messages...), every Storage file under it, its public join
// code and its personal participant codes - and then the sign-in account itself.
// Photos and words this user added to someone else's trip stay in that organizer's book;
// the organizer can remove them (privacy policy says so).
module.exports=admin=>onCall({cors:true,timeoutSeconds:300,memory:'512MiB'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in first.');
 if(request.data?.confirm!=='DELETE')throw new HttpsError('invalid-argument','Confirmation missing.');
 const uid=request.auth.uid,db=admin.firestore(),bucket=admin.storage().bucket();
 const owned=await db.collection('experiences').where('ownerUid','==',uid).get();
 let experiences=0,files=0;
 for(const doc of owned.docs){
  const id=doc.id;
  // Join codes (the shared one and one per family) and personal participant codes.
  for(const col of ['publicExperiences','participantCodes']){
   const codes=await db.collection(col).where('experienceId','==',id).get();
   for(let i=0;i<codes.docs.length;i+=400){const batch=db.batch();codes.docs.slice(i,i+400).forEach(c=>batch.delete(c.ref));await batch.commit()}
  }
  const [stored]=await bucket.getFiles({prefix:`experiences/${id}/`});
  files+=stored.length;
  await bucket.deleteFiles({prefix:`experiences/${id}/`,force:true});
  await db.recursiveDelete(doc.ref);
  experiences++;
 }
 await admin.auth().deleteUser(uid).catch(e=>{if(e?.code!=='auth/user-not-found')throw e});
 return {deleted:true,experiences,files};
});
