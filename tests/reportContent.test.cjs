// reportContent: only people in the experience can report; the report keeps a snapshot and goes
// to the experience's owner; reports per person are capped.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code}}
const records=new Map();let seq=0;
const snap=path=>({id:path.split('/').at(-1),exists:records.has(path),data:()=>records.get(path)});
const children=path=>[...records.keys()].filter(k=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1);
const query=(path,filters=[])=>({where:(f,op,v)=>query(path,[...filters,[f,v]]),select:()=>query(path,filters),
 get:async()=>{const docs=children(path).filter(k=>filters.every(([f,v])=>records.get(k)?.[f]===v)).map(snap);return{docs,size:docs.length}},
 add:async d=>{const p=`${path}/r${++seq}`;records.set(p,d);return{id:p}}});
const db={doc:p=>({get:async()=>snap(p)}),collection:p=>query(p)};
const admin={firestore:()=>db};admin.firestore.FieldValue={serverTimestamp:()=>'now'};
const mod={exports:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../functions/reportContent'),'utf8'),{module:mod,require:n=>n==='firebase-functions/v2/https'?{onCall:(o,fn)=>fn,HttpsError}:require('../functions/'+n.replace('./',''))});
const report=mod.exports.handler(admin);
const E='experiences/t';
records.set(E,{ownerUid:'owner',name:'Trip'});
records.set(`${E}/participantSessions/devA`,{participantId:'pA'});
records.set(`${E}/participants/pA`,{name:'Avi'});records.set(`${E}/participants/pB`,{name:'Bat'});
records.set(`${E}/media/m1`,{uid:'pB',participantName:'Bat',downloadURL:'https://x/y.jpg',contentType:'image/jpeg'});
records.set(`${E}/answers/a1`,{uid:'pB',participantName:'Bat',text:'hello'});
const as=(uid,data)=>report({auth:{uid,token:{}},data:{experienceId:'t',...data}});
(async()=>{
 await assert.rejects(report({data:{}}),e=>e.code==='unauthenticated');
 await assert.rejects(as('stranger',{targetType:'media',targetId:'m1',reason:'other'}),e=>e.code==='permission-denied');
 await assert.rejects(as('devA',{targetType:'nope',targetId:'m1'}),e=>e.code==='invalid-argument');
 await assert.rejects(as('devA',{targetType:'media',targetId:'missing'}),e=>e.code==='not-found');
 await as('devA',{targetType:'media',targetId:'m1',reason:'privacy',note:'my kid'});
 const r=records.get('reports/r1');
 assert.equal(r.ownerUid,'owner');assert.equal(r.targetUid,'pB');assert.equal(r.targetName,'Bat');assert.equal(r.reporterName,'Avi');
 assert.equal(r.preview.url,'https://x/y.jpg');assert.equal(r.reason,'privacy');assert.equal(r.status,'open');
 await as('devA',{targetType:'answer',targetId:'a1',reason:'whatever'});
 assert.equal(records.get('reports/r2').preview.text,'hello');assert.equal(records.get('reports/r2').reason,'other');
 await as('owner',{targetType:'participant',targetId:'pB',reason:'harassment'});
 assert.equal(records.get('reports/r3').reporterName,'Organizer');assert.equal(records.get('reports/r3').targetUid,'pB');
 for(let i=0;i<28;i++)await as('devA',{targetType:'media',targetId:'m1',reason:'other'});
 await assert.rejects(as('devA',{targetType:'media',targetId:'m1',reason:'other'}),e=>e.code==='resource-exhausted');
 console.log('reportContent: members only, snapshot kept, owner attached, reasons validated, per-person cap');
})().catch(e=>{console.error(e);process.exit(1)});
