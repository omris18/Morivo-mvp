const {onCall,HttpsError}=require('firebase-functions/v2/https');
const { ALLOWED_ORIGINS } = require("./origins");
const {canManageExperience}=require('./masterAccess');
const {removeExperience}=require('./removeExperience');
// Deleting a trip from the dashboard. Done on the server so nothing is left behind: the browser
// may not delete participant sessions, invitations or translations, and used to leave them.
module.exports=admin=>onCall({cors: ALLOWED_ORIGINS,timeoutSeconds:300,memory:'512MiB'},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','Sign in first.');
 const id=request.data?.experienceId;
 if(typeof id!=='string'||!id||id.includes('/'))throw new HttpsError('invalid-argument','Invalid experience.');
 const snap=await admin.firestore().collection('experiences').doc(id).get();
 if(!snap.exists)return {deleted:true,files:0};
 if(!canManageExperience(request.auth,snap.data()))throw new HttpsError('permission-denied','Only the organizer can delete this experience.');
 const files=await removeExperience(admin,id);
 return {deleted:true,files};
});
