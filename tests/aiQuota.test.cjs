const assert=require('node:assert/strict');
const {consumeAiQuota,LIMITS}=require('../functions/aiQuota');
function makeAdmin(){
 const docs={};
 const db={collection:name=>({doc:id=>({path:`${name}/${id}`})}),
  runTransaction:async fn=>fn({get:async r=>({data:()=>docs[r.path]}),set:(r,p)=>{docs[r.path]={...docs[r.path],...p}}})};
 return {admin:{firestore:()=>db},docs};
}
const signedIn=uid=>({uid,token:{firebase:{sign_in_provider:'password'}}});
const anonymous=uid=>({uid,token:{firebase:{sign_in_provider:'anonymous'}}});
(async()=>{
 const day=new Date().toISOString().slice(0,10);
 let {admin,docs}=makeAdmin();
 // Organizing needs an account: an anonymous caller can't plan, create, revise, write the story
 // or make pictures at all - refused before anything is counted, with a sign-in message.
 for(const kind of ['plan','generate','revise','story','image']){
  assert.equal(LIMITS[kind].anonymous,0);
  await assert.rejects(consumeAiQuota(admin,anonymous('a1'),kind,'en'),e=>e.code==='permission-denied'&&/account/.test(e.message));
 }
 await assert.rejects(consumeAiQuota(admin,anonymous('a1'),'generate','he'),e=>/להתחבר/.test(e.message));
 assert.equal(docs[`aiUsage/${day}_a1`],undefined); assert.equal(docs[`aiUsage/${day}_global`],undefined);
 // Participants (anonymous) may translate, up to their small allowance, then a clear message.
 for(let i=0;i<LIMITS.translate.anonymous;i++)await consumeAiQuota(admin,anonymous('a1'),'translate','en');
 await assert.rejects(consumeAiQuota(admin,anonymous('a1'),'translate','en'),e=>e.code==='resource-exhausted'&&/Sign in/.test(e.message));
 assert.equal(docs[`aiUsage/${day}_a1`].translate,LIMITS.translate.anonymous);
 // A different person is unaffected, and a real account gets the larger allowance.
 await consumeAiQuota(admin,anonymous('a2'),'translate','en');
 for(let i=0;i<LIMITS.generate.user;i++)await consumeAiQuota(admin,signedIn('u1'),'generate','en');
 await assert.rejects(consumeAiQuota(admin,signedIn('u1'),'generate','en'),e=>e.code==='resource-exhausted'&&!/Sign in/.test(e.message));
 // The global cap stops everyone, however many separate accounts are used.
 ({admin,docs}=makeAdmin());
 docs[`aiUsage/${day}_global`]={generate:LIMITS.generate.global};
 await assert.rejects(consumeAiQuota(admin,signedIn('fresh'),'generate','en'),e=>e.code==='resource-exhausted'&&/capacity/.test(e.message));
 assert.equal(docs[`aiUsage/${day}_fresh`],undefined);
 // Master is never limited; an unknown kind is a programming error, not a silent pass.
 await consumeAiQuota(admin,{uid:'m',token:{email:'omris18@gmail.com',email_verified:true}},'generate','en');
 await assert.rejects(consumeAiQuota(admin,signedIn('u2'),'nonsense','en'),/Unknown AI quota kind/);
 console.log('aiQuota: organizer AI needs an account; per-user, anonymous (translation) and global daily caps enforced; refused calls are not counted');
})().catch(e=>{console.error(e);process.exit(1)});
