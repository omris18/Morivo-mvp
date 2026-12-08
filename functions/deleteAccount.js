const {onCall,HttpsError}=require('firebase-functions/v2/https');
const { ALLOWED_ORIGINS } = require("./origins");
const {removeExperience}=require('./removeExperience');
// In-app account deletion (App Store 5.1.1(v), Google Play account-deletion policy, privacy law).
// Deletes, for the signed-in user: every experience they own - its subcollections (progress,
// media, answers, family books, messages...), every Storage file under it, its public join
// code and its personal participant codes - and then the sign-in account itself.
// Photos and words this user added to someone else's trip stay in that organizer's book;
// the organizer can remove them (privacy policy says so).
module.exports=admin=>onCall({cors: ALLOWED_ORIGINS,timeoutSeconds:300,memory:'512MiB'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in first.');
 if(request.data?.confirm!=='DELETE')throw new HttpsError('invalid-argument','Confirmation missing.');
 const uid=request.auth.uid,db=admin.firestore();
 const owned=await db.collection('experiences').where('ownerUid','==',uid).get();
 let experiences=0,files=0;
 for(const doc of owned.docs){files+=await removeExperience(admin,doc.id);experiences++}
 await admin.auth().deleteUser(uid).catch(e=>{if(e?.code!=='auth/user-not-found')throw e});
 return {deleted:true,experiences,files};
});
