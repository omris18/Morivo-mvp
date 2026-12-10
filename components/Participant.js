"use client";
import CoordinationPanel from "./CoordinationPanel";
import {safeHref} from "../lib/safeUrl";
import coordination from "../functions/coordination";
import {useFamilyPuzzle} from "../lib/useFamilyPuzzle";
import {localDateKey} from "../lib/tripDates";
import FamilyAccommodation from "./FamilyAccommodation";
import BookingLink,{BookingProvider} from "./BookingLink";
import Memory from "./Memory";
import familyJourney from "../functions/familyJourney";
import {participantHint,missionAction} from "../lib/experienceGuidance";
import missionAnswers from "../functions/missionAnswers";
import journeyProgress from "../functions/journeyProgress";
import {useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import ParticipantJourneyMap from "./ParticipantJourneyMap";
import jsQR from "jsqr";
import {firebaseConfigured} from "../lib/firebase";
import {ensureUser,joinExperienceByCode,joinExperienceByPersonalCode,subscribeExperience,subscribeMyProgress,initializeProgress,completeJourneyMission,skipJourneyMission,reportContentRemote,saveMissionAnswer,subscribeMessages,translateExperienceRemote,subscribeLocationVotes,castLocationVote} from "../lib/morivoData";
import {uploadMissionPhoto,subscribeMedia} from "../lib/mediaData";
import {computeBadges} from "../lib/badges";
import LinkifiedText from "./LinkifiedText";
import {distanceMeters,getCurrentPosition} from "../lib/geo";
import {showToast} from "../lib/toast";
import {enablePushNotifications,pushSupported} from "../lib/push";
import {experienceGradient} from "../lib/theme";
import LangSwitcher from "./LangSwitcher";
import {isStampMission} from "../lib/stampMissions";
import {unlockedPieces,gridIndexForPiece,pieceAtGridIndex} from "../lib/familyPuzzle";
import {isMissionDayLocked,missionUnlockDate} from "../lib/experienceVisuals";
import {tx,txf,routeLabels,missionLabelsFor} from "../lib/i18n";
import {askConsent,consentGiven,rememberConsent} from "./ConsentDialog";
import {askTerms,TermsCheckbox,TermsPoints} from "./TermsDialog";
import {TERMS_VERSION,acceptedLocally,rememberAccepted} from "../lib/terms";
import {auth} from "../lib/firebase";
import {askReport} from "./ReportDialog";
import {blockedUids,blockUid} from "../lib/blocks";
import staysDomain from "../functions/stays";
function formatStopDate(dateStr,lang){
 try{ return new Intl.DateTimeFormat(lang==="he"?"he-IL":lang,{day:"numeric",month:"short"}).format(new Date(dateStr+"T00:00:00")); }
 catch{ return dateStr; }
}
function popupMeta(m,lang){
 const parts=[m.location||m.destination,m.date?formatStopDate(m.date,lang):null].filter(Boolean);
 return parts.join(" · ");
}
function navUrl(m){
 if(Number.isFinite(m.lat)&&Number.isFinite(m.lng))return `https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lng}`;
 if(m.hotel)return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([m.hotel,m.destination||m.location].filter(Boolean).join(", "))}`;
 return null;
}
const stampIcons={photo:"📸",video:"🎬",map:"🗺️",quiz:"✅",puzzle:"🧩",note:"✍️",story:"📖",branch:"🧭"};
// The join/identity function answers in mixed Hebrew/English; show participants their own language.
function joinErrorText(e,lang){
 const msg=String(e?.message||""),code=String(e?.code||"").replace(/^functions\//,"");
 if(/קישור נפרד לכל משפחה/.test(msg))return tx(lang,"לחוויה הזו יש קישור נפרד לכל משפחה. בקשו את הקישור המשפחתי מהמארגן.","This experience has a separate link for each family. Ask the organizer for your family's link.");
 if(/משויך למשפחה אחרת/.test(msg))return tx(lang,"המכשיר כבר משויך למשפחה אחרת בחוויה הזו. השתמשו במכשיר אחר או פנו למארגן.","This device already belongs to another family in this experience. Use another device or ask the organizer.");
 if(/כמה הזמנות|כמה משתתפים/.test(msg))return tx(lang,"יש כמה הזמנות בשם הזה. השתמשו בקישור האישי שקיבלתם מהמארגן.","There is more than one invitation with this name. Use the personal link the organizer sent you.");
 if(code==="resource-exhausted"||/החוויה מלאה/.test(msg))return tx(lang,"החוויה מלאה: כל המקומות כבר תפוסים. פנו למארגן.","This experience is full - every place is taken. Ask the organizer.");
 if(/לא פורסמה/.test(msg))return tx(lang,"החוויה עדיין לא פורסמה. נסו שוב אחרי שהמארגן יפרסם אותה.","This experience hasn't been published yet. Try again once the organizer publishes it.");
 if(code==="not-found"||code==="invalid-argument")return tx(lang,"הקישור אינו תקף. בקשו קישור חדש מהמארגן.","This link isn't valid. Ask the organizer for a new one.");
 if(code==="unavailable"||code==="deadline-exceeded"||/network|timed out/i.test(msg))return tx(lang,"אין חיבור כרגע. בדקו את האינטרנט ונסו שוב.","No connection right now. Check your internet and try again.");
 return msg||tx(lang,"לא הצלחנו לפתוח את הקישור. נסו שוב.","We couldn't open this link. Please try again.");
}
export default function Participant({experience,setExperience,setView,setActiveId,deepLinkCode,t,lang,setLang,country,selectLang,dir,portal,portalCode,chromeless}){
 const p=t.participant;
 const [familyId,setFamilyId]=useState(null),[familyName,setFamilyName]=useState("");
 const [bookOpen,setBookOpen]=useState(()=>typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("book")==="1");
 const myFamily=experience.families?.find(f=>f.id===familyId);
 const [code,setCode]=useState(deepLinkCode||experience.joinCode||""),[name,setName]=useState(""),[joined,setJoined]=useState(false),[eid,setEid]=useState(experience.id),[uid,setUid]=useState("");
 const [portalResolving,setPortalResolving]=useState(!!portal||!!deepLinkCode);
 const [portalError,setPortalError]=useState(null);
 const [coverMedia,setCoverMedia]=useState([]);
 const [blocked,setBlocked]=useState([]);
 useEffect(()=>{if(!eid)return;const read=()=>setBlocked(blockedUids(eid));read();window.addEventListener("morivo:blocks",read);return()=>window.removeEventListener("morivo:blocks",read)},[eid]);
 const [prog,setProg]=useState({completedMissionIds:[],currentMissionIndex:0,points:0}),[files,setFiles]=useState([]),[busy,setBusy]=useState(false),[pct,setPct]=useState(0),[uploadNotice,setUploadNotice]=useState("");
 const [revisitMission,setRevisitMission]=useState(null);
 const [revisitFiles,setRevisitFiles]=useState([]),[revisitBusy,setRevisitBusy]=useState(false),[revisitPct,setRevisitPct]=useState(0),[revisitNotice,setRevisitNotice]=useState("");
 const [joining,setJoining]=useState(false);
 const [quizAnswer,setQuizAnswer]=useState(null);
 const [quizFeedback,setQuizFeedback]=useState(null);
 const [quizWrongAttempts,setQuizWrongAttempts]=useState(0);
 const [noteText,setNoteText]=useState("");
 const [puzzleAnswer,setPuzzleAnswer]=useState("");
 const [locStatus,setLocStatus]=useState(null);
 const [qrVerified,setQrVerified]=useState(false);
 const [scanning,setScanning]=useState(false);
 const scanningRef=useRef(false),videoRef=useRef(null),canvasRef=useRef(null),streamRef=useRef(null);
 const [bump,setBump]=useState(false);
 const [messages,setMessages]=useState([]),[dismissed,setDismissed]=useState([]);
 const [pushState,setPushState]=useState("idle");
 const [translated,setTranslated]=useState(null);
 const [locationVotes,setLocationVotes]=useState([]);
 const [suggestText,setSuggestText]=useState("");
 const [missionPopupOpen,setMissionPopupOpen]=useState(false);
 const [passportOpen,setPassportOpen]=useState(false);
 const [albumOpen,setAlbumOpen]=useState(false);
 const [helpOpen,setHelpOpen]=useState(false);
 function goHome(){
  const current=document.querySelector(".mapStop.current");
  (current||document.querySelector(".journeySvgMap"))?.scrollIntoView({behavior:"smooth",block:"center"});
 }
 const [viewingMission,setViewingMission]=useState(null);
 useEffect(()=>{if(deepLinkCode)setCode(deepLinkCode)},[deepLinkCode]);
 function acceptIdentity(result){
  setFamilyId(result.familyId||null);setFamilyName(result.familyName||"");
  setName(result.name);setUid(result.uid);setEid(result.experienceId);setActiveId(result.experienceId);setJoined(true);
  setPersonalCode(result.personalCode);
  const url=new URL(window.location.href);
  url.searchParams.delete("join");url.searchParams.set("pcode",result.personalCode);
  window.history.replaceState(window.history.state,"",url.toString());
 }
 const [personalCode,setPersonalCode]=useState(portalCode||"");
 const [linkCopied,setLinkCopied]=useState(false);
 const [resolveAttempt,setResolveAttempt]=useState(0);
 // The join form's required terms checkbox; hidden when this device already accepted this version.
 const [termsChecked,setTermsChecked]=useState(false);
 const termsDone=typeof window!=="undefined"&&acceptedLocally(auth?.currentUser?.uid);
 useEffect(()=>{
  if(!portalCode&&!deepLinkCode)return;
  if(!firebaseConfigured){setPortalError(p.needsFirebasePortal);setPortalResolving(false);return}
  let alive=true;
  setPortalResolving(true);setPortalError(null);
  // Joining needs the terms and privacy policy accepted (once per device and version); the
  // server records the acceptance with the join (functions/participantIdentity.js).
  const resolve=ensureUser().then(u=>acceptedLocally(u?.uid)||askTerms({lang,dir})).then(ok=>{
   if(!ok)throw Object.assign(new Error("terms"),{termsDeclined:true});
   return portalCode?joinExperienceByPersonalCode(portalCode,TERMS_VERSION):joinExperienceByCode(deepLinkCode,"",TERMS_VERSION);
  });
  resolve.then(result=>{rememberAccepted(auth?.currentUser?.uid);if(alive){setFamilyId(result.familyId||null);setFamilyName(result.familyName||"");if(!result.needsName)acceptIdentity(result)}})
   .catch(e=>{if(alive)setPortalError(e?.termsDeclined?tx(lang,"כדי להצטרף לחוויה צריך לאשר את תנאי השימוש ומדיניות הפרטיות.","To join the experience, please accept the terms of use and privacy policy."):joinErrorText(e,lang))})
   .finally(()=>{if(alive)setPortalResolving(false)});
  return ()=>{alive=false};
 },[portalCode,deepLinkCode,resolveAttempt]);
 async function copyMyLink(){
  try{await navigator.clipboard.writeText(window.location.href);setLinkCopied(true)}
  catch{window.prompt(tx(lang,"הקישור האישי שלכם","Your personal link"),window.location.href)}
 }
 useEffect(()=>{if(firebaseConfigured&&joined&&eid&&eid!=="thailand-demo")return subscribeExperience(eid,x=>x&&setExperience(x))},[eid,joined]);
 useEffect(()=>{if(firebaseConfigured&&joined&&eid&&eid!=="thailand-demo")return subscribeMedia(eid,rows=>setCoverMedia(rows.filter(m=>!m.deleted)),familyId)},[joined,eid,familyId]);
 useEffect(()=>{if(firebaseConfigured&&joined&&eid&&uid){initializeProgress(eid,uid);return subscribeMyProgress(eid,uid,setProg)}},[joined,eid,uid]);
 useEffect(()=>{if(firebaseConfigured&&joined&&eid)return subscribeMessages(eid,setMessages)},[joined,eid]);
 useEffect(()=>{if(firebaseConfigured&&joined&&eid)return subscribeLocationVotes(eid,setLocationVotes)},[joined,eid]);
 useEffect(()=>{
  setTranslated(null);
  if(!firebaseConfigured||!joined||!eid||eid==="thailand-demo")return;
  if(experience.lang===lang)return;
  let alive=true;
  translateExperienceRemote(eid,lang).then(result=>{if(alive&&result)setTranslated(result)}).catch(e=>{if(alive)console.error("Translation failed:",e)});
  return ()=>{alive=false};
 },[joined,eid,lang,experience.lang,experience.updatedAt?.seconds,experience.updatedAt?.nanoseconds]);
 const latestMessage=messages.find(m=>!dismissed.includes(m.id));
 const experienceName=translated?.name||experience.name;
 const effectiveFlow=familyJourney.familyFlow(experience,familyId);
 const rawFlow=coordination.journeyFlow(effectiveFlow).map(missionAnswers.normalizeMission);
 const flow=translated?rawFlow.map(m=>missionAnswers.normalizeMission({...m,...(experience.familyMissionOverrides?.[familyId]?.[m.id]?{}:translated.flow.find(x=>x.id===m.id)),...(m.responseMode==="open"?{type:"note",responseMode:"open"}:{})})):rawFlow;
 const rawIdx=journeyProgress.currentMissionIndex(prog,experience.flow||[]);
 // A branch mission can jump the participant straight past the end of the array (skipping
 // whatever missions their path didn't take), so "finished" has to mean "position is past the
 // last mission", not "every mission in the array got completed" - that second definition
 // would never trigger once a path leaves some missions unvisited.
 const finished=flow.length>0&&rawIdx>=flow.length;
 const idx=Math.min(rawIdx,Math.max(flow.length-1,0)), mission=finished?null:flow[idx];
 // The state machine can already point at day 2's mission the moment day 1's missions are
 // done - that's fine for tracking progress, but the participant shouldn't be able to act on
 // it before day 2 actually starts. This never blocks the completion itself (handled in the
 // popup below and in complete()), just gates the interactive form vs. a "opens on X" notice.
 const missionDayLocked=mission?isMissionDayLocked(experience.startDate,mission):false;
 const missionUnlocksOn=missionDayLocked?missionUnlockDate(experience.startDate,mission):null;
 const badges=computeBadges(prog,flow);
 const earnedStamps=flow.filter(m=>isStampMission(m)&&(prog.completedMissionIds||[]).includes(m.id));
 const {puzzle:familyPuzzle,completedIds:familyCompletedIds}=useFamilyPuzzle(experience,joined?familyId:null,prog);
 const puzzleTotal=familyPuzzle?.totalPieces||8;
 const unlockedPuzzlePieces=useMemo(()=>unlockedPieces(flow,familyCompletedIds,puzzleTotal),[flow,familyCompletedIds,puzzleTotal]);
 const [flyingPiece,setFlyingPiece]=useState(null);
 const [confettiKey,setConfettiKey]=useState(0);
 const prevUnlockedRef=useRef(new Set());
 useEffect(()=>{
  const newlyUnlocked=[...unlockedPuzzlePieces].filter(n=>!prevUnlockedRef.current.has(n));
  prevUnlockedRef.current=unlockedPuzzlePieces;
  if(newlyUnlocked.length&&familyPuzzle?.url){
   setFlyingPiece(newlyUnlocked[0]);
   setConfettiKey(k=>k+1);
   const t=setTimeout(()=>setFlyingPiece(null),1200);
   return ()=>clearTimeout(t);
  }
 },[unlockedPuzzlePieces,familyPuzzle?.url]);
 useEffect(()=>{setQuizAnswer(null);setQuizFeedback(null);setQuizWrongAttempts(0);setNoteText("");setPuzzleAnswer("");setLocStatus(null);setQrVerified(false);setSuggestText("");setMissionPopupOpen(false);setFiles([]);setUploadNotice("");stopScan()},[mission?.id]);
 useEffect(()=>{setRevisitFiles([]);setRevisitNotice("");setRevisitPct(0)},[revisitMission?.id]);
 const branchResolvingRef=useRef(false);
 const locationPollResolvingRef=useRef(false);
 useEffect(()=>{branchResolvingRef.current=false;locationPollResolvingRef.current=false},[mission?.id]);
 useEffect(()=>{
  if(!mission||mission.type!=="branch"||!mission.organizerDecides||busy)return;
  const decidedOptionId=experience.branchDecisions?.[mission.id];
  if(!decidedOptionId||branchResolvingRef.current)return;
  const option=(mission.options||[]).find(o=>o.id===decidedOptionId);
  if(!option)return;
  branchResolvingRef.current=true;
  chooseBranch(option);
 },[mission,experience.branchDecisions,busy]);
 useEffect(()=>{
  if(!mission||mission.type!=="story"||!mission.organizerDecides||busy)return;
  const decided=experience.locationDecisions?.[mission.id];
  if(!decided||!decided.length||locationPollResolvingRef.current)return;
  locationPollResolvingRef.current=true;
  completeLocationPoll();
 },[mission,experience.locationDecisions,busy]);
 useEffect(()=>()=>stopScan(),[]);
 const hasGpsCheckpoint=mission&&Number.isFinite(mission.lat)&&Number.isFinite(mission.lng);
 const hasQrCheckpoint=mission&&!!mission.qrCode;
 async function checkLocation(){setLocStatus("checking");try{const {lat,lng}=await getCurrentPosition();const d=distanceMeters(lat,lng,mission.lat,mission.lng);setLocStatus({distance:d,within:d<=(mission.radius||150)})}catch(e){showToast(e.message);setLocStatus(null)}}
 function stopScan(){scanningRef.current=false;setScanning(false);streamRef.current?.getTracks().forEach(track=>track.stop());streamRef.current=null}
 function tick(){
  if(!scanningRef.current)return;
  const video=videoRef.current,canvas=canvasRef.current;
  if(video&&canvas&&video.readyState===video.HAVE_ENOUGH_DATA){
   canvas.width=video.videoWidth;canvas.height=video.videoHeight;
   const ctx=canvas.getContext("2d");
   ctx.drawImage(video,0,0,canvas.width,canvas.height);
   const imageData=ctx.getImageData(0,0,canvas.width,canvas.height);
   const code=jsQR(imageData.data,imageData.width,imageData.height);
   if(code&&code.data&&mission&&code.data===mission.qrCode){setQrVerified(true);stopScan();return}
  }
  requestAnimationFrame(tick);
 }
 async function startScan(){
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
   streamRef.current=stream;
   videoRef.current.srcObject=stream;
   await videoRef.current.play();
   scanningRef.current=true;setScanning(true);
   requestAnimationFrame(tick);
  }catch(e){showToast(e.message)}
 }
 useEffect(()=>{if(!prog.points)return;setBump(true);const timer=setTimeout(()=>setBump(false),450);return()=>clearTimeout(timer)},[prog.points]);
 async function join(){
  if(joining)return;
  if(!name.trim())return showToast(p.enterNameFirst);
  if(!code.trim())return showToast(p.enterCodeFirst);
  if(!termsDone&&!termsChecked){showToast(tx(lang,"כדי להצטרף יש לסמן שקראתם ואתם מאשרים את תנאי השימוש ומדיניות הפרטיות.","To join, tick that you have read and agree to the terms of use and privacy policy."));document.getElementById("join-terms")?.focus();return}
  setJoining(true);
  try{
   if(firebaseConfigured){
    const withTimeout=(promise)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(p.joinTimedOut)),20000))]);
    const result=await withTimeout(joinExperienceByCode(code,name.trim(),TERMS_VERSION));
    rememberAccepted(auth?.currentUser?.uid);
    acceptIdentity(result);
   }else setUid("demo");
   setJoined(true);
  }catch(e){showToast(joinErrorText(e,lang))}finally{setJoining(false)}
 }
 async function enableNotifications(){setPushState("asking");try{await enablePushNotifications(eid,uid);setPushState("on")}catch(e){showToast(e.message);setPushState("idle")}}
 // Shared by the active mission's uploader and the revisit popup: caps a batch at 15 files
 // and silently drops (with a notice) anything whose sanitized name matches a photo this
 // participant already uploaded for this mission, so the same shot never lands twice.
 function stageFiles(fileList,targetMission,current,setCurrent,setNotice){
  const sanitize=n=>n.replace(/[^\w.\-]+/g,"_");
  const existingNames=new Set(coverMedia.filter(x=>x.missionId===targetMission.id&&x.uid===uid).map(x=>x.fileName));
  const pendingNames=new Set(current.map(f=>sanitize(f.name)));
  const notices=[];
  const accepted=[];
  for(const f of fileList){
   const safe=sanitize(f.name);
   if(existingNames.has(safe)){notices.push(p.photoAlreadyExists(f.name));continue}
   if(pendingNames.has(safe))continue;
   pendingNames.add(safe);
   accepted.push(f);
  }
  let merged=[...current,...accepted];
  if(merged.length>15){merged=merged.slice(0,15);notices.push(p.photoLimitNotice)}
  setCurrent(merged);
  setNotice(notices.join(" "));
 }
 async function uploadBatch(targetMission,batch,onOverallProgress){
  for(let i=0;i<batch.length;i++){
   await uploadMissionPhoto({experienceId:eid,mission:targetMission,file:batch[i],participantName:name,onProgress:filePct=>onOverallProgress(Math.round(((i+filePct/100)/batch.length)*100))});
  }
 }
 async function complete(){if(!mission)return;if(missionDayLocked)return showToast(p.missionDayLockedHint(missionUnlocksOn?formatStopDate(localDateKey(missionUnlocksOn),lang):""));if(experience.paused)return showToast(p.pausedByOrganizer);const isMedia=mission.type==="photo"||mission.type==="video";if(isMedia&&!files.length)return showToast(mission.type==="video"?tx(lang,"בחרו קודם סרטון","Choose a video first"):tx(lang,"בחרו קודם תמונה","Choose a photo first"));if(mission.type==="note"&&!noteText.trim())return showToast(p.writeSomethingFirst);if(mission.type==="puzzle"&&!puzzleAnswer.trim())return showToast(p.writeSomethingFirst);if(mission.type==="puzzle"&&mission.answer&&!missionAnswers.answerMatches(puzzleAnswer,mission.answer))return showToast(p.wrongAnswer);if(mission.type==="map"&&(hasGpsCheckpoint||hasQrCheckpoint)&&!((hasGpsCheckpoint&&locStatus&&locStatus.within)||(hasQrCheckpoint&&qrVerified)))return showToast(p.getCloserFirst);if(["photo","video","note","puzzle"].includes(mission.type)&&!(await ensureUploadConsent()))return;setBusy(true);try{
   if(isMedia&&firebaseConfigured)await uploadBatch(mission,files,setPct);
   if(["note","puzzle"].includes(mission.type)&&firebaseConfigured)await saveMissionAnswer(eid,mission,mission.type==="note"?noteText.trim():puzzleAnswer.trim(),name);
   if(firebaseConfigured)await completeJourneyMission(eid,mission,idx,name);else setProg(pr=>({completedMissionIds:[...pr.completedMissionIds,mission.id],currentMissionIndex:idx+1,points:pr.points+(mission.points||100)}));
   setConfettiKey(k=>k+1);
   setFiles([]);setPct(0);setNoteText("");setUploadNotice("");
 }catch(e){showToast(e.message)}finally{setBusy(false)}}
 // Any mission can be skipped (no points), so nobody is forced to upload a photo, share their
 // location or do something that doesn't feel safe to go on with the journey.
 async function skipMission(){
  if(!mission||busy)return;
  if(missionDayLocked)return showToast(p.missionDayLockedHint(missionUnlocksOn?formatStopDate(localDateKey(missionUnlocksOn),lang):""));
  if(experience.paused)return showToast(p.pausedByOrganizer);
  if(!window.confirm(tx(lang,"לדלג על המשימה? היא תסומן כדילוג, בלי נקודות, ותמשיכו למשימה הבאה.","Skip this mission? It will be marked as skipped, with no points, and you'll go on to the next one.")))return;
  setBusy(true);
  try{
   if(firebaseConfigured)await skipJourneyMission(eid,mission,name);
   else setProg(pr=>({...pr,skippedMissionIds:[...(pr.skippedMissionIds||[]),mission.id],currentMissionIndex:idx+1}));
   setFiles([]);setPct(0);setNoteText("");setUploadNotice("");
  }catch(e){showToast(e.message)}finally{setBusy(false)}
 }
 // Report a photo (and optionally hide its uploader's content on this device).
 async function reportItem(targetType,item){
  const choice=await askReport({lang,dir,title:tx(lang,"דיווח על תמונה","Report a photo"),canBlock:true});
  if(!choice)return;
  try{
   await reportContentRemote({experienceId:eid,targetType,targetId:item.id,reason:choice.reason,note:choice.note});
   if(choice.block&&item.uid)blockUid(eid,item.uid);
   showToast(tx(lang,"תודה. הדיווח נשלח, ואדם יבדוק אותו.","Thanks. Your report was sent and a person will review it."),"success");
  }catch(e){showToast(tx(lang,"הדיווח לא נשלח. נסו שוב.","The report wasn't sent. Please try again."))}
 }
 // Before the first upload or written answer on this device: the content rules and the automatic
 // check, with the option to skip the mission instead.
 async function ensureUploadConsent(){
  const key="upload_"+eid;
  if(consentGiven(key))return true;
  const ok=await askConsent({dir,title:tx(lang,"לפני שמעלים","Before you upload"),
   body:[tx(lang,"אפשר להעלות רק תמונות ומילים שמותר לך לשתף, ואנשים אחרים, במיוחד ילדים, רק בהסכמתם או בהסכמת ההורים.","Share only photos and words you have the right to share, and other people, especially children, only with their or their parents' consent."),
    tx(lang,"כל תמונה ותשובה נבדקת אוטומטית אצל OpenAI, ותוכן שמפר את הכללים נמחק. התמונות והתשובות יוצגו לקבוצה ובספר הזיכרונות.","Every photo and answer is checked automatically by OpenAI, and content that breaks the rules is deleted. Photos and answers are shown to the group and in the memory book."),
    tx(lang,"לא רוצים להעלות? אפשר לדלג על המשימה ולהמשיך.","Don't want to upload? You can skip the mission and go on.")],
   confirmLabel:tx(lang,"מסכימים, להעלות","I agree, upload"),cancelLabel:tx(lang,"לא עכשיו","Not now")});
  if(ok)rememberConsent(key);
  return ok;
 }
 async function uploadMoreForRevisit(){
  if(!revisitMission||!revisitFiles.length||revisitBusy)return;
  if(!(await ensureUploadConsent()))return;
  setRevisitBusy(true);
  try{
   await uploadBatch(revisitMission,revisitFiles,setRevisitPct);
   setRevisitFiles([]);setRevisitPct(0);setRevisitNotice(p.morePhotosUploaded);
  }catch(e){showToast(e.message)}finally{setRevisitBusy(false)}
 }
 async function chooseBranch(option){
  if(!mission||busy)return;
  if(experience.paused)return showToast(p.pausedByOrganizer);
  const target=option.next?flow.findIndex(m=>m.id===option.next):flow.length;
  const nextIndex=target<0?flow.length:target;
  setBusy(true);
  try{
   if(firebaseConfigured)await completeJourneyMission(eid,mission,idx,name,{nextMissionId:option.next||null});
   else setProg(pr=>({completedMissionIds:[...pr.completedMissionIds,mission.id],currentMissionIndex:nextIndex,points:pr.points+(mission.points||0)}));
  }catch(e){showToast(e.message)}finally{setBusy(false)}
 }
 async function completeLocationPoll(){
  if(!mission||busy)return;
  setBusy(true);
  try{
   if(firebaseConfigured)await completeJourneyMission(eid,mission,idx,name);
   else setProg(pr=>({completedMissionIds:[...pr.completedMissionIds,mission.id],currentMissionIndex:idx+1,points:pr.points+(mission.points||0)}));
  }catch(e){showToast(e.message)}finally{setBusy(false)}
 }
 async function voteLocation(optionId,customOption){
  if(!mission||!firebaseConfigured)return;
  const myVoteDoc=locationVotes.find(v=>v.id===`${uid}_${mission.id}`);
  const current=myVoteDoc?.optionIds||[];
  const next=mission.isAttractionsPoll
   ?(current.includes(optionId)?current.filter(id=>id!==optionId):[...current,optionId])
   :[optionId];
  try{await castLocationVote(eid,mission.id,next,name,customOption||null)}catch(e){showToast(e.message)}
 }
 function customOptionsFor(missionId){
  const seen=new Map();
  locationVotes.filter(v=>v.missionId===missionId&&v.customOption).forEach(v=>{if(!seen.has(v.customOption.id))seen.set(v.customOption.id,v.customOption)});
  return [...seen.values()];
 }
 async function suggestCustomHotel(){
  const text=suggestText.trim();
  if(!mission||!text)return;
  const customOption={id:`custom-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,name:text.slice(0,100),why:""};
  await voteLocation(customOption.id,customOption);
  setSuggestText("");
 }
 async function evaluateQuiz(opt){
  if(!mission||busy||quizFeedback)return;
  if(experience.paused)return showToast(p.pausedByOrganizer);
  setQuizAnswer(opt);
  const isCorrect=!mission.answer||missionAnswers.answerMatches(opt,mission.answer);
  if(!isCorrect){
   setQuizFeedback("wrong");
   setQuizWrongAttempts(n=>n+1);
   setTimeout(()=>{setQuizFeedback(null);setQuizAnswer(null)},900);
   return;
  }
  setQuizFeedback("correct");
  setConfettiKey(k=>k+1);
  setBusy(true);
  const penaltyMultiplier=Math.pow(0.9,quizWrongAttempts);
  const effectivePoints=Math.max(10,Math.round((mission.points||100)*penaltyMultiplier));
  setTimeout(async()=>{
   try{
    if(firebaseConfigured){
     await saveMissionAnswer(eid,mission,opt,name);
     await completeJourneyMission(eid,{...mission,points:effectivePoints},idx,name);
    }else setProg(pr=>({completedMissionIds:[...pr.completedMissionIds,mission.id],currentMissionIndex:idx+1,points:pr.points+effectivePoints}));
   }catch(e){showToast(e.message)}finally{setBusy(false);setQuizFeedback(null);setQuizAnswer(null)}
  },650);
 }
 if(portalResolving){
  return <div className="portalShell" dir={dir} style={{backgroundImage:experienceGradient(portalCode)}}><div className="portalLoading">⏳ {p.portalResolving}</div></div>;
 }
 if(portalError){
  return <div className="portalShell" dir={dir} style={{backgroundImage:experienceGradient(portalCode)}}><div className="portalLoading">⚠ {portalError}<div><button onClick={()=>setResolveAttempt(x=>x+1)}>{tx(lang,"ניסיון נוסף","Try again")}</button></div></div></div>;
 }
 const coverPhoto=coverMedia.find(m=>!m.contentType?.startsWith("video/"));
 const cartoonBg=experience.celebrationPortrait?.useAsBackground&&experience.celebrationPortrait?.cartoonUrl;
 const portalBg=cartoonBg?`linear-gradient(180deg,rgba(5,11,19,.55),rgba(5,11,19,.92)),url(${cartoonBg})`:coverPhoto?`linear-gradient(180deg,rgba(5,11,19,.55),rgba(5,11,19,.92)),url(${coverPhoto.downloadURL})`:experienceGradient(experience.location||experience.type||experience.name);
 const bookAvailable=familyJourney.bookReleased(experience,[prog]);
 const completedCount=(prog.completedMissionIds||[]).length;
 const progressPct=flow.length?Math.round((completedCount/flow.length)*100):0;
 const joinedContent=<BookingProvider experience={experience} familyId={familyId}>
 {personalCode&&<div className="participantPersonalLink"><p>{tx(lang,"זה הקישור האישי שלכם — רענון או פתיחה מחדש מחזירים לאותה התקדמות. הקישור זמין גם אצל המארגן לתג NFC. שמרו אותו לעצמכם.","This is your personal link. Refresh or reopen it to resume your progress. Your organizer has the same link for your NFC tag. Keep it private.")}</p><code>{personalCode}</code><button onClick={copyMyLink}>{linkCopied?(tx(lang,"הקישור הועתק","Link copied")):(tx(lang,"העתקת הקישור האישי","Copy my personal link"))}</button></div>}

 {familyId&&<FamilyAccommodation experience={experience} familyId={familyId} lang={lang}/>}
 {familyName&&<div className="familyPassport"><b>{familyName}</b><button disabled={!bookAvailable} onClick={()=>setBookOpen(v=>!v)}>{!bookAvailable?tx(lang,"🔒 הספר ייפתח בסיום הטיול","🔒 Book opens after the trip"):tx(lang,bookOpen?"חזרה למסע":"ספר הזיכרונות המשפחתי",bookOpen?"Back to journey":"Family memory book")}</button></div>}
 {bookOpen&&bookAvailable&&<Memory experience={experience} setExperience={setExperience} setView={setView} t={t} dir={dir} lang={lang} familyId={familyId} participantView/>}
 {chromeless&&<div className="journeyGreeting"><h2>{p.welcomeGreeting(name)}</h2><p>{experienceName}</p></div>}
 <div className="participantHeader"><div><small>{experienceName}</small><h2>{finished?p.journeyComplete:p.missionOf(idx+1,flow.length)}</h2></div><div className={"pointsBadge "+(bump?"bump":"")}>{prog.points||0}<small>PTS</small></div></div>
 {firebaseConfigured&&pushSupported&&pushState!=="on"&&<button className="pushEnable" disabled={pushState==="asking"} onClick={enableNotifications}>🔔 {pushState==="asking"?p.asking:p.enableNotifications}</button>}
 {latestMessage&&<div className="orgMessage"><span>📣 {latestMessage.text}</span><button onClick={()=>setDismissed(d=>[...d,latestMessage.id])}>✕</button></div>}
 {experience.paused&&!finished&&<div className="pausedBanner">⏸ {p.pausedByOrganizer}</div>}
 <div className="journeyProgressBar"><div className="journeyProgressFill" style={{width:`${progressPct}%`}}></div></div>
 <CoordinationPanel experience={experience} uid={uid} name={name} votes={locationVotes} lang={lang}/>
 {familyPuzzle&&!finished&&(unlockedPuzzlePieces.size===0
  ?<div className="puzzleIntro"><span aria-hidden="true">🧩</span><div><b>{tx(lang,"הפאזל המשפחתי","Your family puzzle")}</b><p>{txf(lang,"השלימו את המשימות לאורך הטיול כדי לחשוף את {0} החלקים של התמונה המשפחתית. התמונה המלאה תופיע בסוף ובספר הזיכרונות.","Complete the missions along the trip to reveal the {0} pieces of your family picture. The whole picture appears at the end and in the memory book.",puzzleTotal)}</p></div></div>
  :<p className="puzzleIntroCompact">🧩 {txf(lang,"הפאזל המשפחתי: {0} מתוך {1} חלקים נחשפו","Family puzzle: {0} of {1} pieces revealed",unlockedPuzzlePieces.size,puzzleTotal)}</p>)}
 <ParticipantJourneyMap experience={experience} flow={flow} prog={prog} idx={idx} finished={finished} lang={lang} p={p} missionDayLocked={missionDayLocked} onOpenMission={(m,isActive)=>{
   if(isActive){setMissionPopupOpen(true);return}
   const doneAlready=(prog.completedMissionIds||[]).includes(m.id);
   if(doneAlready&&(m.type==="photo"||m.type==="video")){setRevisitMission(m);return}
   setViewingMission(m);
 }}/>
 {chromeless&&!!experience.startDate&&(experience.adultsCount>0||experience.childrenCount>0)&&<div className="familyPassport">
  <div className="journeySectionTitle">{p.familyPassportTitle}</div>
  <div className="familyIcons">
   {Array.from({length:myFamily?.adults??experience.adultsCount??0}).map((_,i)=><span key={"a"+i}>🧑</span>)}
   {Array.from({length:myFamily?.children??experience.childrenCount??0}).map((_,i)=><span key={"c"+i}>🧒</span>)}
  </div>
 </div>}
 {chromeless&&(experience.flights||[]).length>0&&<div className="flightsSection">
  <div className="journeySectionTitle">{p.ourFlightsTitle}</div>
  {experience.flights.map(f=>{
   const dirLabel={outbound:p.flightOutbound,return:p.flightReturn,internal:p.flightInternal}[f.direction]||f.direction;
   return <div className="flightItem" key={f.id}>
    <b>{f.flightNumber}</b>
    <span>{f.date?formatStopDate(f.date,lang):""}{f.time?" · "+f.time:""}</span>
    <small className={"flightDirTag "+f.direction}>{dirLabel}</small>
   </div>;
  })}
 </div>}
 {chromeless&&<button type="button" className="printJourneyBtn noPrint" onClick={()=>window.print()}>🖨 {p.downloadJourneyPdf}</button>}
 {finished&&<div className="finishCard viewFade" key="finish"><div className="confetti">{Array.from({length:16}).map((_,i)=><span key={i}></span>)}</div><div className="finishIcon">🏆</div><h2>{p.journeyCompleteTitle}</h2><p>{p.journeyCompleteSub}</p>{badges.length>0&&<div className="badgeRow">{badges.map(b=><div className="badge" key={b.id} title={b.label}><span>{b.icon}</span><small>{b.label}</small></div>)}</div>}<button className="primary" disabled={!bookAvailable} onClick={()=>document.getElementById("finished-memory-book")?.scrollIntoView({behavior:"smooth"})}>{p.openMemoryBook}</button><div id="finished-memory-book" className="finishedMemoryBook"><Memory experience={experience} setExperience={setExperience} setView={setView} t={t} dir={dir} lang={lang} familyId={familyId} participantView/></div></div>}
 {chromeless&&typeof document!=="undefined"&&createPortal(<nav dir={dir} className="participantBottomNav">
  <button type="button" className="navBtn" onClick={goHome}>🏠<span>{p.navHome}</span></button>
  <button type="button" className="navBtn" onClick={()=>setPassportOpen(true)}>🛂<span>{p.navPassport}</span></button>
  <button type="button" className="navBtn" onClick={()=>setAlbumOpen(true)}>🖼️<span>{p.navPhotos}</span></button>
  <button type="button" className="navBtn" onClick={()=>setHelpOpen(true)}>❓<span>{p.navHelp}</span></button>
 </nav>,document.body)}
 {passportOpen&&typeof document!=="undefined"&&createPortal(<div dir={dir} className="missionPopupOverlay" role="presentation" onClick={()=>setPassportOpen(false)}><div className="missionPopupCard passportCard" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button type="button" className="missionPopupClose" aria-label={tx(lang,"סגירה","Close")} onClick={()=>setPassportOpen(false)}>×</button>
  <div className="passportCrest">🛂</div>
  <div className="missionPopupMeta">{p.passportKicker}</div>
  <h3>{experienceName}</h3>
  <div className="passportStampsHead"><span>{p.passportStampsTitle}</span><small>{p.stampsCount(earnedStamps.length)}</small></div>
  {earnedStamps.length===0
   ? <p className="passportEmpty">{p.passportEmptyHint}</p>
   : <div className="passportStampGrid">{earnedStamps.map(m=><div className="passportStamp" key={m.id}><span className="passportStampIcon">{stampIcons[m.type]||"⭐"}</span><b>{m.day?routeLabels(lang).day(m.day):m.title}</b></div>)}</div>}
  {badges.length>0&&<div className="badgeRow">{badges.map(b=><div className="badge" key={b.id} title={b.label}><span>{b.icon}</span><small>{b.label}</small></div>)}</div>}
  {familyPuzzle?.url&&(()=>{
    const cols=4,rows=Math.ceil(puzzleTotal/cols);
    return <div className="familyPuzzleSection">
     <div className="passportStampsHead"><span>{p.familyPuzzleTitle}</span><small>{p.puzzlePiecesCount(unlockedPuzzlePieces.size,puzzleTotal)}</small></div>
     <div className="familyPuzzleGrid" style={{gridTemplateColumns:`repeat(${cols},1fr)`,"--tile-ar":(familyPuzzle.aspect||cols/rows)*rows/cols}}>
      {Array.from({length:puzzleTotal},(_,gridIdx)=>gridIdx).map(gridIdx=>{
       const n=pieceAtGridIndex(familyPuzzle.layout,puzzleTotal,gridIdx);
       const col=gridIdx%cols,row=Math.floor(gridIdx/cols);
       const unlocked=unlockedPuzzlePieces.has(n);
       return <div className={"puzzleTile "+(unlocked?"":"locked")} key={gridIdx}>
        <div className="puzzleTileImage" style={{backgroundImage:`url(${familyPuzzle.url})`,backgroundSize:`${cols*100}% ${rows*100}%`,backgroundPosition:`${cols>1?col/(cols-1)*100:0}% ${rows>1?row/(rows-1)*100:0}%`}}/>
        {!unlocked&&<div className="puzzleLock">🔒</div>}
       </div>;
      })}
     </div>
     {unlockedPuzzlePieces.size===puzzleTotal&&<p className="puzzleCompleteText">{p.puzzleCompleteText}</p>}
    </div>;
   })()}
 </div></div>,document.body)}
 {flyingPiece&&familyPuzzle?.url&&typeof document!=="undefined"&&createPortal((()=>{
   const cols=4,rows=Math.ceil(puzzleTotal/cols);
   const gridIdx=gridIndexForPiece(familyPuzzle.layout,puzzleTotal,flyingPiece);
   const col=gridIdx%cols,row=Math.floor(gridIdx/cols);
   return <div className="puzzleFlyPiece" style={{height:Math.round(82/((familyPuzzle.aspect||cols/rows)*rows/cols)),backgroundImage:`url(${familyPuzzle.url})`,backgroundSize:`${cols*100}% ${rows*100}%`,backgroundPosition:`${cols>1?col/(cols-1)*100:0}% ${rows>1?row/(rows-1)*100:0}%`}}/>;
 })(),document.body)}
 {confettiKey>0&&<Confetti key={confettiKey}/>}
 {albumOpen&&typeof document!=="undefined"&&createPortal(<div dir={dir} className="missionPopupOverlay" role="presentation" onClick={()=>setAlbumOpen(false)}><div className="missionPopupCard albumCard" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button type="button" className="missionPopupClose" aria-label={tx(lang,"סגירה","Close")} onClick={()=>setAlbumOpen(false)}>×</button>
  <h3>{p.albumTitle}</h3>
  {(()=>{const mine=coverMedia.filter(m=>familyId||m.uid===uid);return mine.length===0
   ? <p className="passportEmpty">{p.albumEmpty}</p>
   : <div className="albumGrid">{mine.filter(m=>m.uid===uid||!blocked.includes(m.uid)).map(m=><div key={m.id} className="albumThumbWrap"><a href={m.downloadURL} target="_blank" rel="noopener noreferrer" className="albumThumb">{m.contentType?.startsWith("video/")?<video src={m.downloadURL} muted/>:<img src={m.downloadURL} alt={m.missionTitle||""}/>}</a>{m.uid!==uid&&<button type="button" className="albumReport" aria-label={tx(lang,"דיווח על התמונה","Report this photo")} title={tx(lang,"דיווח על התמונה","Report this photo")} onClick={()=>reportItem("media",m)}>⚑</button>}</div>)}</div>;})()}
 </div></div>,document.body)}
 {helpOpen&&typeof document!=="undefined"&&createPortal(<div dir={dir} className="missionPopupOverlay" role="presentation" onClick={()=>setHelpOpen(false)}><div className="missionPopupCard" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button type="button" className="missionPopupClose" aria-label={tx(lang,"סגירה","Close")} onClick={()=>setHelpOpen(false)}>×</button>
  <div className="passportCrest">❓</div>
  <h3>{p.helpTitle}</h3>
  <p className="participantInstruction">{p.helpText1}</p>
  <p className="participantInstruction">{p.helpText2}</p>
  <p className="participantInstruction">{p.helpText3}</p>
  <button className="primary" onClick={()=>setHelpOpen(false)}>{p.helpGotIt}</button>
 </div></div>,document.body)}
 {missionPopupOpen&&mission&&!finished&&typeof document!=="undefined"&&createPortal(<div dir={dir} className="missionPopupOverlay" role="presentation" onClick={()=>setMissionPopupOpen(false)}><div className="missionPopupCard" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button type="button" className="missionPopupClose" aria-label={tx(lang,"סגירה","Close")} onClick={()=>setMissionPopupOpen(false)}>×</button>{mission.day?<div className="missionPopupBadge">{mission.day}</div>:null}{popupMeta(mission,lang)&&<div className="missionPopupMeta">{popupMeta(mission,lang)}</div>}{(()=>{const stay=staysDomain.isHotelMission(mission)?null:staysDomain.stayForMission(experience,mission);return stay&&<a className="missionStay" href={staysDomain.stayNavUrl(stay)} target="_blank" rel="noopener noreferrer">🏨 <span>{tx(lang,"המלון ביעד הזה:","Your hotel here:")} <b>{stay.name}</b></span><i>🧭 {tx(lang,"ניווט","Directions")}</i></a>})()}<div className="missionType">{missionLabelsFor(lang)[mission.type]||mission.type}</div><h3>{mission.title}</h3><div className="missionActionBox"><span>{tx(lang,"מה עושים?","What to do")}</span><b>{missionAction(mission,lang,tx)}</b>{mission.summary&&mission.summary!==mission.text&&<small dir="auto">{mission.summary}</small>}</div>{familyPuzzle&&Number(mission.puzzlePiece)>0&&<p className="missionPuzzleLine">🧩 {txf(lang,"השלמת המשימה חושפת את חלק {0} מתוך {1} של הפאזל המשפחתי.","Completing this mission reveals piece {0} of {1} of your family puzzle.",mission.puzzlePiece,puzzleTotal)}</p>}<p className="participantInstruction">{participantHint(mission,lang,tx)}</p><p><LinkifiedText text={mission.text} destination={mission.destination}/></p>{mission.hotel&&<div className="journeyStopHotel">🏨 {mission.hotel}</div>}{navUrl(mission)&&<a className="journeyNavigateBtn" href={navUrl(mission)} target="_blank" rel="noopener noreferrer">🧭 {p.navigate}</a>}
 {missionDayLocked&&<div className="dayLockedNotice">🔒 {p.missionDayLockedHint(missionUnlocksOn?formatStopDate(localDateKey(missionUnlocksOn),lang):"")}</div>}
 {!missionDayLocked&&<>
 {(mission.type==="photo"||mission.type==="video")&&<div className="uploadChoiceGrid">
  <label className="uploadChoiceCard"><input type="file" accept={mission.type==="photo"?"image/*":"video/*"} multiple onChange={e=>{stageFiles([...e.target.files],mission,files,setFiles,setUploadNotice);e.target.value=""}}/><span className="uploadChoiceIcon">🖼️</span><b>{p.chooseFromGallery}</b><small>{p.chooseFromGalleryHint}</small></label>
  <label className="uploadChoiceCard"><input type="file" accept={mission.type==="photo"?"image/*":"video/*"} capture="environment" onChange={e=>{stageFiles([...e.target.files],mission,files,setFiles,setUploadNotice);e.target.value=""}}/><span className="uploadChoiceIcon">📷</span><b>{p.takeNewMedia}</b><small>{p.takeNewMediaHint}</small></label>
 </div>}
 {(mission.type==="photo"||mission.type==="video")&&files.length>0&&<ul className="uploadStagedList">{files.map((f,i)=><li key={f.name+i}><span>✓ {f.name}</span><button type="button" onClick={()=>setFiles(files.filter((_,x)=>x!==i))} aria-label={tx(lang,"הסרה","Remove")}>×</button></li>)}</ul>}
 {(mission.type==="photo"||mission.type==="video")&&uploadNotice&&<div className="uploadNotice">{uploadNotice}</div>}
 {(mission.type==="photo"||mission.type==="video")&&<small className="uploadLimitNote">{p.uploadLimitNote}</small>}
 {mission.type==="quiz"&&<>
 <div className={"choiceGrid "+(quizFeedback==="wrong"?"quizShake":"")}>{(mission.options||[]).map(opt=><button key={opt} type="button" aria-pressed={quizAnswer===opt} disabled={busy||!!quizFeedback} className={quizAnswer===opt?"selected "+(quizFeedback||""):""} onClick={()=>evaluateQuiz(opt)}>{opt}</button>)}</div>
 {quizFeedback==="wrong"&&<div className="quizFeedbackMsg wrong">✗ {p.wrongAnswer}</div>}
 {quizFeedback==="correct"&&<div className="quizFeedbackMsg correct">✓ {p.correctAnswer}</div>}
 {quizWrongAttempts>0&&!quizFeedback&&<div className="quizPenaltyHint">{p.pointsReduced(Math.round((1-Math.pow(0.9,quizWrongAttempts))*100))}</div>}
</>}{mission.type==="map"&&<>
 {hasGpsCheckpoint&&<div className="mapMock gpsReal">📍<span>{locStatus==="checking"?p.checkingLocation:locStatus?.within?p.arrived:locStatus?p.metersAway(Math.round(locStatus.distance)):p.getToCheckpoint}</span><button type="button" disabled={locStatus==="checking"} onClick={checkLocation}>{p.checkMyLocation}</button></div>}
 {hasQrCheckpoint&&<div className="qrScanBox">
  {qrVerified&&<div className="qrVerifiedMsg">✅ {p.qrVerified}</div>}
  <video ref={videoRef} playsInline muted className="qrVideo" style={{display:scanning?"block":"none"}}></video>
  <canvas ref={canvasRef} style={{display:"none"}}></canvas>
  {!qrVerified&&(scanning?<button type="button" onClick={stopScan}>{p.stopScanning}</button>:<button type="button" onClick={startScan}>📷 {p.scanQrCode}</button>)}
 </div>}
 {!hasGpsCheckpoint&&!hasQrCheckpoint&&<div className="mapMock">📍<span>{p.locationCheckpoint}</span></div>}
</>}{mission.type==="puzzle"&&<div className="puzzleBox">🧩<input value={puzzleAnswer} placeholder={p.puzzleAnswerPlaceholder} onChange={e=>setPuzzleAnswer(e.target.value)}/></div>}
 {mission.type==="note"&&<><textarea className="noteInput" maxLength={2000} placeholder={p.writeMemory} value={noteText} onChange={e=>setNoteText(e.target.value)}/></>}
 {mission.type==="branch"&&(mission.organizerDecides
  ? <div className="branchWaiting">⏳ {p.waitingForOrganizerDecision}</div>
  : <div className="branchChoices">{(mission.options||[]).map(o=><button key={o.id} type="button" className="branchChoiceBtn" disabled={busy||experience.paused} onClick={()=>chooseBranch(o)}>{o.label}</button>)}</div>)}
 {mission.type==="story"&&mission.organizerDecides&&(()=>{
    const decided=experience.locationDecisions?.[mission.id];
    if(decided&&decided.length){
     return <div className="branchWaiting">⏳ {p.waitingForOrganizerDecision}</div>;
    }
    if(mission.isAttractionsPoll){
     const myVoteIds=locationVotes.find(v=>v.id===`${uid}_${mission.id}`)?.optionIds||[];
     return <div className="locationPoll">
      {(mission.options||[]).map(o=>{
       const count=locationVotes.filter(v=>v.missionId===mission.id&&(v.optionIds||[]).includes(o.id)).length;
       const myVote=myVoteIds.includes(o.id);
       return <button key={o.id} type="button" className={"locationPollOption "+(myVote?"selected":"")} onClick={()=>voteLocation(o.id)}>
        <b>{o.name}</b>{o.why&&<span>{o.why}</span>}
        <div className="locationPollOptionFooter">{o.url&&<BookingLink className="locationPollLink" href={safeHref(o.url)} destination={mission.destination} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>🔗 {p.viewOption}</BookingLink>}<small>{p.votesCount(count)}</small></div>
       </button>;
      })}
      <p className="locationPollHint">{p.locationPollHint}</p>
     </div>;
    }
    // Hotel-type mission (a poll, or the organizer's own already-chosen pick above) - participants
    // can always vote for a listed option or add their own suggestion; the organizer reviews
    // everything (including write-ins) and makes the final call in Runtime.
    const myVoteIds=locationVotes.find(v=>v.id===`${uid}_${mission.id}`)?.optionIds||[];
    const allOptions=[...(mission.options||[]),...customOptionsFor(mission.id)];
    return <div className="locationPoll">
     {allOptions.map(o=>{
      const count=locationVotes.filter(v=>v.missionId===mission.id&&(v.optionIds||[]).includes(o.id)).length;
      const myVote=myVoteIds.includes(o.id);
      return <button key={o.id} type="button" className={"locationPollOption "+(myVote?"selected":"")} onClick={()=>voteLocation(o.id,o.id.startsWith("custom-")?o:undefined)}>
       <b>{o.name}</b>{o.why&&<span>{o.why}</span>}
       <div className="locationPollOptionFooter">{o.url&&<BookingLink className="locationPollLink" href={safeHref(o.url)} destination={mission.destination} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>🔗 {p.viewOption}</BookingLink>}<small>{p.votesCount(count)}</small></div>
      </button>;
     })}
     <div className="locationPollSuggest">
      <input value={suggestText} maxLength={100} placeholder={p.suggestYourOwn} onChange={e=>setSuggestText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&suggestCustomHotel()}/>
      <button type="button" disabled={!suggestText.trim()} onClick={suggestCustomHotel}>{p.suggestButton}</button>
     </div>
     <p className="locationPollHint">{p.locationPollHint}</p>
    </div>;
   })()}
 {mission.type!=="branch"&&!(mission.type==="story"&&mission.organizerDecides)&&<div className="mission">{p.reward}: {mission.reward||`${mission.points||100} pts`}</div>}
 {mission.type!=="branch"&&mission.type!=="quiz"&&!(mission.type==="story"&&mission.organizerDecides)&&<>{busy&&(mission.type==="photo"||mission.type==="video")&&<div className="uploadProgress"><div style={{width:`${pct}%`}}></div><span>{pct}%</span></div>}<button className="primary" disabled={busy||experience.paused} onClick={complete}>{busy?p.saving:p.completeContinue}</button></>}
 <div className="missionSafety"><span>{tx(lang,"⚠ שמרו על בטיחות. משימה שלא מרגישה בטוחה או נוחה, אפשר לדלג עליה.","⚠ Stay safe. If a mission doesn't feel safe or comfortable, you can skip it.")}</span><button type="button" className="skipMissionBtn" disabled={busy||experience.paused} onClick={skipMission}>⏭ {tx(lang,"דילוג על המשימה","Skip this mission")}</button></div>
 </>}</div></div>,document.body)}
 {revisitMission&&typeof document!=="undefined"&&createPortal(<div dir={dir} className="missionPopupOverlay" role="presentation" onClick={()=>setRevisitMission(null)}><div className="missionPopupCard" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button type="button" className="missionPopupClose" aria-label={tx(lang,"סגירה","Close")} onClick={()=>setRevisitMission(null)}>×</button>{revisitMission.day?<div className="missionPopupBadge">{revisitMission.day}</div>:null}{popupMeta(revisitMission,lang)&&<div className="missionPopupMeta">{popupMeta(revisitMission,lang)}</div>}<div className="missionType">{missionLabelsFor(lang)[revisitMission.type]||revisitMission.type}</div><h3>{revisitMission.title}</h3><div className="missionPopupStatus done">✓ {p.missionDoneHint}</div><p className="participantInstruction">{p.revisitUploadHint}</p>{revisitMission.hotel&&<div className="journeyStopHotel">🏨 {revisitMission.hotel}</div>}{navUrl(revisitMission)&&<a className="journeyNavigateBtn" href={navUrl(revisitMission)} target="_blank" rel="noopener noreferrer">🧭 {p.navigate}</a>}
  <div className="uploadChoiceGrid">
   <label className="uploadChoiceCard"><input type="file" accept={revisitMission.type==="photo"?"image/*":"video/*"} multiple onChange={e=>{stageFiles([...e.target.files],revisitMission,revisitFiles,setRevisitFiles,setRevisitNotice);e.target.value=""}}/><span className="uploadChoiceIcon">🖼️</span><b>{p.chooseFromGallery}</b><small>{p.chooseFromGalleryHint}</small></label>
   <label className="uploadChoiceCard"><input type="file" accept={revisitMission.type==="photo"?"image/*":"video/*"} capture="environment" onChange={e=>{stageFiles([...e.target.files],revisitMission,revisitFiles,setRevisitFiles,setRevisitNotice);e.target.value=""}}/><span className="uploadChoiceIcon">📷</span><b>{p.takeNewMedia}</b><small>{p.takeNewMediaHint}</small></label>
  </div>
  {revisitFiles.length>0&&<ul className="uploadStagedList">{revisitFiles.map((f,i)=><li key={f.name+i}><span>✓ {f.name}</span><button type="button" onClick={()=>setRevisitFiles(revisitFiles.filter((_,x)=>x!==i))} aria-label={tx(lang,"הסרה","Remove")}>×</button></li>)}</ul>}
  {revisitNotice&&<div className="uploadNotice">{revisitNotice}</div>}
  {revisitBusy&&<div className="uploadProgress"><div style={{width:`${revisitPct}%`}}></div><span>{revisitPct}%</span></div>}
  <button className="primary" disabled={revisitBusy||!revisitFiles.length} onClick={uploadMoreForRevisit}>{revisitBusy?p.saving:p.uploadMorePhotos}</button>
  <small className="uploadLimitNote">{p.uploadLimitNote}</small>
 </div></div>,document.body)}
 {viewingMission&&typeof document!=="undefined"&&createPortal(<div dir={dir} className="missionPopupOverlay" role="presentation" onClick={()=>setViewingMission(null)}><div className="missionPopupCard" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button type="button" className="missionPopupClose" aria-label={tx(lang,"סגירה","Close")} onClick={()=>setViewingMission(null)}>×</button>{viewingMission.day?<div className="missionPopupBadge">{viewingMission.day}</div>:null}{popupMeta(viewingMission,lang)&&<div className="missionPopupMeta">{popupMeta(viewingMission,lang)}</div>}<div className="missionType">{missionLabelsFor(lang)[viewingMission.type]||viewingMission.type}</div><h3>{viewingMission.title}</h3><p><LinkifiedText text={viewingMission.text} destination={viewingMission.destination}/></p>{viewingMission.hotel&&<div className="journeyStopHotel">🏨 {viewingMission.hotel}</div>}{navUrl(viewingMission)&&<a className="journeyNavigateBtn" href={navUrl(viewingMission)} target="_blank" rel="noopener noreferrer">🧭 {p.navigate}</a>}<div className={"missionPopupStatus "+((prog.completedMissionIds||[]).includes(viewingMission.id)?"done":"locked")}>{(prog.completedMissionIds||[]).includes(viewingMission.id)?`✓ ${p.missionDoneHint}`:`🔒 ${p.missionLockedHint}`}</div></div></div>,document.body)}
 </BookingProvider>;

 const joinForm=<div className="participantJoin"><div className="participantJoinMark" aria-hidden="true"><span></span><span></span><span></span></div><div className="participantJoinEyebrow">MORIVO · EXPERIENCE</div><h2>{p.joinTitle}</h2>{familyName&&<p>{familyName}</p>}<p className="joinInstructions">{code?tx(lang,"הקוד כבר מוכן. כתבו את השם שיופיע למארגן ולחצו על הצטרפות.","Your code is ready. Enter the name the organizer should see, then join."):tx(lang,"קיבלתם קישור או קוד מהמארגן? הזינו שם וקוד כדי להתחיל. אין צורך ליצור חשבון.","Enter your name and the code from your organizer to get started. No account is needed.")}</p><label htmlFor="participant-name">{p.yourName}</label><input id="participant-name" autoComplete="name" value={name} placeholder={p.namePlaceholder} onChange={e=>setName(e.target.value)}/><label htmlFor="participant-code">{p.joinCode}</label><input id="participant-code" autoCapitalize="characters" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} onKeyDown={e=>e.key==="Enter"&&join()}/>{!termsDone&&<div className="joinTerms"><TermsPoints lang={lang}/><TermsCheckbox lang={lang} checked={termsChecked} onChange={setTermsChecked} id="join-terms"/></div>}<div className="actions centerActions"><button className="primary" disabled={joining} onClick={join}>{joining?p.joining:p.joinBtn}</button></div></div>;

 const portalLangSwitch=<LangSwitcher country={country} selectLang={selectLang} label={tx(lang,"שינוי שפה","Change language")} className="portalLangSwitch"/>;

 if(chromeless){
  return <div className="portalShell" dir={dir} style={{backgroundImage:portalBg}}><div className="portalCard">{portalLangSwitch}{!portal&&<div className="tag">{p.tag}</div>}{joined?joinedContent:joinForm}</div></div>;
 }

 return <section className="panel narrow" dir={dir}><div className="tag">{p.tag}</div>{joined?joinedContent:joinForm}
 <div className="actions centerActions"><button onClick={()=>setView("runtime")}>{p.organizerRuntime}</button></div></section>
}

function Confetti(){
 const pieces=useMemo(()=>Array.from({length:26},(_,i)=>({
  left:Math.random()*100,
  delay:Math.random()*0.25,
  duration:1+Math.random()*0.6,
  rotate:Math.random()*360,
  color:["#7c3aed","#ec4899","#f97316","#22c55e","#3b82f6","#efc186"][i%6],
 })),[]);
 return typeof document!=="undefined"?createPortal(<div className="confettiLayer" aria-hidden="true">
  {pieces.map((c,i)=><span key={i} className="confettiPiece" style={{left:`${c.left}%`,animationDelay:`${c.delay}s`,animationDuration:`${c.duration}s`,background:c.color,transform:`rotate(${c.rotate}deg)`}}/>)}
 </div>,document.body):null;
}
