"use client";
import {useEffect,useMemo,useState} from "react";
import { httpsCallable } from "firebase/functions";
import { firebaseConfigured, functions } from "../lib/firebase";
import { subscribeMedia } from "../lib/mediaData";
import { subscribeFamilyBook, saveFamilyBook, subscribeAnswers, subscribeAllProgress, subscribeExperience, updateExperienceRemote, ensureUser, reportContentRemote } from "../lib/morivoData";
import familyJourney from "../functions/familyJourney";
import MemoryPhotoManager from "./MemoryPhotoManager";
import coordination from "../functions/coordination";
import {unlockedPieces,puzzleCompletedIds,puzzleImage} from "../lib/familyPuzzle";
import MemoryAlbum from "./MemoryAlbum";
import {getExperienceTheme,buildMemoryChapters,journeyFinished} from "../lib/experienceVisuals";
import {showToast} from "../lib/toast";
import {tx} from "../lib/i18n";
import {askConsent} from "./ConsentDialog";
import {askReport} from "./ReportDialog";
import {blockedUids,blockUid,unblockAll} from "../lib/blocks";
import {publicBaseUrl} from "../lib/publicUrl";


export default function Memory({experience,setExperience,setView,t,user,publicView,memoryId,dir,participantView=false,isMaster=false,lang,familyId:participantFamilyId=null}){
 const m2=t.memory;
 const [writing,setWriting]=useState(false);
 const [sharing,setSharing]=useState(false);
 const [localExp,setLocalExp]=useState(null);
 const [publicLoaded,setPublicLoaded]=useState(false);
 const [rawMedia,setMedia]=useState([]),[rawAnswers,setAnswers]=useState([]),[rawProgress,setProgress]=useState([]);

 useEffect(()=>{
  if(!publicView)return;
  if(!firebaseConfigured){setPublicLoaded(true);return}
  let alive=true,unsub=()=>{};
  ensureUser().catch(()=>{}).finally(()=>{
   if(!alive)return;
   unsub=subscribeExperience(memoryId,x=>{if(!alive)return;setLocalExp(x);setPublicLoaded(true)},()=>{if(alive){setLocalExp(null);setPublicLoaded(true)}});
  });
  return ()=>{alive=false;unsub()};
 },[publicView,memoryId]);

 const exp=publicView?(localExp||{}):experience;
 const isOwner=!!(user?.uid&&exp.ownerUid&&(user.uid===exp.ownerUid||isMaster));

 const [selectedFamily,setSelectedFamily]=useState(participantFamilyId||"");
 const [familyBook,setFamilyBook]=useState({});
 const grouped=!!exp.families?.length;
 const familyId=grouped?(isOwner?(exp.families.find(f=>f.id===selectedFamily)?.id||exp.families[0].id):participantFamilyId):null;
 const family=exp.families?.find(f=>f.id===familyId);
 const book=grouped?(familyBook._familyId===familyId?familyBook:{}):exp;
 // A participant who blocked someone (lib/blocks.js) doesn't see that person's photos and words.
 const [blocked,setBlocked]=useState([]);
 useEffect(()=>{if(!participantView||!exp.id)return;const read=()=>setBlocked(blockedUids(exp.id));read();window.addEventListener("morivo:blocks",read);return()=>window.removeEventListener("morivo:blocks",read)},[participantView,exp.id]);
 const visible=x=>!blocked.length||!blocked.includes(x.uid);
 const familyMedia=(grouped?rawMedia.filter(m=>m.familyId===familyId):rawMedia).filter(visible);
 const media=familyMedia.filter(m=>!m.deleted);
 const answers=(grouped?rawAnswers.filter(m=>m.familyId===familyId):rawAnswers).filter(visible);
 const progress=grouped?rawProgress.filter(m=>m.familyId===familyId):rawProgress;
 useEffect(()=>{
  setMedia([]);setAnswers([]);setProgress([]);setFamilyBook({});
  if(!firebaseConfigured||!exp.id||exp.id==="thailand-demo"||(grouped&&!familyId))return;
  const a=subscribeMedia(exp.id,setMedia,familyId),b=subscribeAnswers(exp.id,setAnswers,familyId),c=subscribeAllProgress(exp.id,setProgress,familyId);
  const d=familyId?subscribeFamilyBook(exp.id,familyId,b=>setFamilyBook({...b,_familyId:familyId})):()=>{};
  return()=>{a();b();c();d()};
 },[exp.id,familyId,grouped]);

 const flow=coordination.journeyFlow(familyJourney.familyFlow(exp,familyId));
 const puzzle=puzzleImage(grouped?book.familyPuzzle:exp.familyPuzzle,exp);
 const puzzlePieces=unlockedPieces(flow,puzzleCompletedIds(exp.flow||[],progress),puzzle?.totalPieces||8);
 const he=dir==="rtl";
 const theme=getExperienceTheme(exp);
 const chapters=useMemo(()=>buildMemoryChapters(flow,media,answers,progress,tx(lang,"עוד רגעים מהמסע","More moments from the journey")),[flow,media,answers,progress,he]);
 const finishers=progress.filter(p=>journeyFinished(p,flow)).length;
 const allFinished=participantView||finishers>0;
 const canWriteStory=firebaseConfigured&&exp.id&&exp.id!=="thailand-demo"&&chapters.length>0&&isOwner;
 const canShare=!grouped&&firebaseConfigured&&exp.id&&exp.id!=="thailand-demo"&&isOwner;
 const travelers=[...new Set([...progress,...media,...answers].map(x=>String(x.participantName||"").trim()).filter(Boolean))];
 const bookShown=chapters.length>0||!!puzzle?.url||!!book.memoryStory;
 const shareUrl=(typeof window!=="undefined"&&exp.id)?`${publicBaseUrl()}?memory=${exp.id}`:"";

 async function saveMemoryDesign(design){
   if(familyId){await saveFamilyBook(exp.id,familyId,{memoryDesign:design});return}
   await updateExperienceRemote(exp.id,{memoryDesign:design});
   setExperience?.({...exp,memoryDesign:design});
 }

 async function writeStory(){
   setWriting(true);
   try{
     const fn=httpsCallable(functions,"generateMemoryStory");
     const result=await fn({experienceId:exp.id,...(familyId?{familyId}:{})});
     if(familyId)setFamilyBook(b=>({...b,memoryStory:result.data.story}));else setExperience?.({...exp,memoryStory:result.data.story});
   }catch(e){showToast(e.message)}finally{setWriting(false)}
 }

 // Report a participant's content from the book (the album shows many photos per page, so the
 // report names the person; the organizer and Morivo then see all of their content).
 async function reportFromBook(){
  const people=new Map();
  for(const x of [...rawMedia,...rawAnswers])if(x.uid&&!people.has(x.uid))people.set(x.uid,x.participantName||tx(lang,"משתתף","Participant"));
  const targets=[...people].map(([id,name])=>({id,name}));
  if(!targets.length)return showToast(tx(lang,"אין עדיין תוכן לדווח עליו.","There's no content to report yet."));
  const choice=await askReport({lang,dir,title:tx(lang,"דיווח על תוכן בספר","Report content in the book"),targets,canBlock:true});
  if(!choice)return;
  try{
   await reportContentRemote({experienceId:exp.id,targetType:"participant",targetId:choice.targetId,reason:choice.reason,note:choice.note});
   if(choice.block)blockUid(exp.id,choice.targetId);
   showToast(tx(lang,"תודה. הדיווח נשלח, ואדם יבדוק אותו.","Thanks. Your report was sent and a person will review it."),"success");
  }catch(e){showToast(tx(lang,"הדיווח לא נשלח. נסו שוב.","The report wasn't sent. Please try again."))}
 }
 async function setShared(value){
   if(value){
     const ok=await askConsent({dir,title:tx(lang,"ליצור קישור שיתוף?","Create a sharing link?"),
       body:[tx(lang,"כל מי שיקבל את הקישור יוכל לפתוח את הספר, גם אם אינו משתתף בחוויה. הספר כולל את התמונות והטקסט שמוצגים בתצוגה המקדימה.","Anyone who receives this link can open the book, including people outside the experience. The book includes the photos and text shown in the preview."),
         tx(lang,"אפשר לבטל את הקישור בכל עת, אבל עותקים שכבר הורדו נשארים אצל מי שהוריד.","You can cancel the link at any time, but copies already downloaded stay with whoever downloaded them.")],
       confirmLabel:tx(lang,"ליצור קישור","Create link"),cancelLabel:tx(lang,"ביטול","Cancel")});
     if(!ok)return;
   }
   setSharing(true);
   try{
     await updateExperienceRemote(exp.id,{memoryPublic:value});
     setExperience?.({...exp,memoryPublic:value});
     if(value){try{await navigator.clipboard.writeText(shareUrl);showToast(m2.shareLinkCopied,"success")}catch{window.prompt(m2.shareLinkPrompt,shareUrl)}}
   }catch(e){showToast(e.message)}finally{setSharing(false)}
 }
 async function copyShareLink(){
   try{await navigator.clipboard.writeText(shareUrl);showToast(m2.shareLinkCopied,"success")}
   catch{window.prompt(m2.shareLinkPrompt,shareUrl)}
 }

 if(publicView&&!publicLoaded)return <section className="memoryBook memoryBookPublicState" dir={dir}><p>⏳ {m2.publicLoading}</p></section>;
 if(publicView&&!localExp)return <section className="memoryBook memoryBookPublicState" dir={dir}><p>⚠ {m2.publicNotFound}</p></section>;

 if(!isOwner&&!familyJourney.bookReleased(exp,progress))return <section className="panel narrow" dir={dir}><h2>🔒 {tx(lang,"ספר הזיכרונות ייפתח בסיום הטיול","Your memory book opens after the trip")}</h2><p>{tx(lang,"התמונות והזיכרונות נשמרים בינתיים. אחרי יום החזרה תוכלו לפתוח את הספר המשפחתי כאן.","Your photos and memories are being saved. Come back after your return day to open your family book.")}</p></section>;
 return <div className="memoryPage" dir={dir}>
 <div className="mbToolbar">
  {grouped&&isOwner&&<label>{tx(lang,"הספר של המשפחה","Family book")}<select value={familyId||""} onChange={e=>setSelectedFamily(e.target.value)}>{exp.families.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}
  <span className="mbToolbarLabel">{m2.morivoMemoryBook}</span>
  <div className="actions mbActions">
   {!publicView&&!participantView&&<button onClick={()=>setView("runtime")}>{m2.backToRuntime}</button>}
   {participantView&&!publicView&&<button onClick={reportFromBook}>⚑ {tx(lang,"דיווח","Report")}</button>}
   {participantView&&!publicView&&blocked.length>0&&<button onClick={()=>unblockAll(exp.id)}>{tx(lang,"הצגת כל המשתתפים","Show everyone again")}</button>}
   <button className="primary" onClick={()=>{const e=new Event("morivo:print-book",{cancelable:true});if(window.dispatchEvent(e)&&!bookShown)window.print()}}>{m2.exportPrint}</button>
  </div>
 </div>
 <div className="albumAutoStatus">{allFinished?(tx(lang,"רגעים שהשלמנו · ספר הזיכרונות שלכם מוכן","Completed moments · your memory book is ready")):(tx(lang,"ספר חי · הרגעים שלכם נאספים כאן אוטומטית","A living book · your moments are collected automatically"))}</div>
 <section className="memoryBookStage" dir={dir}>
  <MemoryAlbum key={`album:${exp.id}:${familyId||"all"}`} chapters={chapters} lang={lang} strings={m2} seed={book.memoryDesign?.seed||`${exp.id}:${familyId||"all"}`}
   canEdit={isOwner&&firebaseConfigured} onSaveDesign={saveMemoryDesign} puzzle={puzzle} puzzlePieces={puzzlePieces} familyName={family?.name}
   info={{title:exp.name||t.studio.untitled,places:exp.destinations?.length?exp.destinations.join(" · "):exp.location,startDate:exp.startDate,endDate:exp.endDate,story:book.memoryStory||"",travelers,coverArt:theme.image,stats:{photos:media.length,words:answers.length,missions:chapters.filter(c=>!c.page).length}}}
   canWriteStory={canWriteStory} onWriteStory={writeStory} writing={writing}/>
  {isOwner&&<details className="memoryEditPhotos"><summary>{tx(lang,"עריכת תמונות וכיתובים","Edit photos and captions")}</summary><MemoryPhotoManager key={`photos:${exp.id}:${familyId}`} experienceId={exp.id} photos={familyMedia} familyName={family?.name} lang={lang}/></details>}

  {canShare&&<div className="mbSection mbShareSection">
   <div className="mbShare">
    <div className="mbHeading">{m2.shareTitle}</div>
    <p className="mbShareDesc">{m2.shareDesc}</p>
    {exp.memoryPublic?
     <div className="mbShareRow">
      <input aria-label={m2.shareTitle} dir="ltr" readOnly value={shareUrl} onFocus={e=>e.target.select()}/>
      <button disabled={sharing} onClick={copyShareLink}>{m2.shareCopyLink}</button>
      <button disabled={sharing} onClick={()=>setShared(false)}>{m2.shareUnpublish}</button>
     </div>
     :<button className="mbShareBtn" disabled={sharing} onClick={()=>setShared(true)}>{m2.sharePublic}</button>}
   </div>
  </div>}
 </section>

 {publicView&&<div className="mbPoweredBy">{m2.poweredBy}</div>}
 </div>;
}
