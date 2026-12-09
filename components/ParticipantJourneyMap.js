"use client";

import {buildRouteGroups,dayRangeText} from "../lib/routeGroups";
import {routeLabels} from "../lib/i18n";
import {tx,txf} from "../lib/i18n";
import staysDomain from "../functions/stays";

const ROUTE_D="M92 60 C470 95, 500 180, 135 235 S95 390, 470 420 S500 585, 130 635 S115 760, 500 780";
const typeIcons={photo:"📸",video:"🎬",map:"🗺️",quiz:"✅",puzzle:"🧩",note:"✍️",story:"📖",branch:"🔀"};

export default function ParticipantJourneyMap({experience,flow,prog,idx,finished,lang,p,missionDayLocked,onOpenMission}){
 const he=lang==="he";
 const L=routeLabels(lang);
 const rawGroups=buildRouteGroups(experience,flow,lang);
 // The coordination group (hotel/attraction choice missions - see buildRouteGroups) isn't a
 // physical place, so it's kept out of the single/multi-destination counting below (a trip with
 // one real destination plus a coordination section is still a "single destination" trip for
 // this map), then placed back as its own first stop so those missions stay reachable here -
 // this map is the only way participants open a mission at all (see Participant.js).
 const coordinationGroup=rawGroups.find(g=>g.key==="coordination");
 const destinationGroups=rawGroups.filter(g=>g.key!=="coordination");
 const singleDestination=destinationGroups.length<=1&&destinationGroups[0];
 // A trip with only one real destination shouldn't merge every mission into a single card -
 // it still gets the same curved multi-stop map, just with each mission as its own stop along
 // the route and the shared destination named once, at the top, instead of on every cube.
 const expandedGroups=singleDestination
  ? destinationGroups[0].missions.map(({m,i})=>({key:m.id,label:m.title,destination:destinationGroups[0].destination,missions:[{m,i}]}))
  : destinationGroups;
 const groups=coordinationGroup?[coordinationGroup,...expandedGroups]:expandedGroups;
 const destinationLabel=singleDestination?(destinationGroups[0].label||experience.location||experience.name||""):"";
 const completedIds=prog.completedMissionIds||[];
 // Stops are stacked by their real heights, so cards never overlap: a finished stop shrinks to a
 // slim card (title, ✓ and a small "open" button to add photos later), which brings the next
 // stop fully into view. X alternates left/right for the "winding road" look.
 const n=groups.length,GAP=16;
 const stopState=g=>g.missions.every(({m})=>completedIds.includes(m.id))?"completed":!finished&&g.missions.some(({i})=>i===idx)?"current":"future";
 const stopHeight=g=>{const st=stopState(g);if(st==="completed")return 60;const rows=Math.ceil(g.missions.length/5);return 112+rows*34+(st==="current"?12:0)};
 let acc=0;
 const points=groups.map((g,i)=>{const h=stopHeight(g),y=acc+h/2;acc+=h+GAP;return {x:n<=1?50:(i%2===0?38:62),y}});
 const stopsHeight=Math.max(360,acc-GAP);
 const activeGroupIndex=finished?groups.length:groups.findIndex(g=>g.missions.some(({i})=>i===idx));
 const progress=groups.length<=1?(finished?1:0):Math.max(0,Math.min(1,(finished?groups.length-1:activeGroupIndex)/Math.max(1,groups.length-1)));
 const statusText=finished?p.journeyComplete:p.missionOf(idx+1,flow.length);
 // Where the group sleeps (functions/stays.js): the hotel of the current mission's destination,
 // shown above the route with one-tap directions; it changes as the trip moves on.
 const stays=staysDomain.staysOf(experience);
 const currentStay=(!finished&&flow[idx]&&staysDomain.stayForMission(experience,flow[idx],stays))||(stays.length===1?stays[0]:null);
 const multiStay=stays.length>1;
 function showMission(event,m,i,isActive){onOpenMission(m,isActive)}
 // The cartoon drawn for this trip (functions/experienceArtwork.js) - the same picture the organizer sees.
 const art=experience?.routeArtwork?.url||experience?.celebrationPortrait?.useAsBackground&&experience?.celebrationPortrait?.cartoonUrl||null;
 return <>
  {currentStay&&<a className="stayBar" href={staysDomain.stayNavUrl(currentStay)} target="_blank" rel="noopener noreferrer">
   <span className="stayBarIcon" aria-hidden="true">🏨</span>
   <span className="stayBarText"><small>{multiStay&&currentStay.destination?txf(lang,"המלון שלכם ב{0}","Your hotel in {0}",currentStay.destination):tx(lang,"המלון שלכם","Your hotel")}</small><b>{currentStay.name}</b></span>
   <span className="stayBarGo">🧭 {tx(lang,"ניווט","Directions")}</span>
  </a>}
  <div className={"journeySvgMap"+(art?" hasArt":"")} style={{"--stops-h":`${stopsHeight}px`}}>
  {art&&<><div className="journeyArt" aria-hidden="true" style={{backgroundImage:`url("${art}")`}}/><div className="journeyArtHero" aria-hidden="true" style={{backgroundImage:`url("${art}")`}}/></>}
  <div className="mapTitle"><div><strong>{singleDestination?destinationLabel:L.movingBetweenStops}</strong><small>{statusText}</small></div><span>🗺️</span></div>
  <svg className="routeSvg" viewBox="0 0 600 820" preserveAspectRatio="none" aria-hidden="true">
   <defs><linearGradient id="participantProgressGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7c3aed"/><stop offset="55%" stopColor="#ec4899"/><stop offset="100%" stopColor="#f97316"/></linearGradient></defs>
   <path className="routePath" d={ROUTE_D}/>
   <path className="routeDash" d={ROUTE_D}/>
   <path className="routeProgress" pathLength="1" style={{strokeDashoffset:1-progress}} d={ROUTE_D}/>
  </svg>
  <div className="mapStopsLayer">
   {groups.map((g,gi)=>{
    const pos=points[gi];
    const state=stopState(g);
    const stay=g.key==="coordination"?null:staysDomain.stayForMission(experience,g.missions[0].m,stays);
    const hotel=stay?.name||null;
    const gpsMission=g.missions.find(({m})=>Number.isFinite(m.lat)&&Number.isFinite(m.lng))?.m;
    const navHref=gpsMission?`https://www.google.com/maps/search/?api=1&query=${gpsMission.lat},${gpsMission.lng}`:null;
    // Each destination shows its own hotel button when the hotel changes along the trip.
    const hotelHref=multiStay&&stay?staysDomain.stayNavUrl(stay):null;
    const rangeText=dayRangeText(g.missions,lang,experience);
    const stopCaption=g.key==="coordination"?L.coordinationCaption:L.journeyStop;
    const defaultMission=(g.missions.find(({i})=>i===idx)||g.missions[0]).m;
    const defaultIndex=flow.findIndex(m=>m.id===defaultMission.id),defaultActive=defaultMission.id===flow[idx]?.id&&!finished;
    const openDefault=e=>showMission(e,defaultMission,defaultIndex,defaultActive);
    return <div className={`mapStop ${state}`} key={g.key} style={{left:`${pos.x}%`,top:`${pos.y}px`}}>
     <div className="mapStopCard" role="button" tabIndex={0} onClick={openDefault} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openDefault(e)}}}>
      {rangeText&&<span className="mapDayBadge">{rangeText}</span>}
      <div className="mapStopHead">
       <span className="mapStopIcon">{g.key==="coordination"?"🧭":g.missions.length===1?(typeIcons[g.missions[0].m.type]||"📍"):"📍"}</span>
       <div className="mapStopCopy"><strong>{g.label}</strong><small>{hotel||stopCaption}</small></div>
       {state==="completed"&&<button type="button" className="mapMiniBtn mapReopen" onClick={e=>{e.stopPropagation();openDefault(e)}} aria-label={`${p.openMission}: ${g.label}`}>{p.openMission}</button>}
      </div>
      <div className="mapStopActions">
       {navHref&&<a className="mapMiniBtn" href={navHref} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>📍 {p.navigate}</a>}
       {hotelHref&&<a className="mapMiniBtn mapHotelBtn" href={hotelHref} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()} aria-label={txf(lang,"ניווט למלון {0}","Directions to {0}",hotel)}>🏨 {tx(lang,"למלון","Hotel")}</a>}
       <button type="button" className="mapMiniBtn" onClick={e=>{e.stopPropagation();openDefault(e)}}>{p.openMission}</button>
      </div>
      <div className="destinationDays">
       {g.missions.map(({m,i})=>{
        const mDone=completedIds.includes(m.id);
        const isActive=!finished&&i===idx;
        const dayState=mDone?"done":isActive?(missionDayLocked?"locked":"today"):"future";
        return <button type="button" key={m.id} className={`destinationDay ${dayState}`} onClick={e=>{e.stopPropagation();showMission(e,m,i,isActive)}} aria-label={m.title}>
         <span className="destinationDayDot">{isActive&&missionDayLocked?"🔒":(i+1)}{mDone&&<i className="destinationDayCheck">✓</i>}{typeIcons[m.type]&&<i className="destinationDayType">{typeIcons[m.type]}</i>}</span>
        </button>;
       })}
      </div>
     </div>
    </div>;
   })}
   {points[activeGroupIndex]&&!finished&&<div className="mapPlane" style={{left:`${points[activeGroupIndex].x}%`,top:`${points[activeGroupIndex].y}px`}}>✈️</div>}
  </div>
  {art&&<div className="journeySpacer" aria-hidden="true"/>}
  <div className="mapLegend"><span className="done"><i></i>{tx(lang,"הושלם","Done")}</span><span className="now"><i></i>{tx(lang,"עכשיו","Now")}</span><span className="next"><i></i>{tx(lang,"עתידי","Upcoming")}</span></div>

 </div>
 </>;
}
