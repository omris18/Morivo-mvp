"use client";
import {openWhatsNew} from "./WhatsNew";
import {websiteUrl} from "../lib/publicUrl";
import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {tx,txf,getDir} from "../lib/i18n";
import coordination from "../functions/coordination";
import {getExperienceTheme} from "../lib/experienceVisuals";

const items=["dashboard","ai","studio","runtime","memory"];
const icons={
 dashboard:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-13h6V4h-6v3Z"/></svg>,
 ai:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 1.5 5.2L18 9l-4.5 1.8L12 16l-1.5-5.2L6 9l4.5-1.8L12 2Zm7 12 .8 2.7L22 18l-2.2 1.3L19 22l-.8-2.7L16 18l2.2-1.3L19 14ZM5 13l.9 3.1L9 17.5l-3.1 1.4L5 22l-.9-3.1L1 17.5l3.1-1.4L5 13Z"/></svg>,
 studio:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h10v2H4V5Zm0 6h16v2H4v-2Zm0 6h7v2H4v-2Zm13-13 3 3-3 3V4Zm-3 12 3 3-3 3v-6Z"/></svg>,
 runtime:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7V5Z"/></svg>,
 memory:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h12a2 2 0 0 1 2 2v16H7a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1Zm2 14h10V5H6v12.2c.3-.1.7-.2 1-.2Zm2-9h6v2H9V8Zm0 4h5v2H9v-2Z"/></svg>,
 hub:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 3 8v8l9 5 9-5V8l-9-5Zm0 2.3L18.6 9 12 12.7 5.4 9 12 5.3ZM5 10.7l6 3.4v4.6l-6-3.3v-4.7Zm8 8v-4.6l6-3.4v4.7l-6 3.3Z"/></svg>,
 map:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 6 2 5-2v14l-5 2-6-2-5 2V6l5-2Zm1 2.4v11.2l4 1.3V7.7l-4-1.3Z"/></svg>,
 people:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 20c0-3.3 3.1-6 7-6s7 2.7 7 6H2Zm15 0c0-1.9-.7-3.6-1.9-4.9 3.2.2 5.9 2.2 5.9 4.9h-4Z"/></svg>,
 back:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h7v6H4V5Zm9 0h7v6h-7V5ZM4 13h7v6H4v-6Zm9 0h7v6h-7v-6Z"/></svg>
};
// Inside an experience the side menu is about that experience (like the hub): its card, then a
// direct way into every part of it. Elsewhere it is the general menu.
const EXPERIENCE_VIEWS=["hub","studio","runtime","memory","family"];
function jump(selector){setTimeout(()=>document.querySelector(selector)?.scrollIntoView({behavior:"smooth",block:"start"}),450)}
export default function Sidebar({view,setView,t,isMaster=false,lang,experience}){
 const [expanded,setExpanded]=useState(false);
 const [mounted,setMounted]=useState(false);
 // The website link: worked out after mounting, since only then is it known whether this runs in the app.
 const [siteHref,setSiteHref]=useState("/site");
 useEffect(()=>{setMounted(true);setSiteHref(websiteUrl())},[]);
 const inExperience=!!experience?.id&&EXPERIENCE_VIEWS.includes(view);
 const missions=coordination.journeyFlow(experience?.flow||[]).length;
 const xItems=inExperience?[
  {id:"hub",view:"hub",icon:icons.hub,label:tx(lang,"סקירה","Overview")},
  {id:"studio",view:"studio",icon:icons.studio,label:tx(lang,"עריכת המשימות","Edit missions"),count:missions},
  {id:"runtime",view:"runtime",icon:icons.runtime,label:tx(lang,"ניהול בזמן אמת","Live management")},
  {id:"map",view:"runtime",anchor:".experienceRoute",icon:icons.map,label:tx(lang,"מפה ומסלול","Map & route")},
  {id:"people",view:"runtime",anchor:"#roster",icon:icons.people,label:tx(lang,"משתתפים","People"),count:Number(experience.seatsUsed)||0},
  {id:"memory",view:"memory",icon:icons.memory,label:t.nav.memory},
  {id:"dashboard",view:"dashboard",icon:icons.back,label:tx(lang,"כל החוויות","All experiences"),sep:true},
 ]:null;
 const goX=item=>{setView(item.view);if(item.anchor)jump(item.anchor);setExpanded(false)};
 const theme=inExperience?getExperienceTheme(experience):null;
 const cover=inExperience?(experience.routeArtwork?.url||theme.image||"/route-journey.svg"):null;
 const live=experience?.status==="live";
 const navItems=inExperience?xItems.map(x=>({...x,onGo:()=>goX(x)})):items.map(id=>({id,icon:icons[id],label:t.nav[id]}));
 if(isMaster)navItems.push({id:"master",icon:"◈",label:tx(lang,"ניהול מערכת","Master console"),master:true});
 function go(id){setView(id);setExpanded(false)}
 return <>
   <aside className="sidebar">
     <button type="button" className="brandHome" onClick={()=>setView("dashboard")} aria-label={tx(lang,"למסך הפתיחה","Home")}><div className="brandLockup"><img className="brandIcon" src="/morivo-icon.svg" alt=""/><div><span className="brandWordmark">Morivo</span><div className="tag">{t.brandTag}</div></div></div></button>
     {inExperience&&<div className="sideExperience">
       <span className="sideCover" style={{backgroundImage:`url("${cover}")`}} aria-hidden="true"/>
       <div><b>{experience.name||tx(lang,"חוויה ללא שם","Untitled experience")}</b>
        <span className={"sideState "+(experience.paused?"paused":live?"live":"draft")}>{experience.paused?tx(lang,"מושהית","Paused"):live?tx(lang,"פעילה","Active"):tx(lang,"טיוטה","Draft")}</span></div>
       <small>{[experience.startDate&&experience.endDate?`${experience.startDate} – ${experience.endDate}`:experience.startDate,txf(lang,"{0} משימות","{0} missions",missions),experience.seatsUsed?txf(lang,"{0} משתתפים","{0} people",experience.seatsUsed):""].filter(Boolean).join(" · ")}</small>
     </div>}
     {inExperience?<nav className="sideXNav">{xItems.map(item=><button key={item.id} data-view={item.id} onClick={()=>goX(item)} className={(item.sep?"sideSep ":"")+(view===item.view&&!item.anchor&&item.id!=="dashboard"?"active":"")}>
        <span className="navIcon">{item.icon}</span><span>{item.label}</span>{item.count>0&&<small className="sideCount">{item.count}</small>}
       </button>)}</nav>:
     <nav>{items.map(id=>
       <button key={id} data-view={id} onClick={()=>setView(id)} className={view===id?"active":""}>
        <span className="navIcon">{icons[id]}</span><span>{t.nav[id]}</span>
       </button>
     )}{isMaster&&<button onClick={()=>setView("master")} className={"masterNav "+(view==="master"?"active":"")}><span className="navIcon" aria-hidden="true">◈</span><span>{tx(lang,"ניהול מערכת","Master console")}</span><small>MASTER</small></button>}</nav>}
     <div className="sidebarJourney"><div className="journeyLine"></div><small>CREATE · LIVE · REMEMBER</small><nav className="sidebarLegal" aria-label={tx(lang,"מידע משפטי","Legal")}><a href={`/privacy?lang=${lang}`} target="_blank" rel="noopener">{tx(lang,"פרטיות","Privacy")}</a><a href={`/terms?lang=${lang}`} target="_blank" rel="noopener">{tx(lang,"תנאי שימוש","Terms")}</a><a href={`/accessibility?lang=${lang}`} target="_blank" rel="noopener">{tx(lang,"נגישות","Accessibility")}</a><a className="sidebarWebsite" href={siteHref} target="_blank" rel="noopener">🌐 {tx(lang,"האתר של Morivo","Morivo website")}</a><button type="button" className="whatsNewLink" onClick={openWhatsNew}>✨ {tx(lang,"מה חדש","What's new")}</button></nav></div>
   </aside>
   {mounted&&createPortal(<>
     <div className="mobileNavRail" role="navigation" aria-label={t.brandTag}>
       {navItems.map(item=><button key={item.id} type="button" className={"mobileNavIcon "+(view===item.id?"active":"")} title={item.label} aria-label={item.label} onClick={()=>item.onGo?item.onGo():go(item.id)}>
        {typeof item.icon==="string"?item.icon:<span className="navIcon">{item.icon}</span>}
       </button>)}
       <button type="button" className="mobileNavExpand" aria-haspopup="true" aria-expanded={expanded} aria-label={tx(lang,"מקרא סמלים","Icon legend")} onClick={()=>setExpanded(e=>!e)}>ⓘ</button>
     </div>
     {expanded&&<div dir={getDir(lang)} className="mobileNavOverlay" role="presentation" onClick={()=>setExpanded(false)}>
       <div className="mobileNavLegend" role="menu" onClick={e=>e.stopPropagation()}>
        {navItems.map(item=><button key={item.id} type="button" role="menuitem" className={view===item.id?"active":""} onClick={()=>item.onGo?item.onGo():go(item.id)}>
         <span className="navIcon">{typeof item.icon==="string"?item.icon:item.icon}</span><span>{item.label}</span>
        </button>)}
        <div className="sidebarLegal"><a href={`/privacy?lang=${lang}`} target="_blank" rel="noopener">{tx(lang,"פרטיות","Privacy")}</a><a href={`/terms?lang=${lang}`} target="_blank" rel="noopener">{tx(lang,"תנאי שימוש","Terms")}</a><a href={`/accessibility?lang=${lang}`} target="_blank" rel="noopener">{tx(lang,"נגישות","Accessibility")}</a><a className="sidebarWebsite" href={siteHref} target="_blank" rel="noopener">🌐 {tx(lang,"האתר של Morivo","Morivo website")}</a><button type="button" className="whatsNewLink" onClick={openWhatsNew}>✨ {tx(lang,"מה חדש","What's new")}</button></div>
       </div>
     </div>}
   </>,document.body)}
 </>;
}
