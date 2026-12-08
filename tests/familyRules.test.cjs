// Run with Firebase Firestore + Storage emulators and @firebase/rules-unit-testing installed.
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const sdk=require('node:module').createRequire(require.resolve('@firebase/rules-unit-testing'));
const {doc,setDoc,getDoc,collection,query,where,getDocs,updateDoc,deleteDoc}=sdk('firebase/firestore');
const {ref,uploadBytes,getBytes}=sdk('firebase/storage');
const fs=require('node:fs');
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-morivo-families',firestore:{host:'127.0.0.1',port:8085,rules:fs.readFileSync('firestore.rules','utf8')},storage:{host:'127.0.0.1',port:9195,rules:fs.readFileSync('storage.rules','utf8')}});
 try{
 await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.firestore();
 await setDoc(doc(db,'experiences/trip'),{ownerUid:'owner',status:'live',joinCode:'GROUP',families:[{id:'a'},{id:'b'}]});
 for(const [uid,familyId] of [['a1','a'],['a2','a'],['b1','b']])await setDoc(doc(db,`experiences/trip/participantSessions/${uid}`),{participantId:uid,familyId});
 for(const col of ['media','answers','progress'])for(const f of ['a','b'])await setDoc(doc(db,`experiences/trip/${col}/${f}1`),{uid:f+'1',familyId:f,text:'private',points:0,completedMissionIds:[]});
 await setDoc(doc(db,'experiences/trip/familyBooks/a'),{memoryStory:'private A'});
 await setDoc(doc(db,'experiences/trip/familyInvites/a'),{code:'SECRET'});
 await setDoc(doc(db,'participantCodes/PERSON'),{experienceId:'trip',ownerUid:'owner',familyId:'a'});
 await setDoc(doc(db,'familyCodes/SECRET'),{familyId:'a'});
 await setDoc(doc(db,'experiences/legacy'),{ownerUid:'owner',memoryPublic:true});
 await setDoc(doc(db,'experiences/legacy/media/photo'),{uid:'old'});
 // A regular (non-family) trip that is NOT shared publicly: only its members may read it.
 await setDoc(doc(db,'experiences/closed'),{ownerUid:'owner'});
 await setDoc(doc(db,'experiences/closed/media/p'),{uid:'m1'});
 await setDoc(doc(db,'experiences/closed/participants/m1'),{name:'M'});
 await setDoc(doc(db,'experiences/closed/participantSessions/m1'),{participantId:'m1'});
 await setDoc(doc(db,'experiences/closed/messages/hello'),{text:'hi'});
 await setDoc(doc(db,'publicExperiences/CLOSED1'),{experienceId:'closed',ownerUid:'owner'});
 });
 const a=env.authenticatedContext('a1').firestore(),a2=env.authenticatedContext('a2').firestore(),b=env.authenticatedContext('b1').firestore(),owner=env.authenticatedContext('owner').firestore(),stranger=env.authenticatedContext('stranger').firestore();
 for(const col of ['media','answers','progress']){
 await assertSucceeds(getDoc(doc(a,`experiences/trip/${col}/a1`)));
 await assertSucceeds(getDoc(doc(a2,`experiences/trip/${col}/a1`)));
 await assertFails(getDoc(doc(b,`experiences/trip/${col}/a1`)));
 await assertFails(getDocs(collection(a,`experiences/trip/${col}`)));
 await assertSucceeds(getDocs(query(collection(a,`experiences/trip/${col}`),where('familyId','==','a'))));
 await assertSucceeds(getDocs(collection(owner,`experiences/trip/${col}`)));
 }
 await assertSucceeds(getDoc(doc(a2,'experiences/trip/progress/a2')));
 await assertSucceeds(setDoc(doc(a2,'experiences/trip/progress/a2'),{uid:'a2',familyId:'a',points:0,completedMissionIds:[]}));
 await assertSucceeds(setDoc(doc(a,'experiences/trip/media/new'),{uid:'a1',familyId:'a'}));
 await assertFails(setDoc(doc(a,'experiences/trip/media/spoof'),{uid:'a1',familyId:'b'}));
 await assertFails(updateDoc(doc(a,'experiences/trip/media/new'),{familyId:'b'}));
 await assertFails(setDoc(doc(a,'experiences/trip/answers/spoof'),{uid:'a1',familyId:'b',text:'wrong'}));
 await assertSucceeds(getDoc(doc(a,'experiences/trip/familyBooks/a')));
 await assertFails(getDoc(doc(b,'experiences/trip/familyBooks/a')));
 await assertFails(setDoc(doc(a,'experiences/trip/familyBooks/a'),{memoryStory:'spoof'}));
 await assertSucceeds(setDoc(doc(owner,'experiences/trip/familyBooks/a'),{memoryDesign:{seed:'one'}}));
 await assertSucceeds(updateDoc(doc(owner,'experiences/trip/media/a1'),{caption:'Edited by organizer',deleted:true}));
 await assertSucceeds(updateDoc(doc(owner,'experiences/trip/media/a1'),{deleted:false}));
 await assertFails(updateDoc(doc(owner,'experiences/trip/media/a1'),{familyId:'b'}));
 await assertFails(updateDoc(doc(b,'experiences/trip/media/a1'),{caption:'wrong family'}));
 await assertSucceeds(updateDoc(doc(owner,'experiences/trip/familyBooks/a'),{familyPuzzle:{url:'family-a.jpg'}}));
 await assertFails(updateDoc(doc(a,'experiences/trip/familyBooks/a'),{familyPuzzle:{url:'spoof'}}));
 await assertFails(getDoc(doc(a,'experiences/trip/familyInvites/a')));
 await assertSucceeds(getDoc(doc(owner,'experiences/trip/familyInvites/a')));
 await assertFails(getDoc(doc(owner,'familyCodes/SECRET')));
 await assertSucceeds(getDocs(query(collection(owner,'participantCodes'),where('experienceId','==','trip'),where('ownerUid','==','owner'))));
 await assertFails(getDocs(query(collection(a,'participantCodes'),where('experienceId','==','trip'))));
 await assertFails(getDoc(doc(stranger,'experiences/trip')));
 await assertFails(updateDoc(doc(owner,'experiences/trip'),{families:[{id:'changed'}]}));
 await assertSucceeds(updateDoc(doc(owner,'experiences/trip'),{familyMissionOverrides:{a:{one:{title:'Family A only'}}}}));
 await assertFails(updateDoc(doc(a,'experiences/trip'),{familyMissionOverrides:{a:{one:{title:'Spoof'}}}}));
 await assertSucceeds(getDoc(doc(stranger,'experiences/legacy/media/photo')));
 // Signed in (anyone can be, anonymously, from the browser console) is not membership.
 const m1=env.authenticatedContext('m1').firestore();
 await assertFails(getDoc(doc(stranger,'experiences/closed/media/p')));
 await assertFails(getDocs(collection(stranger,'experiences/closed/participants')));
 await assertFails(getDocs(collection(stranger,'experiences/closed/messages')));
 await assertFails(setDoc(doc(stranger,'experiences/closed/events/spam'),{type:'x'}));
 await assertSucceeds(getDoc(doc(m1,'experiences/closed/media/p')));
 await assertSucceeds(getDocs(collection(m1,'experiences/closed/participants')));
 await assertSucceeds(getDocs(collection(m1,'experiences/closed/messages')));
 await assertSucceeds(setDoc(doc(m1,'experiences/closed/events/e1'),{type:'x'}));
 await assertSucceeds(getDocs(collection(owner,'experiences/closed/participants')));
 // Removing a participant goes through the server (removeParticipant), which also ends their
 // device sessions - deleting only the record would free a place while they keep access.
 await assertFails(deleteDoc(doc(owner,'experiences/closed/participants/m1')));
 await assertFails(deleteDoc(doc(m1,'experiences/closed/participants/m1')));
 // Nobody can list every trip's join code; the organizer still sees their own.
 await assertFails(getDocs(collection(stranger,'publicExperiences')));
 await assertFails(getDoc(doc(stranger,'publicExperiences/CLOSED1')));
 await assertSucceeds(getDoc(doc(owner,'publicExperiences/CLOSED1')));
 const storageA=env.authenticatedContext('a1').storage(),storageB=env.authenticatedContext('b1').storage();
 await assertSucceeds(uploadBytes(ref(env.authenticatedContext('owner').storage(),'experiences/trip/media/owner/family-puzzle.jpg'),new Uint8Array([1]),{contentType:'image/jpeg'}));
 const ownerStorage=env.authenticatedContext('owner').storage();
 const puzzlePath='experiences/trip/families/a/media/owner/puzzle.jpg';
 await assertSucceeds(uploadBytes(ref(ownerStorage,puzzlePath),new Uint8Array([1]),{contentType:'image/jpeg'}));
 await assertSucceeds(getBytes(ref(storageA,puzzlePath)));
 await assertFails(getBytes(ref(storageB,puzzlePath)));
 const path='experiences/trip/families/a/media/a1/test.jpg';
 await assertSucceeds(uploadBytes(ref(storageA,path),new Uint8Array([1,2,3]),{contentType:'image/jpeg'}));
 await assertSucceeds(getBytes(ref(storageA,path)));
 await assertFails(getBytes(ref(storageB,path)));
 await assertFails(uploadBytes(ref(storageA,'experiences/trip/families/b/media/a1/no.jpg'),new Uint8Array([1]),{contentType:'image/jpeg'}));
 await assertFails(uploadBytes(ref(storageA,'experiences/trip/media/a1/old.jpg'),new Uint8Array([1]),{contentType:'image/jpeg'}));
 // A regular trip: its participant uploads; a stranger who is merely signed in cannot.
 await assertSucceeds(uploadBytes(ref(env.authenticatedContext('m1').storage(),'experiences/closed/media/m1/p.jpg'),new Uint8Array([1]),{contentType:'image/jpeg'}));
 await assertFails(uploadBytes(ref(env.authenticatedContext('stranger').storage(),'experiences/closed/media/stranger/x.jpg'),new Uint8Array([1]),{contentType:'image/jpeg'}));
 await assertFails(getBytes(ref(env.authenticatedContext('stranger').storage(),'experiences/closed/media/m1/p.jpg')));
 console.log('PASS: family reads, scoped queries, same-family sharing, cross-family denial, spoofing denial, private invites/books, membership locking, Storage isolation and legacy compatibility');
 }finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exit(1)});
