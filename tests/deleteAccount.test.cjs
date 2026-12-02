const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code}}
// In-memory Firestore/Storage/Auth: two experiences owned by "owner", one by someone else.
function world(){
 const docs={'experiences/a':{ownerUid:'owner'},'experiences/b':{ownerUid:'owner'},'experiences/c':{ownerUid:'other'},
  'publicExperiences/JA':{experienceId:'a'},'publicExperiences/FA1':{experienceId:'a',familyId:'f1'},'publicExperiences/JC':{experienceId:'c'},
  'participantCodes/P1':{experienceId:'b'},'participantCodes/P2':{experienceId:'c'}};
 const files=['experiences/a/media/u/1.jpg','experiences/a/families/f1/media/u/2.jpg','experiences/b/artwork/x.png','experiences/c/media/u/3.jpg','experiences/ab/media/u/4.jpg'];
 const recursive=[],deletedUsers=[];
 const ref=path=>({path,id:path.split('/').pop(),get:async()=>({exists:path in docs,data:()=>docs[path]}),delete:async()=>{delete docs[path]}});
 const db={
  collection:col=>({where:(k,op,v)=>({get:async()=>({docs:Object.keys(docs).filter(p=>p.split('/').length===2&&p.startsWith(col+'/')&&docs[p][k]===v).map(p=>({...ref(p),ref:ref(p),data:()=>docs[p]}))})}),doc:id=>ref(`${col}/${id}`)}),
  batch:()=>{const ops=[];return{delete:r=>ops.push(r),commit:async()=>ops.forEach(r=>delete docs[r.path])}},
  recursiveDelete:async r=>{recursive.push(r.path);for(const p of Object.keys(docs))if(p===r.path||p.startsWith(r.path+'/'))delete docs[p]}
 };
 const bucket={getFiles:async({prefix})=>[files.filter(f=>f.startsWith(prefix))],deleteFiles:async({prefix})=>{for(let i=files.length-1;i>=0;i--)if(files[i].startsWith(prefix))files.splice(i,1)}};
 const admin={firestore:()=>db,storage:()=>({bucket:()=>bucket}),auth:()=>({deleteUser:async uid=>{deletedUsers.push(uid)}})};
 return {docs,files,recursive,deletedUsers,admin};
}
const load=admin=>{const mod={exports:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../functions/deleteAccount'),'utf8'),{module:mod,require:n=>n==='firebase-functions/v2/https'?{onCall:(o,fn)=>fn,HttpsError}:require(n)});return mod.exports(admin)};
(async()=>{
 let w=world(),handler=load(w.admin);
 await assert.rejects(handler({data:{confirm:'DELETE'}}),e=>e.code==='unauthenticated');
 await assert.rejects(handler({auth:{uid:'owner'},data:{}}),e=>e.code==='invalid-argument');
 assert.equal(w.deletedUsers.length,0);assert.ok('experiences/a' in w.docs,'nothing deleted without explicit confirmation');
 const result=await handler({auth:{uid:'owner'},data:{confirm:'DELETE'}});
 assert.deepEqual({...result},{deleted:true,experiences:2,files:3});
 assert.deepEqual(w.recursive.sort(),['experiences/a','experiences/b']);
 assert.deepEqual(Object.keys(w.docs).sort(),['experiences/c','participantCodes/P2','publicExperiences/JC'],'only the other organizer\'s data remains');
 assert.deepEqual(w.files.sort(),['experiences/ab/media/u/4.jpg','experiences/c/media/u/3.jpg'],'storage prefix ends at the experience id');
 assert.deepEqual(w.deletedUsers,['owner']);
 // A participant who owns nothing: only the sign-in account goes.
 w=world();await load(w.admin)({auth:{uid:'guest'},data:{confirm:'DELETE'}});assert.equal(Object.keys(w.docs).length,8);assert.deepEqual(w.deletedUsers,['guest']);
 console.log('deleteAccount: confirmation required; owned trips, their files, join and personal codes and the account deleted; others untouched');
})().catch(e=>{console.error(e);process.exit(1)});
