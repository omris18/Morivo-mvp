"use client";
import familyJourney from "../functions/familyJourney";
import {safeHref} from "../lib/safeUrl";
import FamilyEditor from "./FamilyEditor";
import {TYPE_OPTIONS} from "../lib/tripTypes";
const WIZARD_KEY="morivo_wizard_form";
import {LockedFeatures} from "./SampleUpgrade";
import {startsAsSample,sampleFlow,SAMPLE_MISSION_LIMIT,MAX_TRIP_DAYS} from "../lib/plans";
import familiesDomain from "../functions/families";
import PhotoJourney from "./PhotoJourney";
import CelebrationPhotoPicker from "./CelebrationPhotoPicker";
import CalendarField from "./CalendarField";
import {NightsInput} from "./FamilyAccommodation";
import staysDomain from "../functions/stays";
import {ensureTerms} from "../lib/terms";
import {useEffect,useRef,useState} from "react";
import {httpsCallable} from "firebase/functions";
import {firebaseConfigured,functions} from "../lib/firebase";
import {createExperienceRemote,ensureUser,subscribeSiteAsset,generateBrandImageRemote,saveWizardDraftRemote,finalizeWizardDraftRemote} from "../lib/morivoData";
import {showToast} from "../lib/toast";
import {LANGS} from "../lib/i18n";
import {tx,txf} from "../lib/i18n";

function CircularProgress({pct}){
 const clamped=Math.max(0,Math.min(100,pct)),r=42,c=2*Math.PI*r;
 return <div className="circularProgress" role="progressbar" aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}>
  <svg viewBox="0 0 100 100">
   <defs><linearGradient id="circularProgressGradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#7d5cff"/><stop offset="100%" stopColor="#ffb648"/></linearGradient></defs>
   <circle className="circularProgressTrack" cx="50" cy="50" r={r} fill="none" strokeWidth="8"/>
   <circle className="circularProgressFill" cx="50" cy="50" r={r} fill="none" strokeWidth="8" strokeDasharray={c} strokeDashoffset={c*(1-clamped/100)} strokeLinecap="round"/>
  </svg>
  <span className="circularProgressLabel">{Math.round(clamped)}%</span>
 </div>;
}
const DURATION_OPTIONS={
 en:["30 minutes","1 hour","2-3 hours","Half day (4-5 hours)","Full day"],
 he:["30 דקות","שעה","2-3 שעות","חצי יום (4-5 שעות)","יום שלם"],
 de:["30 Minuten","1 Stunde","2-3 Stunden","Halbtags (4-5 Stunden)","Ganztags"],
 pl:["30 minut","1 godzina","2-3 godziny","Pół dnia (4-5 godzin)","Cały dzień"],
 el:["30 λεπτά","1 ώρα","2-3 ώρες","Μισή μέρα (4-5 ώρες)","Ολόκληρη μέρα"],
 hu:["30 perc","1 óra","2-3 óra","Fél nap (4-5 óra)","Egész nap"],
 ja:["30分","1時間","2〜3時間","半日(4〜5時間)","1日"],
 it:["30 minuti","1 ora","2-3 ore","Mezza giornata (4-5 ore)","Giornata intera"],
 th:["30 นาที","1 ชั่วโมง","2-3 ชั่วโมง","ครึ่งวัน (4-5 ชั่วโมง)","เต็มวัน"]
};

// The date n days after an ISO date (YYYY-MM-DD), as an ISO date.
function addDaysISO(iso,n){
 if(!iso)return undefined;
 const d=new Date(iso+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);
 return d.toISOString().slice(0,10);
}
function daysBetween(start,end){
 if(!start||!end)return 0;
 const diff=Math.round((new Date(end+"T00:00:00")-new Date(start+"T00:00:00"))/86400000)+1;
 return diff>0?diff:0;
}
function defaultForm(){
 return {prompt:"",type:"",location:"",duration:"",startDate:"",endDate:"",people:"",peopleDetails:"",hotelBooked:false,findCar:false,car:{luggage:"2",transmission:"any",size:"family",pickupDate:"",returnDate:"",pickupPlace:""},interests:[],adults:"2",children:"0",childrenAges:[],families:[{id:"family-1",name:"משפחה 1",adults:2,children:0,childrenAges:[],rooms:1}],destinations:[],departure:""};
}
function generateDraft(f){
 const subject=f.prompt.trim()||"your experience";
 const loc=f.location.trim();
 return [
  {id:"story-"+Date.now(),type:"story",title:"The Beginning",text:`Open ${subject}${loc?` in ${loc}`:""} with a personal moment that brings everyone into the story.`,reward:"First chapter unlocked",points:50},
  {id:"photo-"+(Date.now()+1),type:"photo",title:"Capture the Moment",text:"Take one photo that could only belong to this group and this experience.",reward:"Memory captured",points:100},
  {id:"map-"+(Date.now()+2),type:"map",title:"Find the Next Chapter",text:`Reach a meaningful checkpoint${loc?` in ${loc}`:""} and discover what comes next.`,reward:"Route unlocked",points:120},
  {id:"quiz-"+(Date.now()+3),type:"quiz",title:"How Well Do You Know Each Other?",text:"Answer a playful question about the people sharing this experience.",reward:"Team bonus",points:100},
  {id:"puzzle-"+(Date.now()+4),type:"puzzle",title:"Piece of the Story",text:"Complete the challenge to reveal another piece of your shared story.",reward:"Puzzle piece",points:150},
  {id:"photo-"+(Date.now()+5),type:"photo",title:"The Unexpected One",text:"Capture something surprising, funny or beautiful that nobody planned.",reward:"Hidden memory",points:120},
  {id:"story-"+(Date.now()+6),type:"story",title:"One Thing to Remember",text:"Choose the moment from this experience you never want to forget.",reward:"Memory Book chapter",points:160}
 ];
}

export default function AICreator({setExperience,setView,setActiveId,user,isMaster,lang,t,dir,experience,activeId}){
 // A free sample (functions/plans.js): the AI writes the first missions only.
 const [asSample]=useState(()=>startsAsSample(isMaster));
 const termsOkRef=useRef(false);
 const a=t.aiCreator;
 // A "Save as draft" click on an earlier visit persists the in-progress wizard state onto the
 // experience doc (see saveWizardDraftRemote) - openExperience(x,"ai") from the dashboard sets
 // both `experience` and `activeId` to that same draft before mounting this component, so only
 // that exact combination (never a stale leftover from something else that was open before)
 // counts as resuming. Captured once on mount: this component doesn't re-hydrate mid-session if
 // the props change later (e.g. after this very save), since that would stomp on live edits.
 const [resumedDraft]=useState(()=>(experience?.wizardDraft&&experience?.id&&experience.id===activeId)?experience:null);
 const [draftId,setDraftId]=useState(()=>resumedDraft?.id||null);
 const [savingDraft,setSavingDraft]=useState(false);
 const [draftSavedAt,setDraftSavedAt]=useState(null);
 const [portraitFile,setPortraitFile]=useState(null);
 // What was typed on this device is kept as it's typed (WIZARD_KEY): if the app, the phone or
 // the browser closes before anything is saved, the form comes back on the next visit.
 const [restored]=useState(()=>{if(resumedDraft)return null;try{const v=JSON.parse(localStorage.getItem(WIZARD_KEY)||"null");return v&&Date.now()-v.savedAt<14*864e5&&v.form?.prompt?.trim()?v:null}catch{return null}});
 const [form,setForm]=useState(()=>{const f=resumedDraft?.wizardForm?{...defaultForm(),...resumedDraft.wizardForm}:restored?{...defaultForm(),...restored.form}:defaultForm();if(resumedDraft?.wizardForm&&!resumedDraft.wizardForm.families)f.families=[{id:"family-1",name:tx(lang,"משפחה 1","Family 1"),adults:Number(f.adults)||2,children:Number(f.children)||0,childrenAges:f.childrenAges||[],rooms:1}];return f});
 const [building,setBuilding]=useState(false),[step,setStep]=useState(0);
 const [destinationInput,setDestinationInput]=useState("");
 const dragFromIndexRef=useRef(null);
 const [dragOverIndex,setDragOverIndex]=useState(null);
 const TOTAL_STEPS=3;
 const [formStep,setFormStep]=useState(()=>typeof resumedDraft?.wizardStep==="number"?resumedDraft.wizardStep:typeof restored?.formStep==="number"?restored.formStep:1);
 useEffect(()=>{try{if(form.prompt.trim())localStorage.setItem(WIZARD_KEY,JSON.stringify({form,formStep,savedAt:Date.now()}))}catch{}},[form,formStep]);
 useEffect(()=>{if(!restored)return;const id=setTimeout(()=>showToast(tx(lang,"שחזרנו את מה שכתבתם בפעם הקודמת.","We restored what you typed last time."),"success"),700);return()=>clearTimeout(id)},[]);
 const [stepError,setStepError]=useState("");
 const stepTitles=[tx(lang,"מה החוויה שלכם?","What's the experience?"),tx(lang,"מתי ומי מגיעים?","When, and who's coming?"),tx(lang,"מה יהפוך אותה למיוחדת?","What makes it special?")];
 useEffect(()=>{if(formStep>1){const el=document.getElementById("ai-step-heading");el?.scrollIntoView({behavior:"smooth",block:"start"});el?.focus({preventScroll:true})}},[formStep]);
 const [phase,setPhase]=useState(()=>resumedDraft?.wizardPhase==="review"&&resumedDraft?.wizardItinerary?"review":"form");
 const [itinerary,setItinerary]=useState(()=>resumedDraft?.wizardItinerary||null);
 const [planError,setPlanError]=useState(null);
 const [selectedAttractionIds,setSelectedAttractionIds]=useState(()=>new Set(resumedDraft?.wizardSelectedAttractionIds||[]));
 const [selectedHotelIndex,setSelectedHotelIndex]=useState(()=>Number.isFinite(resumedDraft?.wizardSelectedHotelIndex)?resumedDraft.wizardSelectedHotelIndex:-1);
 const [selectedHotelByDestination,setSelectedHotelByDestination]=useState(()=>resumedDraft?.wizardSelectedHotelByDestination||{});
 const [selectedCarIndex,setSelectedCarIndex]=useState(()=>Number.isFinite(resumedDraft?.wizardSelectedCarIndex)?resumedDraft.wizardSelectedCarIndex:0);
 function addDestination(){
  const v=destinationInput.trim();
  if(!v||form.destinations.includes(v))return;
  const destinations=[...form.destinations,v];
  setForm(f=>({...f,destinations,location:destinations.join(", ")}));
  setDestinationInput("");
 }
 function removeDestination(name){
  setForm(f=>{
   const destinations=f.destinations.filter(d=>d!==name);
   return {...f,destinations,location:destinations.join(", ")};
  });
 }
 function reorderDestinations(fromIndex,toIndex){
  if(fromIndex===toIndex)return;
  setForm(f=>{
   const destinations=[...f.destinations];
   const [moved]=destinations.splice(fromIndex,1);
   destinations.splice(toIndex,0,moved);
   return {...f,destinations,location:destinations.join(", ")};
  });
 }
 // A missing field: say what's missing, scroll the screen to that field and mark it, so the
 // organizer sees exactly where to fill in (not only a message somewhere else on the page).
 function flagField(message,selector,step){
  setStepError(message);
  if(step&&step!==formStep)setFormStep(step);
  setTimeout(()=>{
   const el=(typeof selector==="function"?selector():selector?document.querySelector(selector):null)||document.querySelector(".aiFormStep.active");
   if(!el)return;
   el.scrollIntoView({behavior:"smooth",block:"center"});
   const focusable=el.matches("input,textarea,select,button")?el:el.querySelector("input,textarea,select,button");
   setTimeout(()=>focusable?.focus({preventScroll:true}),350);
   const box=el.closest(".aiFormStep > *")||el;
   box.classList.remove("fieldAttention");void box.offsetWidth;box.classList.add("fieldAttention");
   setTimeout(()=>box.classList.remove("fieldAttention"),2600);
  },step&&step!==formStep?60:0);
 }
 // The date that's missing or wrong: the start date first, then the end date.
 const dateField=()=>document.querySelectorAll('.aiFormStep[data-step="2"] .calendarTrigger')[form.startDate&&form.startDate>=familyJourney.dateKey()?1:0];
 function goNext(){
  if(formStep===1&&!form.prompt.trim())return flagField(a.describeFirst,".aiPrompt");
  if(formStep===1&&isMultiDayFamilyTrip&&!String(form.departure||"").trim())return flagField(tx(lang,"מאיפה יוצאים לטיול? כתבו את נקודת היציאה.","Where does the trip start? Enter the starting point."),".departureField input");
  if(formStep===1&&isMultiDayFamilyTrip&&!form.destinations.length)return flagField(a.addDestinationFirst,".destinationInputRow");
  // Before anything is saved: accepting the terms and privacy policy (required checkbox, once).
  if(formStep===1&&!termsOkRef.current){ensureTerms({lang,dir,context:"create"}).then(ok=>{if(ok){termsOkRef.current=true;goNext()}}).catch(()=>{});return}
  // Duration/day count is derived from these dates server-side - leaving them blank (nothing in
  // the UI visually flagged them as required) let a multi-day trip reach planning with no real
  // day count to build from, producing a malformed or single-day plan with no indication why.
  if(formStep===2&&isFamilyTrip){try{familiesDomain.normalizeFamilies(form.families)}catch(e){
   document.querySelectorAll(".familyEditor [data-attention]").forEach(x=>x.removeAttribute("data-attention"));
   const empty=[...document.querySelectorAll(".familyEditor input, .familyEditor select")].find(f=>!String(f.value||"").trim());
   if(empty)empty.setAttribute("data-attention","1");
   return flagField(tx(lang,"יש למלא שם, הרכב וגיל לכל ילד בכל משפחה.",e.message),empty?".familyEditor [data-attention]":".familyEditor")}}
  if(formStep===2&&isMultiDayFamilyTrip&&(!form.startDate||!form.endDate||form.startDate<familyJourney.dateKey()))return flagField(a.addDatesFirst,dateField);
  if(formStep===2&&isMultiDayFamilyTrip&&tripDays>MAX_TRIP_DAYS)return flagField(txf(lang,"אפשר לתכנן טיול של עד {0} ימים. קצרו את התאריכים.","Trips can be planned for up to {0} days. Please shorten the dates.",MAX_TRIP_DAYS),dateField);
  setStepError("");
  const next=Math.min(TOTAL_STEPS,formStep+1);
  setFormStep(next);
  saveDraft({quiet:true,step:next});
 }
 function goBack(){setStepError("");setFormStep(s=>Math.max(1,s-1))}
 const isMultiDayFamilyTrip=LANGS.some(l=>form.type===TYPE_OPTIONS[l][0]);
 const isSingleDayFamilyTrip=LANGS.some(l=>form.type===TYPE_OPTIONS[l][1]);
 const isFamilyTrip=isMultiDayFamilyTrip||isSingleDayFamilyTrip;
 const tripDays=isMultiDayFamilyTrip?daysBetween(form.startDate,form.endDate):0;
 const [heroArt,setHeroArt]=useState(null),[loadingArt,setLoadingArt]=useState(null),[generatingKey,setGeneratingKey]=useState(null);
 const [customHeroArt,setCustomHeroArt]=useState(null),[customLoadingArt,setCustomLoadingArt]=useState(null);
 useEffect(()=>{const a=subscribeSiteAsset("aiCreatorHero",setHeroArt),b=subscribeSiteAsset("bookBuildingHero",setLoadingArt);return()=>{a();b()}},[]);
 const canGenerateArt=!!(form.prompt.trim()&&form.type);
 const artContext=[form.type,form.location.trim(),form.prompt.trim()].filter(Boolean).join(" — ");
 async function generateArt(key,setCustom){
  if(!canGenerateArt)return;
  setGeneratingKey(key);
  try{const url=await generateBrandImageRemote(key,artContext);if(url)setCustom(url)}catch(e){showToast(e.message)}finally{setGeneratingKey(null)}
 }
 const shownHeroArt=customHeroArt,shownLoadingArt=customLoadingArt;
 function setChildrenCount(value){
  const count=Math.max(0,Math.min(8,Number(value)||0));
  setForm(f=>({...f,children:String(count),childrenAges:Array.from({length:count},(_,i)=>f.childrenAges[i]??"")}));
 }
 function setChildAge(index,value){setForm(f=>({...f,childrenAges:f.childrenAges.map((x,i)=>i===index?value:x)}))}
 function toggleInterest(key){
  setForm(f=>({...f,interests:f.interests.includes(key)?f.interests.filter(x=>x!==key):[...f.interests,key]}));
 }
 useEffect(()=>{if(!building)return;const id=setInterval(()=>setStep(x=>Math.min(x+1,a.thinking.length-1)),900);return()=>clearInterval(id)},[building,lang]);
 // The plan step has no discrete "thinking" phrases to count through like building does, so its
 // ring fill is time-based instead - it eases toward 92% and holds there (never claiming 100%
 // until the real response lands) so a long multi-destination trip's longer wait still reads as
 // active progress rather than a stalled bar.
 const [planningPct,setPlanningPct]=useState(0);
 useEffect(()=>{if(phase!=="planning"){setPlanningPct(0);return}const id=setInterval(()=>setPlanningPct(x=>x<92?x+Math.max(0.4,(92-x)*0.03):x),300);return()=>clearInterval(id)},[phase]);
 function baseFields(){
  const needsHotel=isMultiDayFamilyTrip&&!form.hotelBooked;
  const car=isMultiDayFamilyTrip&&form.findCar?{...(form.car||{}),pickupPlace:(form.car?.pickupPlace||"").trim()||(form.destinations||[])[0]||form.location||""}:null;
  return {car,families:isFamilyTrip?familiesDomain.normalizeFamilies(form.families):[],prompt:form.prompt,type:form.type,location:form.location,duration:isMultiDayFamilyTrip?(tripDays?`${tripDays} days`:""):form.duration,startDate:isMultiDayFamilyTrip?form.startDate:null,endDate:isMultiDayFamilyTrip?form.endDate:null,people:isFamilyTrip?String(Number(form.adults||0)+Number(form.children||0)):form.people,peopleDetails:form.peopleDetails,adults:isFamilyTrip?Number(form.adults||0):null,children:isFamilyTrip?Number(form.children||0):null,childrenAges:isFamilyTrip?form.childrenAges.map(Number).filter(Number.isFinite):[],lang,multiDay:isMultiDayFamilyTrip,needsHotel,interests:isFamilyTrip?form.interests:[],destinations:isMultiDayFamilyTrip?form.destinations:[],...(isMultiDayFamilyTrip&&form.destinations.length>1&&form.destinationNights?{destinationNights:form.destinationNights}:{})};
 }
 async function goPlan(){
  // Something missing from an earlier step: go back to that step and point at the field.
  if(!form.prompt.trim())return flagField(a.describeFirst,".aiPrompt",1);
  if(isMultiDayFamilyTrip&&!String(form.departure||"").trim())return flagField(tx(lang,"מאיפה יוצאים לטיול? כתבו את נקודת היציאה.","Where does the trip start? Enter the starting point."),".departureField input",1);
  if(isMultiDayFamilyTrip&&!form.destinations.length)return flagField(a.addDestinationFirst,".destinationInputRow",1);
  if(isMultiDayFamilyTrip&&(!form.startDate||!form.endDate||form.startDate<familyJourney.dateKey()))return flagField(a.addDatesFirst,dateField,2);
  if(!termsOkRef.current){if(!(await ensureTerms({lang,dir,context:"create"}).catch(()=>false)))return;termsOkRef.current=true}
  if(isMultiDayFamilyTrip&&tripDays>MAX_TRIP_DAYS)return flagField(txf(lang,"אפשר לתכנן טיול של עד {0} ימים. קצרו את התאריכים.","Trips can be planned for up to {0} days. Please shorten the dates.",MAX_TRIP_DAYS),dateField,2);
  if(!firebaseConfigured)return showToast(a.needsFirebase);
  setPhase("planning");setPlanError(null);planAutoSaved.current=false;
  saveDraft({quiet:true,inReview:false});
  try{
   await ensureUser();
   const propose=httpsCallable(functions,"proposeItinerary",{timeout:300000});
   const request={...baseFields(),...(asSample?{sample:true}:{})};
   // A Morivo update going out (or a dropped connection) can cut a planning request off - try
   // once more by itself before showing an error.
   const result=await propose(request).catch(err=>{
    if(!/internal|unavailable|deadline-exceeded|aborted/.test(String(err?.code||"")))throw err;
    return propose(request);
   });
   setItinerary(result.data);
   setSelectedAttractionIds(new Set((result.data.attractions||[]).map((_,i)=>i)));
   setSelectedHotelIndex((result.data.hotels||[]).length?0:-1);
   setSelectedHotelByDestination(Object.fromEntries((result.data.hotelsByDestination||[]).map((d)=>[d.destination,d.options?.length?0:-1])));
   setSelectedCarIndex((result.data.cars||[]).length?0:-1);
   setPhase("review");
  }catch(e){
   console.error("Itinerary planning failed",e);
   setPlanError(`${e.code||"error"}: ${e.message||e}`);
   setPhase("form");
  }
 }
 // The plan the AI wrote is saved as a draft on the server as soon as it arrives, so a crash or a
 // lost connection before "approve and build" never loses it (it waits on the dashboard).
 const planAutoSaved=useRef(false);
 useEffect(()=>{if(phase==="review"&&itinerary&&firebaseConfigured&&!planAutoSaved.current){planAutoSaved.current=true;saveDraft({quiet:true})}},[phase,itinerary]);
 function updatePlanStep(stepNum,values){
  setItinerary(it=>({...it,plan:it.plan.map(p=>p.step===stepNum?{...p,...values}:p)}));
 }
 function toggleAttraction(i){
  setSelectedAttractionIds(prev=>{const next=new Set(prev);next.has(i)?next.delete(i):next.add(i);return next});
 }
 function setDestinationHotelIndex(destination,idx){
  setSelectedHotelByDestination(prev=>({...prev,[destination]:idx}));
 }
 // Persists the in-progress wizard - whatever's been filled in so far, and the approved
 // itinerary/selections too once past planning - as an ordinary (draft-status) experience doc,
 // so it shows up on the dashboard and can be resumed later exactly where it was left off.
 // Every save goes into the same server draft (one at a time, so two quick saves never create two
 // drafts). The wizard saves by itself at every "Next", before planning and before building, so
 // an update to Morivo, a lost connection or a closed tab never loses the organizer's work -
 // the draft waits in "My experiences".
 const draftIdRef=useRef(draftId);
 useEffect(()=>{draftIdRef.current=draftId},[draftId]);
 const saveChain=useRef(Promise.resolve());
 function saveDraft(opts={}){
  const run=()=>saveDraftNow(opts);
  saveChain.current=saveChain.current.then(run,run);
  return saveChain.current;
 }
 async function saveDraftNow({quiet=false,step=formStep,inReview=phase==="review",plan=itinerary}={}){
  if(!firebaseConfigured)return quiet?null:showToast(a.needsFirebase);
  if(quiet&&!form.prompt.trim())return null;
  setSavingDraft(true);
  try{
   const u=user||await ensureUser();
   const payload={
    name:form.prompt.trim().split(/[.!?\n]/)[0].slice(0,60)||(tx(lang,"טיוטת חוויה","Experience draft")),
    type:form.type,location:form.location,lang,
    wizardPhase:inReview&&plan?"review":"form",
    wizardStep:step,
    wizardForm:form,
    ...(inReview&&plan?{
     wizardItinerary:plan,
     wizardSelectedAttractionIds:[...selectedAttractionIds],
     wizardSelectedHotelIndex:selectedHotelIndex,
     wizardSelectedHotelByDestination:selectedHotelByDestination,
     wizardSelectedCarIndex:selectedCarIndex,
    }:{}),
   };
   const id=await saveWizardDraftRemote(u.uid,draftIdRef.current,payload);
   if(!draftIdRef.current){draftIdRef.current=id;setDraftId(id);setActiveId(id);}
   setDraftSavedAt(Date.now());
  }catch(e){if(!quiet)showToast(e.message)}finally{setSavingDraft(false)}
 }
 async function build(){
  const hasDestinations=(itinerary?.hotelsByDestination||[]).length>0;
  const approvedItinerary=itinerary?{
   name:itinerary.name,
   plan:itinerary.plan,
   selectedAttractions:(itinerary.attractions||[]).filter((_,i)=>selectedAttractionIds.has(i)),
   ...(hasDestinations?{
    selectedHotels:itinerary.hotelsByDestination.map(d=>{
     const idx=selectedHotelByDestination[d.destination];
     return {destination:d.destination,hotel:idx===-2?{poll:true,candidates:d.options||[]}:idx>=0?{...(d.options||[])[idx],candidates:d.options||[]}:null};
    }),
   }:{
    selectedHotel:selectedHotelIndex===-2?{poll:true,candidates:itinerary.hotels||[]}:selectedHotelIndex>=0?{...(itinerary.hotels||[])[selectedHotelIndex],candidates:itinerary.hotels||[]}:null,
   }),
   ...(itinerary.carRequest&&selectedCarIndex>=0&&(itinerary.cars||[])[selectedCarIndex]?{selectedCar:itinerary.cars[selectedCarIndex],carRequest:itinerary.carRequest}:{}),
  }:null;
  setPhase("building");setBuilding(true);setStep(0);
  const minWait=new Promise(r=>setTimeout(r,Math.max(4200,a.thinking.length*700)));
  let flow,name,usedAI=false,aiError=null,sampleMade=asSample;
  try{
   await ensureUser();
   saveDraft({quiet:true,inReview:true});
   const generate=httpsCallable(functions,"generateExperience",{timeout:400000});
   const buildRequest={...baseFields(),approvedItinerary,...(asSample?{sample:true}:{})};
   const result=await generate(buildRequest).catch(err=>{
    if(!/internal|unavailable|deadline-exceeded|aborted/.test(String(err?.code||"")))throw err;
    return generate(buildRequest);
   });
   flow=result.data.flow;name=result.data.name;usedAI=true;sampleMade=!!result.data.sample;
  }catch(e){
   console.error("AI generation failed, falling back to the draft generator",e);
   aiError=`${e.code||"error"}: ${e.message||e}`;
  }
  if(!flow){
   flow=generateDraft(form);
   if(sampleMade)flow=sampleFlow(flow);
   name=form.prompt.trim().split(/[.!?\n]/)[0].slice(0,48)||"New Experience";
  }
  await minWait;
  const data={families:isFamilyTrip?familiesDomain.normalizeFamilies(form.families):[],name,type:form.type,location:form.location,people:isFamilyTrip?Number(form.adults||0)+Number(form.children||0):Number(form.people||0),story:form.prompt,flow,status:"draft",aiGenerated:usedAI,lang,...(isFamilyTrip?{adultsCount:Number(form.adults||0),childrenCount:Number(form.children||0),childrenAges:form.childrenAges.map(Number)}:{}),...(isFamilyTrip&&form.startDate?{startDate:form.startDate}:{}),...(isFamilyTrip&&form.endDate?{endDate:form.endDate}:{}),...(isMultiDayFamilyTrip&&form.destinations.length?{destinations:form.destinations}:{}),...(isMultiDayFamilyTrip&&String(form.departure||"").trim()?{departure:String(form.departure).trim()}:{}),...(isMultiDayFamilyTrip&&form.destinations.length>1&&form.destinationNights?{destinationNights:form.destinationNights}:{}),...(sampleMade?{sample:true,sampleLockedParts:Number(itinerary?.lockedParts)||0,aiRequest:JSON.parse(JSON.stringify(baseFields()))}:{})};
  try{
   const u=user||await ensureUser();
   const portrait=/birthday|יום הולדת/i.test(form.type)?portraitFile:null;
   // A resumed/saved draft becomes the real experience in place (same doc id) instead of
   // leaving the wizard-in-progress draft behind as a stale duplicate alongside a new doc.
   await saveChain.current.catch(()=>{});const savedDraft=draftIdRef.current;const id=savedDraft?await finalizeWizardDraftRemote(savedDraft,u.uid,data,portrait):await createExperienceRemote(u.uid,data,portrait);
   try{localStorage.removeItem(WIZARD_KEY)}catch{}
   setExperience({...data,id,ownerUid:u.uid});setActiveId(id);
   setView("studio");
   if(aiError)showToast(a.aiFailedNote+aiError);
  }catch(e){showToast(e.message);setBuilding(false)}
 }
 if(building)return <section className="aiThinking" dir={dir}>
   <PhotoJourney building image={shownLoadingArt||undefined}/>
   <div className="thinkingCopy"><div className="tag">{a.tag}</div><CircularProgress pct={a.thinking.length>1?(step/(a.thinking.length-1))*100:100}/><h1>{a.thinking[step]}</h1><p>{form.prompt}</p><div className="thinkingSteps">{a.thinking.map((x,i)=><i className={i<=step?"on":""} key={x}></i>)}</div></div>
  </section>;
 if(phase==="planning")return <section className="aiThinking" dir={dir}>
   <PhotoJourney building image={shownLoadingArt||undefined}/>
   <div className="thinkingCopy"><div className="tag">{a.tag}</div><CircularProgress pct={planningPct}/><h1>{a.planningTitle}</h1><p>{form.prompt}</p></div>
  </section>;
 // A summary of what was already chosen, shown above the wizard (like a hotel-booking search bar):
 // the trip type, where, when and who. Each part opens its step, scrolls to the field and
 // highlights it, so the organizer can change it at any point - also from the plan review.
 function editPart(step,selector){
  setStepError("");
  if(phase!=="form")setPhase("form");
  setFormStep(step);
  setTimeout(()=>{
   const el=typeof selector==="function"?selector():document.querySelector(selector);
   if(!el)return;
   el.scrollIntoView({behavior:"smooth",block:"center"});
   const focusable=el.matches("input,textarea,select,button")?el:el.querySelector("input,textarea,select,button");
   setTimeout(()=>focusable?.focus({preventScroll:true}),350);
   const box=el.closest(".aiFormStep > *")||el;
   box.classList.remove("fieldFocus");void box.offsetWidth;box.classList.add("fieldFocus");
   setTimeout(()=>box.classList.remove("fieldFocus"),2200);
  },phase!=="form"?120:40);
 }
 function tripSummary(inReview){
  const shortDate=iso=>{try{return new Date(iso+"T00:00:00").toLocaleDateString(lang==="he"?"he-IL":lang,{day:"numeric",month:"short"})}catch{return iso}};
  const famTotals=(form.families||[]).reduce((t,f)=>({adults:t.adults+(Number(f.adults)||0),children:t.children+(Number(f.children)||0)}),{adults:0,children:0});
  const done=step=>inReview||formStep>step;
  const parts=[];
  if(form.type&&done(1))parts.push({key:"type",icon:"🧭",text:form.type,step:1,sel:'.aiFormStep[data-step="1"] select'});
  const where=isMultiDayFamilyTrip?[String(form.departure||"").trim(),...(form.destinations||[])].filter(Boolean).join(" → "):form.location;
  if(where&&done(1))parts.push({key:"where",icon:"📍",text:where,step:1,sel:isMultiDayFamilyTrip?".destinationInputRow":'.aiFormStep[data-step="1"] .fieldRow input'});
  if(done(2)){
   if(isMultiDayFamilyTrip&&form.startDate&&form.endDate)parts.push({key:"when",icon:"📅",text:`${shortDate(form.startDate)} – ${shortDate(form.endDate)} · ${txf(lang,"{0} ימים","{0} days",tripDays)}`,step:2,sel:dateField});
   else if(!isMultiDayFamilyTrip&&form.duration)parts.push({key:"when",icon:"⏱️",text:form.duration,step:2,sel:'.aiFormStep[data-step="2"] select'});
   if(isFamilyTrip&&famTotals.adults+famTotals.children>0)parts.push({key:"who",icon:"👨‍👩‍👧",text:[txf(lang,"{0} מבוגרים","{0} adults",famTotals.adults),famTotals.children?txf(lang,"{0} ילדים","{0} children",famTotals.children):null,(form.families||[]).length>1?txf(lang,"{0} משפחות","{0} families",form.families.length):null].filter(Boolean).join(" · "),step:2,sel:".familyEditor"});
   else if(!isFamilyTrip&&form.people)parts.push({key:"who",icon:"👥",text:txf(lang,"{0} משתתפים","{0} participants",form.people),step:2,sel:'.aiFormStep[data-step="2"] input[type=number]'});
  }
  if(inReview&&isMultiDayFamilyTrip){
   if(!form.hotelBooked)parts.push({key:"hotel",icon:"🏨",text:tx(lang,"חיפוש מלון","Hotel search"),step:3,sel:".hotelCheck"});
   if(form.findCar)parts.push({key:"car",icon:"🚗",text:tx(lang,"חיפוש רכב","Car search"),step:3,sel:".carPrefs"});
  }
  if(!parts.length)return null;
  return <div className="tripSummaryBar" role="group" aria-label={tx(lang,"מה בחרתם עד עכשיו","What you chose so far")}>
   {parts.map(p=><button type="button" key={p.key} className="tripSummaryPart" onClick={()=>editPart(p.step,p.sel)} title={tx(lang,"לחצו כדי לשנות","Click to change")}>
    <span aria-hidden="true">{p.icon}</span><b>{p.text}</b><i aria-hidden="true">✎</i>
   </button>)}
  </div>;
 }
 if(phase==="review"&&itinerary)return <section className="itineraryReview" dir={dir}>
  <div className="panel">
   <div className="aiTop"><div className="tag">{a.tag}</div></div>
   {tripSummary(true)}
   <h1>{a.reviewTitle}</h1><p>{a.reviewDesc}</p>
   <p className="contextHint">{tx(lang,"זו תוכנית לבדיקה, עדיין לא חוויה שפורסמה. אפשר לערוך את הטקסט ולבחור הצעות. לחצו על אישור ובנייה כדי ליצור את המשימות בסטודיו.","This is a plan to review, not a published experience. Edit the text and select suggestions, then approve and build to create the missions in the studio.")}</p>
   <div className="itineraryPlan">
    {itinerary.plan.map(p=><div className="itineraryStep" key={p.step}>
     <div className="itineraryStepBadge">{isMultiDayFamilyTrip?a.dayBadge(p.step):a.partBadge(p.step)}</div>
     <input value={p.title} onChange={e=>updatePlanStep(p.step,{title:e.target.value})}/>
     <textarea value={p.summary} onChange={e=>updatePlanStep(p.step,{summary:e.target.value})}/>
    </div>)}
   </div>
   {itinerary.sample&&<><p className="contextHint">{tx(lang,"זו חוויה לדוגמה: Morivo תבנה עכשיו משימה אחת לדוגמה. את כל המסלול והמשימות בונים בשדרוג, מתוך הסטודיו.","This is a sample: Morivo builds one example mission now. The whole route and every mission are built when you upgrade, from Studio.")}</p><LockedFeatures lang={lang} lockedParts={itinerary.lockedParts||0} multiDay={isMultiDayFamilyTrip}/></>}
   {itinerary.attractions?.length>0&&<div className="itineraryOptions">
    <div className="tag">{a.attractionsLabel}</div>
    {itinerary.attractions.map((att,i)=><label className="itineraryOptionRow" key={i}>
     <input type="checkbox" checked={selectedAttractionIds.has(i)} onChange={()=>toggleAttraction(i)}/>
     <div><b>{att.name}</b><p>{att.why}</p></div>
     <a href={safeHref(att.url)} target="_blank" rel="noopener noreferrer">🔗</a>
    </label>)}
   </div>}
   {itinerary.hotelsByDestination?.length>0?itinerary.hotelsByDestination.map(d=><div className="itineraryOptions" key={d.destination}>
    <div className="tag">{a.hotelsInLabel(d.destination)}</div>
    {(d.options||[]).map((h,i)=><label className="itineraryOptionRow" key={i}>
     <input type="radio" name={"itineraryHotel-"+d.destination} checked={selectedHotelByDestination[d.destination]===i} onChange={()=>setDestinationHotelIndex(d.destination,i)}/>
     <div><b>{h.name}</b><p>{h.why}</p></div>
     <a href={safeHref(h.url)} target="_blank" rel="noopener noreferrer">🔗</a>
    </label>)}
    {(d.options||[]).length>1&&<label className="itineraryOptionRow"><input type="radio" name={"itineraryHotel-"+d.destination} checked={selectedHotelByDestination[d.destination]===-2} onChange={()=>setDestinationHotelIndex(d.destination,-2)}/><div><b>{a.letGroupVote}</b><p>{a.letGroupVoteDesc}</p></div></label>}
    <label className="itineraryOptionRow"><input type="radio" name={"itineraryHotel-"+d.destination} checked={selectedHotelByDestination[d.destination]===-1} onChange={()=>setDestinationHotelIndex(d.destination,-1)}/><div><b>{a.noHotelOption}</b></div></label>
   </div>):itinerary.hotels?.length>0&&<div className="itineraryOptions">
    <div className="tag">{a.hotelsLabel}</div>
    {itinerary.hotels.map((h,i)=><label className="itineraryOptionRow" key={i}>
     <input type="radio" name="itineraryHotel" checked={selectedHotelIndex===i} onChange={()=>setSelectedHotelIndex(i)}/>
     <div><b>{h.name}</b><p>{h.why}</p></div>
     <a href={safeHref(h.url)} target="_blank" rel="noopener noreferrer">🔗</a>
    </label>)}
    {itinerary.hotels.length>1&&<label className="itineraryOptionRow"><input type="radio" name="itineraryHotel" checked={selectedHotelIndex===-2} onChange={()=>setSelectedHotelIndex(-2)}/><div><b>{a.letGroupVote}</b><p>{a.letGroupVoteDesc}</p></div></label>}
    <label className="itineraryOptionRow"><input type="radio" name="itineraryHotel" checked={selectedHotelIndex===-1} onChange={()=>setSelectedHotelIndex(-1)}/><div><b>{a.noHotelOption}</b></div></label>
   </div>}
   {itinerary.carRequest&&<div className="itineraryOptions">
    <div className="tag">🚗 {tx(lang,"רכב לטיול","A car for the trip")}</div>
    {(itinerary.cars||[]).length===0&&<p className="itineraryNote">{tx(lang,"לא מצאנו כרגע הצעות רכב מתאימות. אפשר לחפש בקישור, עם המקום והתאריכים שבחרתם.","We couldn't find matching car options right now. You can search with the link, using your place and dates.")} {itinerary.carRequest.pickupPlace&&<a href={safeHref(`https://www.kayak.com/cars/${encodeURIComponent(itinerary.carRequest.pickupPlace)}${itinerary.carRequest.pickupDate?"/"+itinerary.carRequest.pickupDate:""}${itinerary.carRequest.returnDate?"/"+itinerary.carRequest.returnDate:""}`)} target="_blank" rel="noopener noreferrer">🔗</a>}</p>}
    {(itinerary.cars||[]).map((c,i)=><label className="itineraryOptionRow" key={i}>
     <input type="radio" name="itineraryCar" checked={selectedCarIndex===i} onChange={()=>setSelectedCarIndex(i)}/>
     <div><b>{c.name}{c.company?` · ${c.company}`:""}</b><p>{c.why}</p></div>
     {c.url&&<a href={safeHref(c.url)} target="_blank" rel="noopener noreferrer">🔗</a>}
    </label>)}
    {(itinerary.cars||[]).length>0&&<label className="itineraryOptionRow"><input type="radio" name="itineraryCar" checked={selectedCarIndex===-1} onChange={()=>setSelectedCarIndex(-1)}/><div><b>{tx(lang,"בלי רכב","No car")}</b></div></label>}
   </div>}
   <div className="actions">
    <button onClick={()=>setPhase("form")}>{a.backToDetails}</button>
    <button type="button" onClick={()=>saveDraft()} disabled={savingDraft}>{savingDraft?a.savingDraft:draftSavedAt?a.savedDraft:a.saveDraft}</button>
    <button onClick={goPlan}>🔄 {a.regeneratePlan}</button>
    <button className="primary" onClick={build}>✦ {a.approveAndBuild}</button>
   </div>
  </div>
 </section>;
 return <section className="aiCreate grid2" dir={dir}>
  <div className="panel">
   <div className="aiTop"><div className="tag">{a.tag}</div></div>
   <h1>{a.title}</h1><p>{a.desc}</p>
   {tripSummary(false)}
   <div className="aiStepIntro"><small>{txf(lang,"שלב {0} מתוך {1}","Step {0} of {1}",formStep,3)}</small><h2 id="ai-step-heading" tabIndex={-1}>{stepTitles[formStep-1]}</h2><p>{formStep===1?tx(lang,"תארו את הרעיון בכמה מילים. התיאור הוא שדה חובה; סוג ומיקום עוזרים להתאים את החוויה.","Describe your idea. A description is required; type and location help personalize it."):formStep===2?tx(lang,"הוסיפו זמן והרכב משתתפים כדי להתאים את המסלול. בטיול עם לינה, תאריכים וגילי ילדים עוזרים לדייק את החיפוש.","Add timing and participants to tailor the route. For overnight trips, dates and children's ages help refine searches."):tx(lang,"הוסיפו תחומי עניין, גילאים או בקשות מיוחדות. אפשר להשאיר ריק ולהמשיך לתכנון.","Add interests, ages or special requests. You can leave this blank and continue to planning.")}</p></div>
   {stepError&&<p className="guidanceError" role="alert">{stepError}</p>}
   <div className={"aiFormStep "+(formStep===1?"active":"")} data-step="1">
    <label htmlFor="ai-description">{a.prompt} *</label><textarea id="ai-description" className="aiPrompt" aria-required="true" aria-invalid={!!stepError} placeholder={tx(lang,"לדוגמה: יום כיף בחי פארק עם ילדים בני 7–10, חידות קלילות ומשימות צילום.","For example: a family day at the zoo with ages 7–10, easy riddles and photo missions.")} value={form.prompt} onChange={e=>{setForm({...form,prompt:e.target.value});setStepError("")}}/>
    <div className="fieldRow"><div><label>{a.type}</label><select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option value=""></option>{TYPE_OPTIONS[lang].map(x=><option key={x} value={x}>{x}</option>)}</select></div>{!isMultiDayFamilyTrip&&<div><label>{a.location}</label><input value={form.location} onChange={e=>setForm({...form,location:e.target.value})}/></div>}</div>
    {/* Multi-day trips start somewhere: the route (and the hub's map) begins at this point. */}
    {isMultiDayFamilyTrip&&<div className="departureField">
     <label htmlFor="ai-departure">{tx(lang,"נקודת היציאה","Starting point")} *</label>
     <p className="destinationsHint">{tx(lang,"מאיפה יוצאים לטיול? העיר או שדה התעופה שממנו המסע מתחיל.","Where does the trip start? The city or airport the journey begins from.")}</p>
     <input id="ai-departure" value={form.departure||""} placeholder={tx(lang,"למשל: תל אביב (נתב״ג)","e.g. Tel Aviv (TLV)")} onChange={e=>setForm(f=>({...f,departure:e.target.value}))}/>
    </div>}
    {isMultiDayFamilyTrip&&<div className="destinationsField">
     <label>{a.destinationsLabel} *</label>
     <p className="destinationsHint">{a.destinationsHint}</p>
     <div className="destinationInputRow">
      <input value={destinationInput} placeholder={a.destinationPlaceholder} onChange={e=>setDestinationInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addDestination()}}}/>
      <button type="button" onClick={addDestination}>+ {a.addDestination}</button>
     </div>
     {form.destinations.length>0&&<>
      {form.destinations.length>1&&<p className="destinationsHint destinationsOrderHint">{a.destinationsOrderHint}</p>}
      <div className="chipRow destinationRouteRow">{form.destinations.map((d,i)=><span className="destinationChipWrap" key={d}>
       {i>0&&<span className="destinationRouteArrow" aria-hidden="true">{dir==="rtl"?"←":"→"}</span>}
       <button type="button" draggable className={"chip selected destinationChip "+(dragOverIndex===i?"dragOver":"")}
        onDragStart={e=>{dragFromIndexRef.current=i;e.dataTransfer.effectAllowed="move"}}
        onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect="move";if(dragOverIndex!==i)setDragOverIndex(i)}}
        onDragLeave={()=>setDragOverIndex(x=>x===i?null:x)}
        onDrop={e=>{e.preventDefault();const from=dragFromIndexRef.current;dragFromIndexRef.current=null;setDragOverIndex(null);if(Number.isInteger(from))reorderDestinations(from,i)}}
        onDragEnd={()=>{dragFromIndexRef.current=null;setDragOverIndex(null)}}
        onClick={()=>removeDestination(d)}>
        <span className="destinationChipHandle" aria-hidden="true">⠿</span>{d} ✕
       </button>
      </span>)}</div>
     </>}
    </div>}
    {/birthday|יום הולדת/i.test(form.type)&&<CelebrationPhotoPicker file={portraitFile} onChange={setPortraitFile} lang={lang}/>}
   </div>

   <div className={"aiFormStep "+(formStep===2?"active":"")} data-step="2">
    {isMultiDayFamilyTrip?
     <><div className="fieldRow"><div><label>{a.startDate}</label><CalendarField min={familyJourney.dateKey()} value={form.startDate} lang={lang} dir={dir} label={a.startDate} onChange={v=>setForm(f=>({...f,startDate:v,endDate:f.endDate&&(f.endDate<v||f.endDate>addDaysISO(v,MAX_TRIP_DAYS-1))?"":f.endDate}))}/></div><div><label>{a.endDate}</label><CalendarField value={form.endDate} min={form.startDate||undefined} max={addDaysISO(form.startDate,MAX_TRIP_DAYS-1)} lang={lang} dir={dir} label={a.endDate} onChange={v=>setForm(f=>({...f,endDate:v}))}/></div></div>
     <p className="tripLengthNote">🗓️ {txf(lang,"בשלב זה אפשר לתכנן טיול של עד {0} ימים. אחרי בחירת תאריך ההתחלה, אפשר לבחור תאריך סיום עד {0} ימים ממנו.","For now trips can be planned for up to {0} days. After you pick the start date, you can pick an end date up to {0} days from it.",MAX_TRIP_DAYS)}</p></>
     :isSingleDayFamilyTrip?
     <div className="fieldRow"><div><label>{a.duration}</label><select value={form.duration} onChange={e=>setForm({...form,duration:e.target.value})}><option value=""></option>{DURATION_OPTIONS[lang].map(x=><option key={x} value={x}>{x}</option>)}</select></div></div>
     :<div className="fieldRow"><div><label>{a.duration}</label><select value={form.duration} onChange={e=>setForm({...form,duration:e.target.value})}><option value=""></option>{DURATION_OPTIONS[lang].map(x=><option key={x} value={x}>{x}</option>)}</select></div><div><label>{a.people}</label><input type="number" value={form.people} onChange={e=>setForm({...form,people:e.target.value})}/></div></div>}
    {isMultiDayFamilyTrip&&<div className="fieldRow"><div><label>{a.days}</label><div className="tripLengthDisplay">{tripDays?a.tripLength(tripDays):"—"}</div></div></div>}
    {isMultiDayFamilyTrip&&form.destinations.length>1&&form.startDate&&form.endDate&&form.endDate>form.startDate&&(()=>{
     // Nights in each destination: the planner gives each destination these days (a transfer day
     // belongs to the destination being left), and hotel searches use these dates.
     const tripExp={startDate:form.startDate,endDate:form.endDate,destinations:form.destinations,destinationNights:form.destinationNights||null,flow:[]};
     const list=staysDomain.destinationStays(tripExp),total=staysDomain.nightsBetween(form.startDate,form.endDate);
     const fmt=iso=>{try{return new Date(iso+"T12:00:00").toLocaleDateString(lang==="he"?"he-IL":lang,{day:"numeric",month:"short"})}catch{return iso}};
     return <div className="destinationNightsField">
      <label>{tx(lang,"כמה לילות בכל יעד?","How many nights in each destination?")}</label>
      <p className="destinationsHint">{txf(lang,"סה״כ {0} לילות. שינוי ביעד אחד מעביר את שאר הלילות ליעדים שאחריו.","{0} nights in total. Changing one destination passes the remaining nights to the ones after it.",total)}</p>
      {list.map(st=><div className="destinationNightsRow" key={st.destination}>
       <b>{st.destination}</b>
       <span>{fmt(st.checkin)} – {fmt(st.checkout)}</span>
       <NightsInput value={st.nights} max={total} lang={lang} onSave={n=>setForm(f=>({...f,destinationNights:staysDomain.setDestinationNights({...tripExp,destinationNights:f.destinationNights||null},st.destination,n)}))}/>
      </div>)}
     </div>;
    })()}
    {isFamilyTrip&&<FamilyEditor dayTrip={isSingleDayFamilyTrip} lang={lang} value={form.families||[{id:"family-1",name:"משפחה 1",adults:Number(form.adults)||2,children:Number(form.children)||0,childrenAges:form.childrenAges||[],rooms:1}]} onChange={families=>{const sum=familiesDomain.totals(families);setForm({...form,families,adults:String(sum.adults),children:String(sum.children),childrenAges:sum.childrenAges})}}/>}
   </div>

   <div className={"aiFormStep "+(formStep===3?"active":"")} data-step="3">
    <label>{a.peopleDetails}</label><textarea className="peopleDetailsInput" placeholder={a.peopleDetailsPlaceholder} value={form.peopleDetails} onChange={e=>setForm({...form,peopleDetails:e.target.value})}/>
    {isMultiDayFamilyTrip&&<label className="hotelCheck"><input type="checkbox" checked={!form.hotelBooked} onChange={e=>setForm({...form,hotelBooked:!e.target.checked})}/> 🏨 {a.hotel}</label>}
    {isMultiDayFamilyTrip&&<label className="hotelCheck"><input type="checkbox" checked={!!form.findCar} onChange={e=>setForm({...form,findCar:e.target.checked,car:{...(form.car||{}),pickupDate:form.car?.pickupDate||form.startDate||"",returnDate:form.car?.returnDate||form.endDate||""}})}/> 🚗 {tx(lang,"חפשו לי גם רכב","Also find me a car")}</label>}
    {isMultiDayFamilyTrip&&form.findCar&&(()=>{const car=form.car||{},setCar=patch=>setForm({...form,car:{...car,...patch}});return <div className="carPrefs">
     <label>{tx(lang,"סוג הרכב","Car type")}<select value={car.size||"family"} onChange={e=>setCar({size:e.target.value})}>
      <option value="small">{tx(lang,"קטן וחסכוני","Small and economical")}</option><option value="family">{tx(lang,"משפחתי","Family")}</option><option value="suv">SUV</option><option value="van">{tx(lang,"ואן, 7 מקומות ומעלה","Van, 7+ seats")}</option></select></label>
     <label>{tx(lang,"תיבת הילוכים","Gearbox")}<select value={car.transmission||"any"} onChange={e=>setCar({transmission:e.target.value})}>
      <option value="any">{tx(lang,"לא משנה","Either")}</option><option value="automatic">{tx(lang,"אוטומטית","Automatic")}</option><option value="manual">{tx(lang,"ידנית","Manual")}</option></select></label>
     <label>{tx(lang,"מזוודות גדולות","Large suitcases")}<select value={String(car.luggage??"2")} onChange={e=>setCar({luggage:e.target.value})}>{[0,1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
     <label>{tx(lang,"איסוף","Pick-up")}<input type="date" value={car.pickupDate||form.startDate||""} min={form.startDate||undefined} max={form.endDate||undefined} onChange={e=>setCar({pickupDate:e.target.value})}/></label>
     <label>{tx(lang,"החזרה","Return")}<input type="date" value={car.returnDate||form.endDate||""} min={car.pickupDate||form.startDate||undefined} max={form.endDate||undefined} onChange={e=>setCar({returnDate:e.target.value})}/></label>
     <label className="carPlace">{tx(lang,"מקום איסוף","Pick-up place")}<input value={car.pickupPlace||""} placeholder={(form.destinations||[])[0]?txf(lang,"למשל: שדה התעופה של {0}","For example: {0} airport",(form.destinations||[])[0]):tx(lang,"למשל: שדה התעופה","For example: the airport")} maxLength={120} onChange={e=>setCar({pickupPlace:e.target.value})}/></label>
     <small>{tx(lang,"התאריכים נלקחים מתאריכי הטיול, ואפשר לקצר אותם.","Dates come from the trip dates, and you can shorten them.")}</small>
    </div>})()}
    {isFamilyTrip&&<div className="interestsField"><label>{a.interests}</label><div className="chipRow">{Object.keys(a.interestOptions).map(key=><button type="button" key={key} className={"chip "+(form.interests.includes(key)?"selected":"")} onClick={()=>toggleInterest(key)}>{a.interestOptions[key]}</button>)}</div></div>}
   </div>

   <div className="stepNav">
    <span className="stepIndicator">{txf(lang,"שלב {0} מתוך {1}","Step {0} of {1}",formStep,TOTAL_STEPS)}</span>
    <div className="stepNavBtns">
     {formStep>1&&<button type="button" onClick={goBack}>{tx(lang,"→ הקודם","← Back")}</button>}
     <button type="button" className="saveDraftBtn" onClick={()=>saveDraft()} disabled={savingDraft}>{savingDraft?a.savingDraft:draftSavedAt?a.savedDraft:a.saveDraft}</button>
     {formStep<TOTAL_STEPS&&<button type="button" className="primary" onClick={goNext}>{formStep===1?tx(lang,"המשך לזמן ולמשתתפים ←","Next: timing & people →"):tx(lang,"המשך להעדפות ←","Next: preferences →")}</button>}
    </div>
   </div>

   {planError&&<div className="planError">⚠ {planError}</div>}
   {formStep===TOTAL_STEPS&&<><div className="actions finalActions"><button className="primary aiBuildButton" onClick={goPlan}>✦ {a.planTrip}</button></div><p className="contextHint">{tx(lang,"קודם תקבלו תוכנית לאישור. החוויה לא תפורסם בלי שתבחרו לפרסם אותה.","You'll review a plan first. The experience won't be published until you choose to publish it.")}</p></>}
  </div>
  <div className="panel aiPromise photoPromise">
   <PhotoJourney image={shownHeroArt||undefined}/>
   <h2>{a.promiseTitle1}<br/>{a.promiseTitle2}</h2><p>{a.promiseDesc}</p>
   <div className="brandArtRow" title={canGenerateArt?"":(tx(lang,"מלאו תיאור וסוג חוויה כדי ליצור תמונה מותאמת","Fill in a description and experience type to generate matching art"))}>
    <button type="button" className="brandArtBtn" disabled={!canGenerateArt||!!generatingKey} onClick={()=>generateArt("aiCreatorHero",setCustomHeroArt)}>
     {generatingKey==="aiCreatorHero"?(tx(lang,"✨ יוצר תמונה…","✨ Generating…")):customHeroArt?(tx(lang,"🔄 ייצר מחדש","🔄 Regenerate")):(tx(lang,"✨ ייצר תמונה מותאמת ב-AI","✨ Generate personalized art"))}
    </button>
    <button type="button" className="brandArtBtn brandArtBtnGhost" disabled={!canGenerateArt||!!generatingKey} onClick={()=>generateArt("bookBuildingHero",setCustomLoadingArt)}>
     {generatingKey==="bookBuildingHero"?(tx(lang,"✨ יוצר תמונה…","✨ Generating…")):customLoadingArt?(tx(lang,"🔄 ייצר מחדש רקע טעינה","🔄 Regenerate loading art")):(tx(lang,"✨ ייצר רקע מותאם למסך הטעינה","✨ Generate personalized loading art"))}
    </button>
   </div>
  </div>
 </section>
}
