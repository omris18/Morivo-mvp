import {isLockedSample} from "../lib/plans";
import coordination from "../functions/coordination";
import PhotoJourney from "./PhotoJourney";
import ExperienceCover from "./ExperienceCover";
import {useEffect,useState} from "react";
import {firebaseConfigured} from "../lib/firebase";
import {computeOwnerStats,deleteExperienceRemote} from "../lib/morivoData";
import {showToast} from "../lib/toast";
import {tx} from "../lib/i18n";

// "2026-07-05" -> "Jul 5, 2026" / "5 ביולי 2026", read as a calendar date (no time-zone shift).
function tripDateLabel(iso,lang){const [y,m,d]=String(iso).split("-").map(Number);if(!y||!m||!d)return iso;try{return new Date(y,m-1,d).toLocaleDateString(lang,{day:"numeric",month:"short",year:"numeric"})}catch{return iso}}

export default function Dashboard({experience,experiences,setExperience,setView,openExperience,startAICreate,activeId,setActiveId,t,lang,isMaster=false}){
 const he=lang==="he";
 function goToCategory(view){
   if(activeId) setView(view);
   else document.getElementById("yourExperiencesList")?.scrollIntoView({behavior:"smooth",block:"start"});
 }
 const [deletingId,setDeletingId]=useState(null);
 // Trips deleted here stay hidden even if the open trip is still held in memory (see rows below).
 const [deletedIds,setDeletedIds]=useState([]);
 const [stats,setStats]=useState({participants:0,missionsCompleted:0,memoriesCreated:0});
 const [search,setSearch]=useState("");
 const [statusFilter,setStatusFilter]=useState("all");
 const rows=(experiences?.length ? experiences : experience?.id?[experience]:[]).filter(x=>!deletedIds.includes(x.id));
 const d=t.dashboard;
 function statusOf(x){return x.paused?"paused":x.status==="live"?"live":"draft"}
 const statusLabel={all:d.filterAll,live:d.filterLive,draft:d.filterDraft,paused:d.filterPaused};
 const q=search.trim().toLowerCase();
 const visibleRows=rows.filter(x=>
   (statusFilter==="all"||statusOf(x)===statusFilter)&&
   (!q||[x.name,x.location,x.type].filter(Boolean).some(v=>v.toLowerCase().includes(q)))
 );

 useEffect(()=>{
   let alive=true;
   if(firebaseConfigured&&experiences?.length){
     computeOwnerStats(experiences).then(s=>{if(alive)setStats(s)});
   }else setStats({participants:0,missionsCompleted:0,memoriesCreated:0});
   return ()=>{alive=false};
 },[experiences]);

 async function remove(x,e){
   e.stopPropagation();
   if(!window.confirm(d.confirmDelete(x.name||"")))return;
   setDeletingId(x.id);
   try{
    await deleteExperienceRemote(x);
    setDeletedIds(ids=>[...ids,x.id]);
    if(activeId===x.id)setActiveId(null);
    // Without this, deleting the only (and open) trip showed it again as the empty-list fallback.
    if(experience?.id===x.id)setExperience?.({id:null,name:"",type:"",location:"",people:0,story:"",flow:[],status:"draft",joinCode:""});
   }
   catch(err){showToast(err.message)}finally{setDeletingId(null)}
 }

 return <section className="dashboardPage dashboardWarm">
   <div className="dashboardWelcome"><div><span className="tag">{tx(lang,"מרחב החוויות שלך","YOUR EXPERIENCE SPACE")}</span><p>{tx(lang,"יש רגעים שכדאי להפוך לסיפור.","Some moments deserve a story.")}</p></div>{isMaster&&<button className="masterQuickAccess" onClick={()=>setView("master")}>◈ {tx(lang,"ניהול כל החוויות","Manage all experiences")}</button>}</div>
   <div className="hero morivoHero">
     <div className="heroCopy">
       <div className="tag">{d.tag}</div>
       <h1>{d.heroTitle1}<span>{d.heroTitleHighlight}</span></h1>
       <p>{d.heroSub}</p>
       <div className="actions heroActions">
         <button className="aiCta" onClick={startAICreate}><span className="spark">✦</span>{d.createWithAI}</button>
       </div>
     </div>
     <PhotoJourney/>
   </div>
   <div className="journeyPromise" aria-label={tx(lang,"מחוויה לזיכרון","From experience to memory")}>{([tx(lang,"רעיון שמתחיל איתך","An idea that starts with you"),tx(lang,"מסע שחווים ביחד","A journey you share"),tx(lang,"ספר שנשאר לתמיד","A book to keep forever")]).map((text,i)=><div key={text}><span>{String(i+1).padStart(2,"0")}</span><p>{text}</p></div>)}</div>

   <div className="kpis dashboardKpis">
     <button className="kpiBtn" onClick={()=>document.getElementById("yourExperiencesList")?.scrollIntoView({behavior:"smooth",block:"start"})}><small>{d.experiences}</small><b>{experiences?.length||0}</b><span>→</span></button>
     <button className="kpiBtn" onClick={()=>goToCategory("runtime")}><small>{d.participants}</small><b>{stats.participants}</b><span>→</span></button>
     <button className="kpiBtn" onClick={()=>goToCategory("runtime")}><small>{d.missionsCompleted}</small><b>{stats.missionsCompleted}</b><span>→</span></button>
     <button className="kpiBtn" onClick={()=>goToCategory("memory")}><small>{d.memoriesCreated}</small><b>{stats.memoriesCreated}</b><span>→</span></button>
   </div>

   <div className="panel experiencePanel" id="yourExperiencesList">
     <div className="sectionHead"><div><div className="tag">{d.yourExperiences}</div><h2>{d.yourExperiences}</h2></div><button className="roundCreate" onClick={startAICreate} aria-label={d.createWithAI}>＋</button></div>
     {rows.length>1&&<div className="experienceFilters">
       <input type="search" className="experienceSearch" placeholder={d.searchPlaceholder} value={search} onChange={e=>setSearch(e.target.value)} aria-label={d.searchPlaceholder}/>
       <div className="chipRow">
         {["all","live","draft","paused"].map(key=><button type="button" key={key} className={"chip "+(statusFilter===key?"selected":"")} onClick={()=>setStatusFilter(key)}>{statusLabel[key]}</button>)}
       </div>
     </div>}
     <div className="experienceGrid">
     {visibleRows.map(x=><article className="experienceRow experienceRowClickable" key={x.id} role="button" tabIndex={0} onClick={()=>openExperience(x,x.wizardDraft?"ai":"studio")} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openExperience(x,x.wizardDraft?"ai":"studio")}}}>
       <ExperienceCover experience={x}><span className={"experienceStatus "+(x.paused?"paused":x.status==="live"?"live":"draft")}>{x.paused?(tx(lang,"מושהית","Paused")):x.status==="live"?(tx(lang,"פעילה עכשיו","Live now")):x.wizardDraft?d.unfinishedDraft:isLockedSample(x)?(tx(lang,"חוויה לדוגמה","Sample experience")):(tx(lang,"בדרך להרפתקה","In the making"))}</span><span className="experienceCoverPlace">{x.location||x.type||"MORIVO"}</span></ExperienceCover>
       <div className="experienceInfo"><h3>{x.name||d.draft}</h3><p>{x.wizardDraft?d.continueDraft:`${coordination.journeyFlow(x.flow||[]).length} ${tx(lang,"תחנות במסע","stops in your story")}`}{x.startDate&&<> <span>·</span> {tripDateLabel(x.startDate,lang)}</>}</p></div>
       <div className="rowActions">
         <button className="openExperience" onClick={e=>{e.stopPropagation();openExperience(x,x.wizardDraft?"ai":"studio")}}>{x.wizardDraft?d.resumeDraft:d.open}<span>→</span></button>
         {firebaseConfigured && x.id && <button className="danger" disabled={deletingId===x.id} onClick={e=>remove(x,e)}>{deletingId===x.id?d.deleting:d.delete}</button>}
       </div>
     </article>)}
     {!rows.length&&<div className="dashboardEmpty"><img src="/morivo-memories.svg" alt=""/><div><h3>{tx(lang,"הסיפור הבא שלכם מתחיל כאן","Your next story starts here")}</h3><p>{tx(lang,"טיול, יום הולדת או יום מיוחד ביחד — ספרו ל־Morivo מה מתכננים.","A trip, a birthday or a day together — tell Morivo what you have in mind.")}</p><button className="primary" onClick={startAICreate}>{d.createWithAI}</button></div></div>}
     {rows.length>0&&!visibleRows.length&&<p className="contextHint">{d.noMatches}</p>}
     </div>
   </div>
 </section>
}
