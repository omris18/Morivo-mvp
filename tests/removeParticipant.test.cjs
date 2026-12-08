// removeParticipant: the organizer removes a participant completely - records, device sessions,
// links, content and files - and their place is freed; strangers can't remove anyone.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code}}
const records=new Map(),deletedFiles=[],deletedPrefixes=[];
const ref=path=>({path,id:path.split('/').at(-1),get:async()=>snap(path),update:async d=>records.set(path,{...records.get(path),...d})});
const snap=path=>({ref:ref(path),id:path.split('/').at(-1),exists:records.has(path),data:()=>records.get(path)});
const children=path=>[...records.keys()].filter(k=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1);
const query=(path,filters=[])=>({where:(f,op,v)=>query(path,[...filters,[f,v]]),select:()=>query(path,filters),
 get:async()=>{const docs=children(path).filter(k=>filters.every(([f,v])=>records.get(k)?.[f]===v)).map(snap);return{docs,size:docs.length}}});
const db={doc:ref,collection:p=>query(p),batch:()=>{const ops=[];return{delete:r=>ops.push(r.path),commit:async()=>ops.forEach(p=>records.delete(p))}}};
const admin={firestore:()=>db,storage:()=>({bucket:()=>({file:p=>({delete:async()=>deletedFiles.push(p)}),deleteFiles:async({prefix})=>deletedPrefixes.push(prefix)})})};
const mod={exports:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../functions/removeParticipant'),'utf8'),{module:mod,Promise,Map,Set,require:n=>n==='firebase-functions/v2/https'?{onCall:(o,fn)=>fn,HttpsError}:require('../functions/'+n.replace('./',''))});
const remove=mod.exports.handler(admin);
const E='experiences/t';
records.set(E,{ownerUid:'owner',seatsUsed:2});
records.set(`${E}/participants/p1`,{name:'Dana'});records.set(`${E}/participants/p2`,{name:'Ori'});
records.set(`${E}/progress/p1`,{points:100});
records.set(`${E}/participantSessions/deviceA`,{participantId:'p1'});records.set(`${E}/participantSessions/deviceB`,{participantId:'p1'});records.set(`${E}/participantSessions/deviceC`,{participantId:'p2'});
records.set('participantCodes/CODE1',{experienceId:'t',participantId:'p1'});records.set('participantCodes/NFC1',{experienceId:'t',participantId:'p1'});records.set('participantCodes/CODE2',{experienceId:'t',participantId:'p2'});records.set('participantCodes/OPEN',{experienceId:'t'});
records.set(`${E}/media/m1`,{uid:'p1',storagePath:`${E}/media/deviceA/1.jpg`});records.set(`${E}/media/m2`,{uid:'p2',storagePath:`${E}/media/deviceC/2.jpg`});
records.set(`${E}/answers/a1`,{uid:'p1'});records.set(`${E}/locationVotes/p1_x`,{uid:'p1'});records.set(`${E}/events/e1`,{uid:'p1'});records.set(`${E}/events/e2`,{uid:'p2'});
(async()=>{
 await assert.rejects(remove({data:{experienceId:'t',code:'CODE1'}}),e=>e.code==='unauthenticated');
 await assert.rejects(remove({auth:{uid:'stranger',token:{}},data:{experienceId:'t',code:'CODE1'}}),e=>e.code==='permission-denied');
 records.set('experiences/other',{ownerUid:'owner'});
 await assert.rejects(remove({auth:{uid:'owner',token:{}},data:{experienceId:'other',code:'CODE1'}}),e=>e.code==='permission-denied');
 const r=await remove({auth:{uid:'owner',token:{}},data:{experienceId:'t',code:'CODE1'}});
 assert.equal(r.removed,1);assert.equal(r.devices,2);
 for(const k of [`${E}/participants/p1`,`${E}/progress/p1`,`${E}/participantSessions/deviceA`,`${E}/participantSessions/deviceB`,'participantCodes/CODE1','participantCodes/NFC1',`${E}/media/m1`,`${E}/answers/a1`,`${E}/locationVotes/p1_x`,`${E}/events/e1`])assert(!records.has(k),'left behind: '+k);
 for(const k of [`${E}/participants/p2`,`${E}/participantSessions/deviceC`,'participantCodes/CODE2','participantCodes/OPEN',`${E}/media/m2`,`${E}/events/e2`])assert(records.has(k),'removed by mistake: '+k);
 assert.deepEqual(deletedFiles,[`${E}/media/deviceA/1.jpg`]);
 assert(deletedPrefixes.includes(`${E}/media/deviceA/`)&&deletedPrefixes.includes(`${E}/media/deviceB/`));
 assert.equal(records.get(E).seatsUsed,1,'the place is freed');
 const open=await remove({auth:{uid:'owner',token:{}},data:{experienceId:'t',code:'OPEN'}});
 assert.equal(open.removed,0);assert(!records.has('participantCodes/OPEN'));
 console.log('removeParticipant: organizer-only, removes records, sessions, links, content and files, frees the place, keeps everyone else');
})().catch(e=>{console.error(e);process.exit(1)});
