"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {BookingProvider} from "../components/BookingLink";
import Sidebar from "../components/Sidebar";
import ScreenGuidance from "../components/ScreenGuidance";
import Dashboard from "../components/Dashboard";
import MasterDashboard from "../components/MasterDashboard";
import masterAccess from "../functions/masterAccess";
import AICreator from "../components/AICreator";
import FamilyManagement from "../components/FamilyManagement";
import Studio from "../components/Studio";
import Runtime from "../components/Runtime";
import Participant from "../components/Participant";
import Memory from "../components/Memory";
import FirebaseStatus from "../components/FirebaseStatus";
import Account from "../components/Account";
import LangSwitcher from "../components/LangSwitcher";
import ToastContainer from "../components/ToastContainer";
import FeedbackButton from "../components/FeedbackButton";
import AccessibilityMenu from "../components/AccessibilityMenu";
import {UpgradeTopButton} from "../components/PlanUpgrade";
import WhatsNew from "../components/WhatsNew";
import StoreBadges from "../components/StoreBadges";
import {installErrorReporter,setErrorContext} from "../lib/errorReporter";
import {recoverStorePurchases} from "../lib/storePurchase";
import {PAYMENTS_LIVE} from "../lib/plans";
import {ensureTerms} from "../lib/terms";
import { firebaseConfigured, auth } from "../lib/firebase";
import { onIdTokenChanged } from "firebase/auth";
import {signOutUser, ensureUser, subscribeExperiences, subscribeExperience, completeGoogleRedirect } from "../lib/morivoData";
import { listenForForegroundPush } from "../lib/push";
import { installNativeBack } from "../lib/nativeBack";
import { installNativeLinks } from "../lib/nativeLinks";
import SignInGate from "../components/SignInGate";
import ViewErrorBoundary from "../components/ViewErrorBoundary";
import ExperienceHub from "../components/ExperienceHub";
import { STRINGS, getDir, COUNTRY_FLAGS, detectInitialLang } from "../lib/i18n";
import {tx} from "../lib/i18n";

const DEMO={
 id:"thailand-demo", name:"Thailand Family Adventure", type:"Family Trip",
 location:"Thailand", people:18,
 story:"A family experience designed around shared missions and memories.",
 status:"draft",
 flow:[
  {id:"welcome",type:"story",title:"Welcome",text:"Your adventure starts here.",reward:"Welcome badge"},
  {id:"photo",type:"photo",title:"First Memory",text:"Capture one photo that includes everyone.",reward:"100 points"},
  {id:"branch",type:"branch",title:"Choose Your Path",text:"Adventure or relax?",reward:""},
  {id:"sunset",type:"photo",title:"Golden Hour",text:"Create one shared sunset memory.",reward:"Family badge"},
  {id:"memory",type:"story",title:"Final Memory",text:"Choose the moment you never want to forget.",reward:"Memory Book"},
 ]
};

export default function Home(){
 const [view,setView]=useState("dashboard");
 const [managedFamily,setManagedFamily]=useState(null);
 function onManageFamily(id){setManagedFamily(id);setView("family")}
 const [user,setUser]=useState(null);
 // False until Firebase has said who is signed in (a returning organizer, a guest, or no one),
 // so the sign-in screen doesn't flash for someone who is already signed in.
 const [authReady,setAuthReady]=useState(false);
 const [isMaster,setIsMaster]=useState(false);
 // Errors the app hits by itself are reported with the screen they happened on (lib/errorReporter.js).
 useEffect(()=>{installErrorReporter()},[]);
 // A store purchase paid for but not finished last time (the app closed mid-way) completes now.
 useEffect(()=>{if(PAYMENTS_LIVE)recoverStorePurchases()},[]);
 useEffect(()=>{window.scrollTo({top:0,behavior:"auto"});document.getElementById("screen-guide-title")?.focus({preventScroll:true})},[view]);
 const [experiences,setExperiences]=useState([]);
 const [experience,setExperience]=useState({
    id: null,
    name: "",
    type: "",
    location: "",
    people: 0,
    story: "",
    flow: [],
    status: "draft",
    joinCode: ""
  });
  const [activeId,setActiveId]=useState(null);
  const [deepLinkCode,setDeepLinkCode]=useState("");
  const [portalCode,setPortalCode]=useState("");
  const [memoryId,setMemoryId]=useState("");
  const [lang,setLang]=useState("en");
 const [country,setCountry]=useState("US");

 useEffect(()=>{
   const saved=window.localStorage?.getItem("morivo_lang");
   const savedCountry=window.localStorage?.getItem("morivo_country");
   if(saved && STRINGS[saved]){
     setLang(saved);
     if(savedCountry && COUNTRY_FLAGS.some(f=>f.country===savedCountry)) setCountry(savedCountry);
     else{ const match=COUNTRY_FLAGS.find(f=>f.lang===saved); if(match) setCountry(match.country); }
     return;
   }
   // No saved preference yet: start in the device's own language (see detectInitialLang).
   let timeZone="";
   try{ timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||""; }catch{}
   const code=detectInitialLang(navigator.languages?.length?navigator.languages:[navigator.language],timeZone);
   setLang(code);
   const match=COUNTRY_FLAGS.find(f=>f.lang===code);
   if(match) setCountry(match.country);
 },[]);
 useEffect(()=>{
   try{ window.localStorage?.setItem("morivo_lang", lang); }catch{}
 },[lang]);
 useEffect(()=>{
   try{ window.localStorage?.setItem("morivo_country", country); }catch{}
 },[country]);
 function selectLang(f){ setLang(f.lang); setCountry(f.country); }

 useEffect(()=>{
   const params=new URLSearchParams(window.location.search);
   const pc=params.get("pcode");
   const q=params.get("join");
   const mem=params.get("memory");
   if(pc){ setPortalCode(pc.toUpperCase()); setView("portal"); }
   else if(q){ setDeepLinkCode(q.toUpperCase()); setView("participant"); }
   else if(mem){ setMemoryId(mem); setView("memoryPublic"); }
 },[]);

 useEffect(()=>{
   if(!firebaseConfigured) return;
   let unsubExp=()=>{},generation=0,previousUid=null;
   const unsubAuth=onIdTokenChanged(auth, async u=>{
     const current=++generation;
     unsubExp();
     setIsMaster(false);
     if(previousUid!==u?.uid){setActiveId(null);setExperience({id:null,name:"",flow:[],status:"draft"});setExperiences([]);setView(v=>["hub","studio","runtime","memory","master","family"].includes(v)?"dashboard":v)}
     previousUid=u?.uid||null;
     setUser(u);
     setAuthReady(true);
     if(u) unsubExp=subscribeExperiences(u.uid, rows=>setExperiences(rows));
     else setExperiences([]);
     if(u){try{const result=await u.getIdTokenResult();if(current===generation)setIsMaster(masterAccess.isMasterToken(result.claims))}catch{if(current===generation)setIsMaster(false)}}
   });
   completeGoogleRedirect().catch(console.error).finally(()=>{ ensureUser().catch(console.error); });
   return ()=>{generation++;unsubExp();unsubAuth()};
 },[]);

 useEffect(()=>{
   const unsub=listenForForegroundPush();
   return unsub;
 },[]);

 // Android back button in the installed app (lib/nativeBack.js).
 const viewRef=useRef(view);
 viewRef.current=view;
 useEffect(()=>installNativeBack({getView:()=>viewRef.current,setView}),[]);
 // Links that open outside the app (lib/nativeLinks.js).
 useEffect(()=>{installNativeLinks().catch(()=>{})},[]);

 useEffect(()=>{
   if(!firebaseConfigured || !activeId) return;
   return subscribeExperience(activeId, remote=>{
     if(remote) setExperience(remote);
   });
 },[activeId]);

 function openExperience(exp,target="studio"){
   setExperience(exp);
   if(firebaseConfigured && exp.id && exp.id!=="thailand-demo") setActiveId(exp.id);
   setView(target);
 }
 // Every "create a new experience" entry point must start from a clean slate - without this,
 // the AI creator would pick up whatever experience/activeId were last active (e.g. a wizard
 // draft resumed earlier, or any other previously opened experience) and wrongly treat a brand
 // new creation as a continuation of it, since AICreator hydrates its form from those props.
 function startAICreate(){
   // `experience` is never null elsewhere in this file (app/page.js:170 and others read
   // experience.id directly) - reset to the same blank shape used on sign-out, not null.
   setExperience({id:null,name:"",type:"",location:"",people:0,story:"",flow:[],status:"draft",joinCode:""});
   setActiveId(null);
   setView("ai");
 }

 const t=STRINGS[lang];
 const dir=getDir(lang);
 // Every signed-in account must have accepted the current terms and privacy policy - a new
 // Google/Apple account, an account from before this check, or everyone after the documents
 // change. Declining signs out (lib/terms.js, functions/terms.js).
 useEffect(()=>{
   if(!user||user.isAnonymous)return;
   let alive=true;
   ensureTerms({lang,dir,context:"signin"}).then(ok=>{if(alive&&!ok)signOutUser()}).catch(()=>{});
   return()=>{alive=false};
 },[user?.uid,user?.isAnonymous]);
 // After view, experience and lang are declared (a hook above them would read them too early).
 useEffect(()=>{setErrorContext(()=>({view,experienceId:experience?.id,lang}))},[view,experience?.id,lang]);
 const props={onManageFamily,experience,setExperience,setView,user,isMaster,experiences,setExperiences,activeId,setActiveId,openExperience,startAICreate,deepLinkCode,lang,setLang,country,selectLang,t,dir};

 const Screen=useMemo(()=>({
   dashboard:<Dashboard {...props}/>,
   master:<MasterDashboard {...props}/>,
   ai:<AICreator {...props}/>,
   hub:<ExperienceHub {...props}/>,
   studio:<Studio {...props}/>,
   family:<FamilyManagement {...props} key={`${experience.id}:${managedFamily}`} familyId={managedFamily}/>,
   runtime:<Runtime {...props}/>,
   participant:<Participant {...props}/>,
   memory:<Memory {...props}/>
 })[view],[view,experience,experiences,user,isMaster,activeId,lang,managedFamily]);

 if(view==="portal"){
   return <><Participant {...props} portal chromeless portalCode={portalCode}/><FeedbackButton lang={lang} dir={dir} view="portal" experienceId={experience?.id} aboveNav/><AccessibilityMenu lang={lang} dir={dir} aboveNav/><ToastContainer dir={dir}/></>;
 }

 // Organizing needs an account (components/SignInGate.js); joining an experience doesn't.
 const needsAccount=firebaseConfigured&&(!user||user.isAnonymous)&&!isMaster;
 const joinFromGate=view==="participant"&&!deepLinkCode&&needsAccount;
 if(view==="participant" && (deepLinkCode||joinFromGate)){
   return <>{joinFromGate&&<button type="button" className="gateBack" dir={dir} onClick={()=>setView("dashboard")}>{dir==="rtl"?"→":"←"} {tx(lang,"חזרה להתחברות","Back to sign-in")}</button>}<Participant {...props} chromeless/><FeedbackButton lang={lang} dir={dir} view="participant" experienceId={experience?.id} aboveNav/><AccessibilityMenu lang={lang} dir={dir} aboveNav/><ToastContainer dir={dir}/></>;
 }

 if(view==="memoryPublic"){
   return <div className="memoryPublicShell" dir={dir}><Memory {...props} publicView memoryId={memoryId}/><FeedbackButton lang={lang} dir={dir} view="memoryPublic"/><AccessibilityMenu lang={lang} dir={dir}/><ToastContainer dir={dir}/></div>;
 }

 if(firebaseConfigured&&!authReady)return <div className="appLoading" dir={dir} aria-busy="true"/>;
 if(needsAccount){
   return <><SignInGate user={user} t={t} lang={lang} dir={dir} country={country} selectLang={selectLang} onJoin={()=>setView("participant")}/><FeedbackButton lang={lang} dir={dir} view="signin"/><AccessibilityMenu lang={lang} dir={dir}/><ToastContainer dir={dir}/></>;
 }

 return <div className="appShell" dir={dir}>
   <Sidebar view={view} setView={setView} t={t} isMaster={isMaster} lang={lang} experience={experience}/>
   <main className="content">
     <div className="topBar">
       <div className="topBarRight">
         <LangSwitcher country={country} selectLang={selectLang} label={tx(lang,"שינוי שפה","Change language")}/>
         <Account user={user} t={t} isMaster={isMaster} lang={lang}/>
         {["dashboard","hub","studio","runtime","memory"].includes(view)&&<UpgradeTopButton experience={experience} lang={lang} dir={dir}/>}
       </div>
       <StoreBadges lang={lang}/>
       <FirebaseStatus t={t}/>
     </div>
     {isMaster&&activeId&&experience.ownerUid!==user?.uid&&["hub","studio","runtime","memory"].includes(view)&&<div className="masterContext"><span>{tx(lang,"מצב מאסטר · ניהול חוויה של משתמש אחר","Master mode · managing another user's experience")}</span><button onClick={()=>setView("master")}>{tx(lang,"כל החוויות","All experiences")}</button></div>}
     <div className="viewFade" key={view}><ScreenGuidance {...props} view={view}/>{(!["hub","studio","runtime","memory"].includes(view)||experience.id)&&<ViewErrorBoundary key={view} view={view} lang={lang} dir={dir} onHome={()=>setView("dashboard")}><BookingProvider experience={experience} familyId={view==="family"?managedFamily:null}>{Screen}</BookingProvider></ViewErrorBoundary>}</div>
     <FeedbackButton lang={lang} dir={dir} view={view} experienceId={experience?.id}/><AccessibilityMenu lang={lang} dir={dir}/>
     <WhatsNew lang={lang} dir={dir}/>
     <ToastContainer dir={dir}/>
   </main>
 </div>;
}
