const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code}}
const mod={exports:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../functions/participantIdentity'),'utf8'),{module:mod,require:n=>n==='firebase-functions/v2/https'?{onCall:(o,fn)=>fn,HttpsError}:n==='node:crypto'?require(n):require('../functions/'+n.replace('./',''))});
let serial=0;
const records=new Map();
const ref=path=>({path,id:path.split('/').at(-1)});
const collection=path=>({path,doc:id=>ref(path+'/'+(id||`p${++serial}`)),where:(field,op,value)=>({path,field,value}),select:()=>({path,all:true})});
const children=path=>[...records.keys()].filter(k=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1);
const snapshot=r=>({...r,exists:records.has(r.path),data:()=>records.get(r.path)});
const db={doc:ref,collection,runTransaction:async fn=>{
 const pending=[];
 const tx={get:async r=>{assert.equal(pending.length,0,'Reads must precede writes');if(r.all){const docs=children(r.path).map(k=>snapshot(ref(k)));return{docs,size:docs.length}}return r.field?{docs:[...records].filter(([k,v])=>k.startsWith(r.path+'/')&&k.split('/').length===r.path.split('/').length+1&&v[r.field]===r.value).map(([k])=>snapshot(ref(k)))}:snapshot(r)},
 create:(r,d)=>{assert(!records.has(r.path),'Must not overwrite');pending.push(()=>records.set(r.path,d))},
 set:(r,d,o)=>pending.push(()=>records.set(r.path,o?.merge?{...records.get(r.path),...d}:d)),
 update:(r,d)=>pending.push(()=>records.set(r.path,{...records.get(r.path),...d}))};
 const result=await fn(tx);pending.forEach(f=>f());return result;
}};
const admin={firestore:()=>db};admin.firestore.FieldValue={serverTimestamp:()=>123};
const {TERMS_VERSION}=require('../functions/termsVersion');
// Every join carries the accepted terms version (the required checkbox in the app).
const call=mod.exports(admin),request=(uid,data,withTerms=true)=>call({auth:{uid},data:{...(withTerms&&data.action!=='create'?{termsVersion:TERMS_VERSION}:{}),...data}});
const exp='trip';records.set('experiences/trip',{ownerUid:'owner',status:'live',joinCode:'JOIN1234'});records.set('publicExperiences/JOIN1234',{experienceId:exp});
const join=(uid,name)=>request(uid,{action:'join',code:'JOIN1234',name});
const personal=(uid,code)=>request(uid,{action:'personal',code});
const create=(name,participantId)=>request('owner',{action:'create',experienceId:exp,name,participantId});
(async()=>{
 await assert.rejects(call({data:{}}),e=>e.code==='unauthenticated');
 await assert.rejects(request('intruder',{action:'create',experienceId:exp,name:'x'}),e=>e.code==='permission-denied');
 // No terms accepted, or an old version: no joining.
 await assert.rejects(request('no-terms',{action:'join',code:'JOIN1234',name:'X'},false),e=>e.code==='failed-precondition'&&e.message==='TERMS_REQUIRED');
 await assert.rejects(request('old-terms',{action:'join',code:'JOIN1234',name:'X',termsVersion:'2020-01-01'},false),e=>e.code==='failed-precondition');
 assert.equal(records.has('termsAcceptances/no-terms'),false);
 assert.equal((await join('new-browser')).needsName,true);
 const first=await join('browser-a','Dana');
 // The acceptance is recorded with the join: version, context and experience, once per version.
 assert.equal(records.get('termsAcceptances/browser-a').version,TERMS_VERSION);assert.equal(records.get('termsAcceptances/browser-a').context,'join');assert.equal(records.get('termsAcceptances/browser-a').experienceId,'trip');
 const histories=()=>[...records.keys()].filter(k=>k.startsWith('termsAcceptances/browser-a/history/')).length;assert.equal(histories(),1);assert.equal(first.name,'Dana');assert.match(first.personalCode,/^[A-F0-9]{32}$/);
 records.set(`experiences/trip/progress/${first.uid}`,{points:200,completedMissionIds:['m1'],currentMissionIndex:1});
 const reload=await join('browser-a');assert.equal(histories(),1);assert.equal(reload.uid,first.uid);assert.equal(reload.personalCode,first.personalCode);
 const typo=await join('browser-a','Danaa');assert.equal(typo.name,'Dana');assert.equal(typo.uid,first.uid);
 const otherDevice=await personal('browser-b',first.personalCode);assert.equal(otherDevice.uid,first.uid);assert.equal(records.get(`experiences/trip/progress/${first.uid}`).points,200);
 assert.equal((await create('Dana',first.uid)).code,first.personalCode);
 const planned=await create('  Ori  ');assert.equal((await create('Ori')).code,planned.code);
 const ori=await join('browser-c','Ori');assert.equal(ori.personalCode,planned.code);assert.equal((await personal('browser-d',planned.code)).uid,ori.uid);
 const switchIdentity=await personal('browser-a',planned.code);assert.equal(switchIdentity.uid,ori.uid);assert.equal(records.get(`experiences/trip/participants/${first.uid}`).name,'Dana');assert.equal((await personal('browser-a',first.personalCode)).uid,first.uid);
 const sameName=await join('browser-e','Dana');assert.notEqual(sameName.uid,first.uid);assert.equal((await create('Dana',sameName.uid)).code,sameName.personalCode);
 records.set('experiences/trip/participants/legacy',{uid:'legacy',name:'Legacy',points:50,joinedAt:1});records.set('experiences/trip/progress/legacy',{points:500});
 const legacyInvite=await create('Legacy');const legacy=await join('legacy');assert.equal(legacy.uid,'legacy');assert.equal(legacy.personalCode,legacyInvite.code);assert.equal(records.get('experiences/trip/participants/legacy').points,50);assert.equal(records.get('experiences/trip/progress/legacy').points,500);
 records.set('participantCodes/OLDTAG12',{experienceId:exp,ownerUid:'owner',name:'Old Name'});records.set('experiences/trip/participants/old-device',{uid:'old-device',name:'Old Name'});
 assert.equal((await personal('new-device','OLDTAG12')).uid,'old-device');
 await assert.rejects(personal('new-device','MISSING12'),e=>e.code==='not-found');
 const eventCount=[...records.keys()].filter(k=>k.includes('/events/')).length;await personal('browser-b',first.personalCode);assert.equal([...records.keys()].filter(k=>k.includes('/events/')).length,eventCount);
 assert(!('personalCode' in records.get(`experiences/trip/participants/${first.uid}`)),'Bearer codes must not appear in shared participant records');
 records.set('experiences/familytrip',{ownerUid:'owner',status:'live',families:[{id:'a',name:'Alpha'},{id:'b',name:'Beta'}]});
 records.set('publicExperiences/GROUP123',{experienceId:'familytrip'});
 records.set('familyCodes/FAMILY_A',{experienceId:'familytrip',familyId:'a'});
 records.set('familyCodes/FAMILY_B',{experienceId:'familytrip',familyId:'b'});
 const familyJoin=(uid,code,name)=>request(uid,{action:'join',code,name});
 assert.equal((await familyJoin('fa1','FAMILY_A')).familyName,'Alpha');
 const a1=await familyJoin('fa1','FAMILY_A','Dana'),a2=await familyJoin('fa2','FAMILY_A','Dana'),b1=await familyJoin('fb1','FAMILY_B','Dana');
 assert.notEqual(a1.uid,a2.uid);assert.notEqual(a1.uid,b1.uid);
 assert.equal(records.get(`experiences/familytrip/participantSessions/fa1`).familyId,'a');
 assert.equal(records.get(`experiences/familytrip/participants/${b1.uid}`).familyId,'b');
 assert.equal((await personal('fa3',a1.personalCode)).familyId,'a');
 assert.equal((await familyJoin('fa1','FAMILY_A')).uid,a1.uid);
 await assert.rejects(familyJoin('fa1','FAMILY_B','Wrong'),e=>e.code==='permission-denied');
 await assert.rejects(familyJoin('fresh','GROUP123','No family'),e=>e.code==='failed-precondition');
 // Paid places: the server stops joins at the tier paid for, whatever the client does.
 records.set('experiences/small',{ownerUid:'owner',status:'live',joinCode:'SMALL123',paid:true,paidMaxParticipants:2,adultsCount:40});
 records.set('publicExperiences/SMALL123',{experienceId:'small'});
 const smallJoin=(uid,name)=>request(uid,{action:'join',code:'SMALL123',name});
 const reserved=await request('owner',{action:'create',experienceId:'small',name:'Ori'});
 const s1=await smallJoin('s1','Avi');assert.equal(records.get('experiences/small').seatsUsed,1);
 await assert.rejects(smallJoin('s2','Bat'),e=>e.code==='resource-exhausted','an unused invitation keeps its place');
 await assert.rejects(request('owner',{action:'create',experienceId:'small',name:'Extra'}),e=>e.code==='resource-exhausted','the organizer cannot add invitations past the limit');
 const oriJoin=await smallJoin('s3','Ori');assert.equal(oriJoin.personalCode,reserved.code);assert.equal(records.get('experiences/small').seatsUsed,2);
 assert.equal((await smallJoin('s1')).uid,s1.uid,'people who joined can always come back');
 assert.equal((await personal('s1-phone',s1.personalCode)).uid,s1.uid,'and on another device');
 await assert.rejects(smallJoin('s4','Gil'),e=>e.code==='resource-exhausted','the experience is full');
 records.delete(`experiences/small/participants/${s1.uid}`);records.delete('experiences/small/participantSessions/s1');records.delete('experiences/small/participantSessions/s1-phone');
 for(const [k,v] of [...records])if(k.startsWith('participantCodes/')&&v.participantId===s1.uid)records.delete(k);
 const gil=await smallJoin('s4','Gil');assert.notEqual(gil.uid,s1.uid,'a removed participant frees the place');
 assert.equal((await smallJoin('s1')).needsName,true,'the removed device is not recognized any more');
 records.set('experiences/free',{ownerUid:'owner',status:'live',joinCode:'FREE1234'});records.set('publicExperiences/FREE1234',{experienceId:'free'});
 for(let i=0;i<60;i++)await request('f'+i,{action:'join',code:'FREE1234',name:'P'+i});
 await assert.rejects(request('f60',{action:'join',code:'FREE1234',name:'P60'}),e=>e.code==='resource-exhausted','unpaid experiences stop at the product maximum');
 console.log('PASS: joins stop at the places paid for (reserved invitations, organizer invites, rejoin, removal, product maximum)');
 console.log('PASS: separate family invitations, individual identities, stable membership, personal resume, cross-family and generic-link rejection');
 console.log('PASS: auth, organizer authorization, automatic resume, name typo, cross-device stable ID/progress, pre-registration reuse, organizer link reuse, identity switching, same-name separation, legacy migration, missing code, idempotent events and private codes');
})().catch(e=>{console.error(e);process.exit(1)});
