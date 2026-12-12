"use client";
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {createPortal,flushSync} from "react-dom";
import "@fontsource/frank-ruhl-libre/400.css";
import "@fontsource/frank-ruhl-libre/500.css";
import "@fontsource/frank-ruhl-libre/700.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/cormorant-garamond/600.css";
import {tx,txf,routeLabels} from "../lib/i18n";
import {pieceAtGridIndex} from "../lib/familyPuzzle";
import {planBook,spreadsOf,clothFor} from "../lib/memoryLayout";
import s from "./MemoryAlbum.module.css";

const isVideo=p=>String(p?.contentType||"").startsWith("video/");
const two=n=>String(n).padStart(2,"0");
const plain=text=>String(text||"").replace(/https?:\/\/\S+/g,"").replace(/[ \t]+/g," ").trim();
const localeOf=lang=>lang==="he"?"he-IL":(lang||"en");
function parseDay(iso){const [y,m,d]=String(iso||"").split("-").map(Number);return y&&m&&d?new Date(Date.UTC(y,m-1,d)):null}
function formatRange(lang,start,end){
 const a=parseDay(start),b=parseDay(end)||a;if(!a)return "";
 try{const f=new Intl.DateTimeFormat(localeOf(lang),{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});return b&&b>a&&f.formatRange?f.formatRange(a,b):f.format(a)}catch{return start}
}
function dayDate(start,day){const a=parseDay(start);if(!a||!Number.isFinite(day))return null;return new Date(a.getTime()+(day-1)*86400000).toISOString().slice(0,10)}
function names(lang,list){const clean=[...new Set(list.map(x=>String(x||"").trim()).filter(Boolean))];if(!clean.length)return "";try{return new Intl.ListFormat(localeOf(lang),{style:"long",type:"conjunction"}).format(clean)}catch{return clean.join(" · ")}}

// Width (aspect) of every photo, learnt as the images load, so portraits get tall slots.
function usePhotoRatios(photos){
 const [ratios,setRatios]=useState({});
 const ids=photos.map(p=>p.id).join("|");
 useEffect(()=>{
  let alive=true;const pending={};let timer=null;
  const commit=()=>{timer=null;if(alive)setRatios(r=>({...r,...pending}))};
  for(const p of photos){
   if(isVideo(p)||!p.downloadURL)continue;
   const img=new Image();
   img.onload=()=>{if(img.naturalWidth&&img.naturalHeight){pending[p.id]=img.naturalWidth/img.naturalHeight;if(!timer)timer=setTimeout(commit,120)}};
   img.src=p.downloadURL;
  }
  return()=>{alive=false;if(timer)clearTimeout(timer)};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ids]);
 return ratios;
}

function Media({photo,alt,eager,fit}){
 if(isVideo(photo))return <><video className={s.media} src={photo.downloadURL} controls playsInline preload="metadata" aria-label={alt}/><span className={s.videoNote}>▶</span></>;
 const img=<img className={`${s.media} ${fit==="contain"?s.contain:""}`} src={photo.downloadURL} alt={alt} loading={eager?"eager":"lazy"} decoding="async" draggable={false}/>;
 return eager?img:<a className={s.mediaLink} href={photo.downloadURL} target="_blank" rel="noopener noreferrer">{img}</a>;
}

function Folio({n}){return <span className={s.folio}>{n}</span>}

function Kicker({chapter,ctx}){
 const day=Number(chapter.mission?.day);
 const parts=[Number.isFinite(day)&&day>0?routeLabels(ctx.lang).day(day):"",ctx.sectioned==="destination"?"":plain(chapter.mission?.destination)].filter(Boolean);
 return parts.length?<span className={s.kicker}>{parts.join(" · ")}</span>:null;
}

function Quotes({quotes,ctx}){
 const total=quotes.reduce((n,q)=>n+String(q.text||"").length,0);
 const size=total>480?s.qSmall:total>220?s.qMedium:s.qLarge;
 return <div className={`${s.quotes} ${size}`}>{quotes.map(q=><blockquote key={q.id} className={s.quote}><div dir="auto">{q.text}</div>{q.participantName&&<cite>{q.participantName}</cite>}</blockquote>)}</div>;
}

function Band({page,ctx,i}){
 const ch=page.chapter;
 const credits=[...new Set((page.photos||[]).map(p=>p.caption?"":p.participantName).filter(Boolean))];
 const captions=(page.photos||[]).map(p=>plain(p.caption)).filter(Boolean);
 return <footer className={s.band}>
  <span className={s.bandText}>
   {page.titled&&<><b>{two(ch.index+1)}</b><span className={s.bandTitle}>{ch.mission?.title}</span></>}
   {captions.length>0&&<em className={s.caption}>{captions.join(" · ")}</em>}
   {!captions.length&&credits.length>0&&<span className={s.credits}>{credits.join(" · ")}</span>}
  </span>
  <Folio n={i}/>
 </footer>;
}

function PhotoGrid({page,ctx}){
 const fit=page.template==="framed"?"contain":"cover";
 return <div className={`${s.grid} ${s["t_"+page.template]||""}`}>{page.photos.map((p,j)=><figure key={p.id} className={s.cell} data-slot={j}><Media photo={p} alt={p.caption||p.missionTitle||page.chapter.mission?.title||""} eager={ctx.eager} fit={fit}/></figure>)}</div>;
}

function PageBody({page,i,ctx}){
 const {m,info,cloth,lang}=ctx;
 switch(page.type){
 case "cover":{
  const photo=ctx.coverPhoto;
  return <div className={s.coverInner}>
   <div className={s.window}>{photo?<img src={photo.downloadURL} alt="" loading="eager" decoding="async" draggable={false}/>:info.coverArt?<img src={info.coverArt} alt="" draggable={false}/>:<span className={s.windowMotif}>✦</span>}</div>
   <div className={s.coverText}>
    <div role="heading" aria-level="1" className={s.coverTitle} dir="auto">{info.title||m.morivoMemoryBook}</div>
    {info.familyName&&<div className={s.coverFamily} dir="auto">{info.familyName}</div>}
    <div className={s.coverMeta}>{[formatRange(lang,info.startDate,info.endDate),plain(info.places)].filter(Boolean).join("  ·  ")}</div>
   </div>
  </div>;}
 case "back":return <div className={s.backInner}><span className={s.emblem}>M</span><span className={s.wordmark}>MORIVO</span></div>;
 case "endpaper":return <div className={s.endpaperInner} aria-hidden="true"/>;
 case "title":return <div className={s.titleInner}>
  <span className={s.kicker}>{m.morivoMemoryBook}</span>
  <div role="heading" aria-level="2" className={s.titleBig} dir="auto">{info.title||m.morivoMemoryBook}</div>
  <span className={s.rule}/>
  {info.familyName&&<div className={s.titleFamily} dir="auto">{info.familyName}</div>}
  {(info.startDate||info.places)&&<div className={s.titleMeta}>{formatRange(lang,info.startDate,info.endDate)}{info.startDate&&info.places?<br/>:null}{plain(info.places)}</div>}
  {info.travelers?.length>0&&<div className={s.titleNames} dir="auto">{names(lang,info.travelers)}</div>}
 </div>;
 case "story":return <div className={s.storyInner}>
  {page.first&&<><span className={s.kicker}>{m.ourStory}</span><span className={s.ruleStart}/></>}
  <div className={`${s.storyText} ${page.first?s.dropCap:""}`}>{page.paragraphs.map((p,k)=><div key={k} dir="auto">{p}</div>)}</div>
  <Folio n={i}/>
 </div>;
 case "contents":return <div className={s.contentsInner}>
  <div role="heading" aria-level="2" className={s.pageTitle}>{tx(lang,"תוכן העניינים","Contents")}</div>
  <ol className={s.toc}>{page.entries.map((e,k)=>{const sub=e.section?.days?(e.section.days[0]===e.section.days[1]?routeLabels(lang).day(e.section.days[0]):routeLabels(lang).dayRange(e.section.days[0],e.section.days[1])):"";return <li key={k}><span className={s.tocNum}>{two(k+1)}</span><span className={s.tocLabel} dir="auto">{e.label||(e.section?.day?routeLabels(lang).day(e.section.day):"")}{sub&&<span className={s.tocSub}>{sub}</span>}</span><span className={s.tocDots}/><span className={s.tocPage}>{e.page}</span></li>})}</ol>
  <Folio n={i}/>
 </div>;
 case "opener":{
  const sec=page.section,days=sec.days;
  const name=sec.label||(sec.day?routeLabels(lang).day(sec.day):"");
  const when=days&&info.startDate?formatRange(lang,dayDate(info.startDate,days[0]),dayDate(info.startDate,days[1])):"";
  const range=days&&sec.by==="destination"?(days[0]===days[1]?routeLabels(lang).day(days[0]):routeLabels(lang).dayRange(days[0],days[1])):"";
  const titles=[...new Set(sec.parts.filter(p=>!p.continuation).map(p=>p.mission?.title).filter(Boolean))].slice(0,6);
  return <div className={s.openerInner}>
   <span className={s.openerNum}>{two(page.number)}</span>
   <div className={s.openerText}>
    <div role="heading" aria-level="2" className={s.openerName} dir="auto">{name}</div>
    <span className={s.rule}/>
    {(range||when)&&<div className={s.openerWhen}>{[range,when].filter(Boolean).join("  ·  ")}</div>}
    {titles.length>0&&<ul className={s.openerList}>{titles.map(t=><li key={t} dir="auto">{t}</li>)}</ul>}
   </div>
  </div>;}
 case "words":{
  const ch=page.chapter,mission=plain(ch.mission?.text);
  const quoteChars=ch.quotes.reduce((n,q)=>n+q.text.length,0);
  return <div className={s.wordsInner}>
   <header className={s.chapterHead}>
    <span className={s.chapterNum}>{two(ch.index+1)}</span>
    <Kicker chapter={ch} ctx={ctx}/>
    <div role="heading" aria-level="2" className={s.chapterTitle} dir="auto">{ch.mission?.title}</div>
    {ch.continuation&&<span className={s.kicker}>{tx(lang,"המשך הסיפור","Our story, continued")}</span>}
    {!ch.continuation&&mission&&mission.length<=260&&quoteChars<=320&&<div className={s.missionLine} dir="auto">{mission}</div>}
   </header>
   {ch.quotes.length>0?<Quotes quotes={ch.quotes} ctx={ctx}/>:<div className={s.quiet}>{tx(lang,"רגע אחד. זיכרון שנשאר.","One moment. A lasting memory.")}</div>}
   <Folio n={i}/>
  </div>;}
 case "photoWords":{
  const ch=page.chapter;
  return <div className={s.pwInner}>
   <PhotoGrid page={{...page,template:page.photos.length===2?"pair":"bleed"}} ctx={ctx}/>
   <div className={s.pwText}>
    <Kicker chapter={ch} ctx={ctx}/>
    <div role="heading" aria-level="2" className={s.chapterTitleSm} dir="auto"><b>{two(ch.index+1)}</b> {ch.mission?.title}</div>
    <Quotes quotes={ch.quotes} ctx={ctx}/>
   </div>
   <Folio n={i}/>
  </div>;}
 case "photos":return <div className={`${s.photosInner} ${page.template==="bleed"?s.bleedPage:""}`}><PhotoGrid page={page} ctx={ctx}/><Band page={page} ctx={ctx} i={i}/></div>;
 case "along":return <div className={s.alongInner}>
  <div role="heading" aria-level="2" className={s.pageTitle}>{tx(lang,"לאורך הדרך","Along the way")}</div>
  <ul className={s.alongList}>{page.items.map(ch=>{const t=plain(ch.mission?.text);return <li key={ch.key}><span className={s.tocNum}>{two(ch.index+1)}</span><div><b dir="auto">{ch.mission?.title}</b>{t&&<div dir="auto">{t.length>150?t.slice(0,147).trimEnd()+"…":t}</div>}</div><span className={s.check}>✓</span></li>})}</ul>
  <Folio n={i}/>
 </div>;
 case "puzzle":{
  const puzzle=ctx.puzzle,total=puzzle.totalPieces||8,cols=4,rows=Math.ceil(total/cols);
  return <div className={s.puzzleInner}>
   <span className={s.kicker}>{info.familyName||m.morivoMemoryBook}</span>
   <div role="heading" aria-level="2" className={s.pageTitle}>{m.puzzleRevealTitle||tx(lang,"התמונה שהרכבנו יחד","The picture we built together")}</div>
   <div className={s.puzzleGrid} style={{gridTemplateColumns:`repeat(${cols},1fr)`,aspectRatio:String(puzzle.aspect||cols/rows)}}>{Array.from({length:total},(_,cell)=>{const piece=pieceAtGridIndex(puzzle.layout,total,cell),shown=ctx.puzzlePieces.has(piece),col=cell%cols,row=Math.floor(cell/cols);return <div key={cell} aria-label={`${piece}: ${shown?tx(lang,"נחשף","revealed"):tx(lang,"טרם נחשף","not yet revealed")}`} style={shown?{backgroundImage:`url(${puzzle.url})`,backgroundSize:`${cols*100}% ${rows*100}%`,backgroundPosition:`${col/(cols-1)*100}% ${rows>1?row/(rows-1)*100:0}%`}:undefined}>{!shown&&<span>✦</span>}</div>})}</div>
   <div className={s.puzzleNote}>{ctx.puzzlePieces.size===total?tx(lang,"כל משימה הוסיפה חלק. יחד יצרנו זיכרון שלם.","Each mission added a piece. Together we made a lasting memory."):`${ctx.puzzlePieces.size} / ${total} · ${tx(lang,"הזיכרון שלנו ממשיך להתמלא","Our memory is still taking shape")}`}</div>
   <Folio n={i}/>
  </div>;}
 case "notes":return <div className={s.notesInner}><div role="heading" aria-level="2" className={s.pageTitle}>{tx(lang,"הערות","Notes")}</div><div className={s.lines}/><Folio n={i}/></div>;
 case "colophon":return <div className={s.colophonInner}>
  <span className={s.ornament}>✦</span>
  {info.travelers?.length>0&&<><span className={s.kicker}>{tx(lang,"נוצר יחד על ידי","Made together by")}</span><div className={s.colophonNames} dir="auto">{names(lang,info.travelers)}</div></>}
  <div className={s.stats}>{[[info.stats?.photos,m.photosVideos],[info.stats?.words,m.quotes],[info.stats?.missions,m.missions]].filter(([n])=>n>0).map(([n,label])=><div key={label}><b>{n}</b><span>{label}</span></div>)}</div>
  <span className={s.rule}/>
  <div className={s.colophonMeta}><bdi>MORIVO</bdi>{info.startDate&&<>{"  ·  "}<bdi>{formatRange(lang,info.startDate,info.endDate)}</bdi></>}</div>
 </div>;
 default:return null;
 }
}

function Page({page,i,ctx,side}){
 const kind={cover:s.cover,back:s.back,endpaper:s.endpaper,opener:page.tinted?s.openerTinted:s.opener}[page.type]||"";
 return <section className={`${s.page} ${kind} ${s["p_"+page.type]||""} ${side?s["side_"+side]:""}`} style={{"--cloth":ctx.cloth.cloth,"--ink":ctx.cloth.ink}} aria-label={page.chapter?.mission?.title||page.section?.label||undefined}>
  <PageBody page={page} i={i} ctx={ctx}/>
 </section>;
}

export default function MemoryAlbum({chapters,lang,strings={},seed="morivo",canEdit=false,onSaveDesign,puzzle,puzzlePieces=new Set(),familyName,info={},canWriteStory=false,onWriteStory,writing=false}){
 const [draft,setDraft]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [at,setAt]=useState(0),[turn,setTurn]=useState("next"),[full,setFull]=useState(false),[printing,setPrinting]=useState(false);
 const [box,setBox]=useState({w:0,h:0});
 const stageRef=useRef(null),viewerRef=useRef(null),printRef=useRef(null),touch=useRef(null);
 const selected=draft??seed;
 const he=lang==="he";
 const allPhotos=useMemo(()=>chapters.flatMap(c=>c.photos||[]),[chapters]);
 const ratios=usePhotoRatios(allPhotos);
 const pages=useMemo(()=>planBook({chapters,seed:selected,ratios,story:info.story,puzzle:!!puzzle?.url}),[chapters,selected,ratios,info.story,puzzle?.url]);
 const cloth=clothFor(selected);
 const sectioned=useMemo(()=>pages.find(p=>p.type==="opener")?.section?.by||null,[pages]);
 const coverPhoto=useMemo(()=>{const imgs=allPhotos.filter(p=>!isVideo(p)&&p.downloadURL);return imgs.find(p=>(ratios[p.id]||0)>1.15)||imgs[0]||null},[allPhotos,ratios]);
 const m={morivoMemoryBook:"Morivo",ourStory:"Our story",photosVideos:"Photos & videos",quotes:"Quotes",missions:"Missions",...strings};
 const ctx={m,lang,cloth,sectioned,coverPhoto,puzzle,puzzlePieces,info:{familyName,...info}};

 // Page size: facing pages when there's room for a readable spread, one page at a time otherwise.
 useLayoutEffect(()=>{
  const el=stageRef.current;if(!el)return;
  const measure=()=>setBox({w:el.clientWidth,h:full?window.innerHeight:0});
  measure();const ro=new ResizeObserver(measure);ro.observe(el);window.addEventListener("resize",measure);
  return()=>{ro.disconnect();window.removeEventListener("resize",measure)};
 },[full]);
 const spread=box.w>=860;
 const nav=box.w<520?0:60;
 let pw=spread?Math.min((box.w-nav*2)/2,640):Math.min(box.w-nav*2,620);
 if(full&&box.h)pw=Math.min(pw,box.h-150);
 pw=Math.max(240,Math.floor(pw||320));
 const views=useMemo(()=>spread?spreadsOf(pages):pages.map((_,i)=>[i]),[spread,pages]);
 const view=Math.max(0,views.findIndex(v=>v.includes(Math.min(at,pages.length-1))));
 const go=useCallback(dir=>{const next=Math.min(views.length-1,Math.max(0,view+dir));if(next===view)return;setTurn(dir>0?"next":"prev");setAt(views[next][0])},[views,view]);
 const jump=v=>{setTurn(v>view?"next":"prev");setAt(views[v][0])};

 useEffect(()=>{
  if(!full)return;
  const onKey=e=>{if(e.key==="Escape")setFull(false)};
  document.addEventListener("keydown",onKey);const prev=document.body.style.overflow;document.body.style.overflow="hidden";
  return()=>{document.removeEventListener("keydown",onKey);document.body.style.overflow=prev};
 },[full]);
 function onKeyDown(e){
  if(e.key==="ArrowRight"){e.preventDefault();go(he?-1:1)}
  if(e.key==="ArrowLeft"){e.preventDefault();go(he?1:-1)}
 }
 function onTouchStart(e){touch.current=e.touches[0].clientX}
 function onTouchEnd(e){if(touch.current==null)return;const dx=e.changedTouches[0].clientX-touch.current;touch.current=null;if(Math.abs(dx)<50)return;go((dx<0)!==he?1:-1)}

 // Printing / PDF: every page at 21 x 21 cm, nothing of the app around it.
 const printBook=useCallback(async()=>{
  setMessage(tx(lang,"מכינים את הספר להדפסה…","Preparing your book for print…"));
  flushSync(()=>setPrinting(true));
  const imgs=[...(printRef.current?.querySelectorAll("img")||[])];
  await Promise.race([Promise.all(imgs.map(img=>img.complete?Promise.resolve():new Promise(r=>{img.onload=img.onerror=r}))),new Promise(r=>setTimeout(r,20000))]);
  setMessage("");
  window.print();
 },[lang]);
 useEffect(()=>{
  const style=document.createElement("style");style.dataset.photobook="";
  const before=()=>{if(!printRef.current)flushSync(()=>setPrinting(true));style.textContent="@page{size:210mm 210mm;margin:0}";document.head.appendChild(style);document.body.classList.add(s.printing)};
  const after=()=>{style.remove();document.body.classList.remove(s.printing);setPrinting(false)};
  const request=()=>printBook();
  window.addEventListener("beforeprint",before);window.addEventListener("afterprint",after);window.addEventListener("morivo:print-book",request);
  return()=>{window.removeEventListener("beforeprint",before);window.removeEventListener("afterprint",after);window.removeEventListener("morivo:print-book",request);after()};
 },[printBook]);

 // "Change design" always looks different: a new seed whose cover cloth isn't the current one
 // (with ~8 cloths, a plain random seed kept the same cover about one time in eight).
 const otherDesign=current=>{const was=clothFor(current).key;for(let i=0;i<40;i++){const next=String(Date.now())+Math.random().toString(36).slice(2,6)+i;if(clothFor(next).key!==was)return next}return String(Date.now())};
 async function save(){setBusy(true);setMessage("");try{await onSaveDesign({version:2,seed:selected});setDraft(null);setMessage(tx(lang,"העיצוב נשמר","Design saved"))}catch{setMessage(tx(lang,"לא הצלחנו לשמור. העיצוב עדיין בתצוגה מקדימה; נסו שוב.","Could not save. Your preview is still here; try again."))}finally{setBusy(false)}}

 const current=views[view]||[0];
 const label=current.length===2?txf(lang,"עמודים {0}–{1} מתוך {2}","Pages {0}–{1} of {2}",current[0],current[1],pages.length-1):current[0]===0?tx(lang,"כריכה","Cover"):current[0]===pages.length-1?tx(lang,"כריכה אחורית","Back cover"):txf(lang,"עמוד {0} מתוך {1}","Page {0} of {1}",current[0],pages.length-1);
 const sides=current.length===2?["start","end"]:[null];

 return <div className={`${s.viewer} ${full?s.full:""} ${pw<=520&&!spread?s.narrow:""}`} ref={viewerRef} style={{"--pw":`${pw}px`}}>
  <div className={s.toolbar}>
   {canEdit&&<>
    <button type="button" disabled={busy} onClick={()=>{setDraft(otherDesign(selected));setMessage("")}}>✦ {tx(lang,"עיצוב אחר","Change design")}</button>
    {draft!==null&&<button type="button" className={s.primary} disabled={busy} onClick={save}>{busy?tx(lang,"שומר…","Saving…"):tx(lang,"שמירת העיצוב","Save design")}</button>}
    {draft!==null&&<button type="button" disabled={busy} onClick={()=>{setDraft(null);setMessage("")}}>{tx(lang,"חזרה לעיצוב השמור","Restore saved design")}</button>}
   </>}
   {canWriteStory&&<button type="button" disabled={writing} onClick={onWriteStory}>{writing?m.writing:info.story?m.rewriteWithAI:m.writeWithAI}</button>}
   <button type="button" onClick={()=>setFull(f=>!f)}>{full?tx(lang,"סגירת מסך מלא","Close full screen"):tx(lang,"מסך מלא","Full screen")}</button>
   <span className={s.status} role="status">{message||(canEdit?(draft!==null?tx(lang,"תצוגה מקדימה · טרם נשמרה","Preview · not saved"):tx(lang,"העיצוב השמור שלכם","Your saved design")):"")}</span>
  </div>
  <div className={s.stage} ref={stageRef} tabIndex={0} onKeyDown={onKeyDown} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} aria-roledescription={tx(lang,"ספר","book")} aria-label={info.title||m.morivoMemoryBook}>
   {nav>0&&<button type="button" className={`${s.turn} ${s.turnPrev}`} disabled={view===0} onClick={()=>go(-1)} aria-label={tx(lang,"העמוד הקודם","Previous page")}>{he?"›":"‹"}</button>}
   <div className={`${s.spread} ${current.length===2?s.open:s.single} ${turn==="next"?s.turnNext:s.turnBack}`} key={`${view}:${spread}:${selected}`}>
    {current.map((idx,k)=><Page key={pages[idx].key} page={pages[idx]} i={idx} ctx={ctx} side={sides[k]}/>)}
   </div>
   {nav>0&&<button type="button" className={`${s.turn} ${s.turnNextBtn}`} disabled={view===views.length-1} onClick={()=>go(1)} aria-label={tx(lang,"העמוד הבא","Next page")}>{he?"‹":"›"}</button>}
  </div>
  <div className={s.scrub}>
   {nav===0&&<button type="button" disabled={view===0} onClick={()=>go(-1)} aria-label={tx(lang,"העמוד הקודם","Previous page")}>{he?"→":"←"}</button>}
   <input type="range" min={0} max={views.length-1} value={view} onChange={e=>jump(Number(e.target.value))} aria-label={label} dir={he?"rtl":"ltr"}/>
   {nav===0&&<button type="button" disabled={view===views.length-1} onClick={()=>go(1)} aria-label={tx(lang,"העמוד הבא","Next page")}>{he?"←":"→"}</button>}
   <span aria-live="polite">{label}</span>
  </div>
  {printing&&typeof document!=="undefined"&&createPortal(<div className={s.printRoot} ref={printRef} dir={he?"rtl":"ltr"} lang={lang}>{pages.map((p,i)=><Page key={p.key} page={p} i={i} ctx={{...ctx,eager:true}}/>)}</div>,document.body)}
 </div>;
}
