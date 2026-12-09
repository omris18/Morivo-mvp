"use client";
import {useEffect,useState} from "react";
import bookingLinks from "../functions/bookingLinks";
import {tx,txf} from "../lib/i18n";
import familiesDomain from "../functions/families";
import staysDomain from "../functions/stays";
import {isDayTripType} from "../lib/tripTypes";

const fmt=(iso,lang)=>{try{return new Date(iso+"T00:00:00").toLocaleDateString(lang==="he"?"he-IL":lang||"en",{day:"numeric",month:"short"})}catch{return iso}};

// Booking search for one stay: the destination's hotel (when decided) or the destination itself,
// with that destination's dates (functions/stays.js) and each family's party - or the whole
// group's when the trip has no families.
function stayLinks(experience,families,stay){
 const ss=stay?(stay.hotel||stay.destination):experience.location;
 const checkin=stay?.checkin||experience.startDate,checkout=stay?.checkout||experience.endDate;
 const dest=stay?.destination||null;
 if(families.length)return families.map(f=>({key:f.id,family:f,href:bookingLinks.bookingUrl(familiesDomain.familyBookingUrl(f,ss,checkin,checkout),experience,f.id,dest)}));
 return [{key:"group",family:null,href:bookingLinks.bookingUrl("https://www.booking.com/searchresults.html?"+new URLSearchParams({ss:ss||""}),experience,null,dest)}];
}

function NightsInput({value,max,disabled,onSave,lang}){
 const [draft,setDraft]=useState(String(value));
 useEffect(()=>setDraft(String(value)),[value]);
 const commit=()=>{const n=Math.max(0,Math.min(max,Math.round(Number(draft))));if(!Number.isFinite(n)||n===value){setDraft(String(value));return}onSave(n)};
 return <label className="stayNights">{tx(lang,"לילות","Nights")}
  <input type="number" inputMode="numeric" min="0" max={max} value={draft} disabled={disabled} onChange={e=>setDraft(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}}/>
 </label>;
}

// Where to sleep, with a Booking search per family. A trip through several destinations gets one
// block per destination - its hotel, its own dates and nights - so each hotel search opens on the
// right dates. In Studio (onNightsChange) the organizer can move nights between destinations.
export default function FamilyAccommodation({experience,lang,familyId,onNightsChange,disabled}){
 const families=(experience.families||[]).filter(f=>!familyId||f.id===familyId);
 // A day trip has no stays - nothing about rooms or hotels.
 if(isDayTripType(experience.type))return null;
 const stays=staysDomain.destinationStays(experience);
 const multi=stays.length>1;
 if(!multi&&!families.length)return null;
 const total=multi?staysDomain.nightsBetween(experience.startDate,experience.endDate):0;
 const familyLine=f=>f&&<><b>{f.name}</b> · {f.adults} + {f.children} · {f.rooms||1} {tx(lang,"חדרים","rooms")} · </>;
 const linkText=f=>f?tx(lang,"חיפוש לינה להרכב הזה","Search stays for this family"):tx(lang,"חיפוש לינה לכל הקבוצה","Search stays for the whole group");
 const saveNights=(dest,n)=>onNightsChange?.({...(experience.destinationNights||{}),[dest]:n});
 return <section className="familyPassport">
  <h3>{families.length?tx(lang,"לינה לפי הרכב המשפחה","Stays for each family"):tx(lang,"לינה בכל יעד","Where you stay")}</h3>
  {multi?<>
   <p className="stayIntro">{txf(lang,"הטיול עובר ב-{0} יעדים. לכל יעד חיפוש נפרד בבוקינג עם התאריכים שלו.","The trip visits {0} destinations. Each one has its own Booking search with its own dates.",stays.length)}</p>
   {stays.map((s,i)=><div className="stayBlock" key={s.destination}>
    <div className="stayHead">
     <b>{i+1}. {s.destination}</b>
     <span>{fmt(s.checkin,lang)} – {fmt(s.checkout,lang)} · {s.nights===1?tx(lang,"לילה אחד","1 night"):txf(lang,"{0} לילות","{0} nights",s.nights)}</span>
     {onNightsChange&&<NightsInput value={s.nights} max={total} disabled={disabled} lang={lang} onSave={n=>saveNights(s.destination,n)}/>}
    </div>
    {s.hotel&&<p className="stayHotel">🏨 {s.hotel}</p>}
    {s.nights>0?stayLinks(experience,families,s).map(l=><p key={l.key}>{familyLine(l.family)}<a href={l.href} target="_blank" rel="noopener noreferrer">{linkText(l.family)} ↗</a></p>)
     :<p className="stayHotel">{tx(lang,"אין לינה ביעד הזה.","No nights in this destination.")}</p>}
   </div>)}
   {onNightsChange&&<p className="stayNote">{txf(lang,"סה״כ {0} לילות. שינוי מספר הלילות ביעד מזיז את התאריכים של היעדים שאחריו; היעדים שלא שיניתם מקבלים את שאר הלילות.","{0} nights in total. Changing a destination's nights moves the dates of the ones after it; destinations you didn't change get the remaining nights.",total)}{experience.destinationNights&&Object.keys(experience.destinationNights).length>0&&<> <button type="button" className="linkButton" disabled={disabled} onClick={()=>onNightsChange(null)}>{tx(lang,"חזרה לחלוקה לפי התוכנית","Back to the plan's split")}</button></>}</p>}
  </>:stayLinks(experience,families,null).map(l=><p key={l.key}>{familyLine(l.family)}<a href={l.href} target="_blank" rel="noopener noreferrer">{linkText(l.family)}</a></p>)}
  <small>{tx(lang,"החיפוש כולל את גילי הילדים. יש לאמת תפוסה וזמינות מול מקום האירוח.","Search includes children’s ages. Confirm occupancy and availability with the property.")}</small>
 </section>;
}
