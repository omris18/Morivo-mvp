// Plans the memory book as a sequence of square pages, the way a printed photo book is made:
// cover, endpaper, title page, story, contents, then the trip itself (section openers, photo
// pages, words pages), a closing page and the back cover. Everything here is deterministic for a
// given design seed and set of photos, so a saved design looks the same on every device, after a
// reload and in the exported PDF. "New design" just picks another seed.

export function seedNumber(value){let h=2166136261;for(const c of String(value)){h=Math.imul(h^c.charCodeAt(0),16777619)}return h>>>0}
export function randomSource(seed){let n=seedNumber(seed);return()=>{n+=0x6D2B79F5;let t=Math.imul(n^(n>>>15),1|n);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296}}

// Splits long written memories so no page overflows, without losing a single character.
export function paginateAlbum(chapters){return chapters.flatMap(ch=>{const chunks=(ch.quotes||[]).flatMap(q=>{const text=String(q.text||'');const parts=[];let rest=text;while(rest.length>420){let at=rest.lastIndexOf(' ',420);if(at<180)at=420;parts.push(rest.slice(0,at));rest=rest.slice(at).trimStart()}if(rest)parts.push(rest);return parts.map((text,i)=>({...q,id:`${q.id}-${i}`,text}))});const photos=ch.photos||[];return Array.from({length:Math.max(1,Math.ceil(photos.length/4),Math.ceil(chunks.length/2))},(_,i)=>({...ch,key:`${ch.key}:part${i}`,continuation:i>0,photos:photos.slice(i*4,i*4+4),quotes:chunks.slice(i*2,i*2+2)}))})}

// Book cloth colours for the cover. `ink` is the foil/deboss colour that reads on that cloth.
export const CLOTHS=[
 {key:"midnight",cloth:"#1f2b45",ink:"#e8d7ae"},
 {key:"forest",cloth:"#2e4a3e",ink:"#ead9b0"},
 {key:"terracotta",cloth:"#9a5a40",ink:"#f6e7cf"},
 {key:"sage",cloth:"#7f8c72",ink:"#fbf3e2"},
 {key:"sand",cloth:"#d7c6a5",ink:"#3b2f22"},
 {key:"blush",cloth:"#d8b2a4",ink:"#3f2925"},
 {key:"charcoal",cloth:"#33312f",ink:"#e5d3a8"},
];
export function clothFor(seed){return CLOTHS[seedNumber(`${seed}:cloth`)%CLOTHS.length]}

const isVideo=p=>String(p?.contentType||"").startsWith("video/");
const ratioOf=(p,ratios)=>Number(ratios?.[p.id])||(isVideo(p)?16/9:1.5);
const isPortrait=r=>r<0.9;

// Chooses how the photos of one page are arranged, from how many there are and which way each
// one faces (portrait photos go into tall slots), and returns them in slot order.
export function photoLayout(rnd,photos,ratios={}){
 const pick=list=>list[Math.floor(rnd()*list.length)%list.length];
 const withR=photos.map(p=>({p,r:ratioOf(p,ratios)}));
 const portraits=withR.filter(x=>isPortrait(x.r)),wide=withR.filter(x=>!isPortrait(x.r));
 const order=list=>list.map(x=>x.p);
 const n=photos.length;
 if(n<=1)return {template:isPortrait(withR[0]?.r||1.5)?"framed":pick(["bleed","framed","square"]),photos};
 if(n===2){
  if(portraits.length===2)return {template:"pair",photos};
  if(wide.length===2)return {template:pick(["stack","offset"]),photos};
  return {template:"duo",photos:order([...wide,...portraits])};
 }
 if(n===3){
  if(portraits.length===3)return {template:"trio",photos};
  if(portraits.length)return {template:"side",photos:order([portraits[0],...withR.filter(x=>x!==portraits[0])])};
  return {template:pick(["hero","side"]),photos};
 }
 if(portraits.length)return {template:pick(["mosaic","grid"]),photos:order([portraits[0],...withR.filter(x=>x!==portraits[0])])};
 return {template:pick(["grid","hero4","mosaic"]),photos};
}

// Story text broken into pages by paragraph, so a long story flows over several pages.
export function storyPages(story,limit=1150){
 // A paragraph longer than a page is broken between sentences (or, failing that, words).
 const fit=p=>{if(p.length<=limit)return [p];const out=[];let rest=p;while(rest.length>limit){const head=rest.slice(0,limit);let at=Math.max(head.lastIndexOf(". "),head.lastIndexOf("! "),head.lastIndexOf("? "),head.lastIndexOf("。"));at=at>limit*.4?at+1:head.lastIndexOf(" ");if(at<limit*.4)at=limit;out.push(rest.slice(0,at).trim());rest=rest.slice(at).trim()}if(rest)out.push(rest);return out};
 const paragraphs=String(story||"").split(/\n\s*\n|\n/).map(s=>s.trim()).filter(Boolean).flatMap(fit);
 const pages=[];let current=[],size=0;
 for(const p of paragraphs){
  if(current.length&&size+p.length>limit){pages.push(current);current=[];size=0}
  current.push(p);size+=p.length;
 }
 if(current.length)pages.push(current);
 return pages;
}

// Groups the trip's chapters into sections: by destination when the trip visits several
// places, otherwise by day for a longer multi-day trip, otherwise none (one flowing story).
export function sectionsOf(parts){
 const key=ch=>{const d=String(ch.mission?.destination||"").trim();return d&&!d.includes(",")?d:""};
 const destinations=[...new Set(parts.map(key).filter(Boolean))];
 const days=[...new Set(parts.map(ch=>Number(ch.mission?.day)).filter(Number.isFinite))];
 const by=destinations.length>1?"destination":days.length>2&&parts.length>=6?"day":null;
 if(!by)return [{key:"all",label:"",by:null,parts}];
 const out=[];
 for(const ch of parts){
  const k=by==="destination"?(key(ch)||out.at(-1)?.label||""):String(Number(ch.mission?.day)||out.at(-1)?.day||"");
  let s=out.at(-1);
  if(!s||s.k!==k){s={key:`${by}-${out.length}`,k,by,label:by==="destination"?k:"",day:by==="day"?Number(k)||null:null,parts:[]};out.push(s)}
  s.parts.push(ch);
 }
 for(const s of out){const d=s.parts.map(ch=>Number(ch.mission?.day)).filter(Number.isFinite);s.days=d.length?[Math.min(...d),Math.max(...d)]:null}
 return out;
}

export function planBook({chapters=[],seed="morivo",ratios={},story="",puzzle=false}){
 const rnd=randomSource(`${seed}:book:v2`);
 const parts=paginateAlbum(chapters);
 const pages=[{type:"cover",key:"cover"},{type:"endpaper",key:"endpaper-front"},{type:"title",key:"title"}];
 storyPages(story).forEach((paragraphs,i)=>pages.push({type:"story",key:`story-${i}`,paragraphs,first:i===0}));
 const withMemories=parts.filter(p=>p.photos.length||p.quotes.length);
 const contents=withMemories.length>=4?{type:"contents",key:"contents",entries:[]}:null;
 if(contents)pages.push(contents);
 const sections=sectionsOf(parts);
 const useSections=sections.length>1;
 let along=[];
 const flush=()=>{while(along.length)pages.push({type:"along",key:`along-${along[0].key}`,items:along.splice(0,4)})};
 sections.forEach((section,si)=>{
  if(useSections){
   flush();
   pages.push({type:"opener",key:`opener-${section.key}`,section,number:si+1,tinted:rnd()<.5});
   contents?.entries.push({label:section.label,section,page:pages.length-1});
  }
  for(const part of section.parts){
   const {photos,quotes}=part;
   if(!photos.length&&!quotes.length){along.push(part);continue}
   flush();
   const start=pages.length;
   if(!photos.length)pages.push({type:"words",key:`words-${part.key}`,chapter:part});
   else if(!quotes.length){const l=photoLayout(rnd,photos,ratios);pages.push({type:"photos",key:`photos-${part.key}`,chapter:part,titled:true,...l})}
   else if(photos.length<=2&&quotes.length===1&&quotes[0].text.length<=200&&rnd()<.65){const l=photoLayout(rnd,photos,ratios);pages.push({type:"photoWords",key:`pw-${part.key}`,chapter:part,...l,template:photos.length===2?"pair":"single"})}
   else{
    const l=photoLayout(rnd,photos,ratios);
    const words={type:"words",key:`words-${part.key}`,chapter:part},pics={type:"photos",key:`photos-${part.key}`,chapter:part,titled:false,...l};
    pages.push(...(rnd()<.5?[words,pics]:[pics,words]));
   }
   if(!useSections&&!part.continuation)contents?.entries.push({label:part.mission?.title||"",chapter:part,page:start});
  }
 });
 flush();
 if(puzzle)pages.push({type:"puzzle",key:"puzzle"});
 // The closing page sits on the left of the last spread, facing the back endpaper; a notes page
 // fills the gap when the page count needs one, as in any printed book.
 if(pages.length%2===0)pages.push({type:"notes",key:"notes"});
 pages.push({type:"colophon",key:"colophon"},{type:"endpaper",key:"endpaper-back"},{type:"back",key:"back"});
 return pages;
}

// How pages are shown together: the cover and back cover alone, every other page in facing pairs.
export function spreadsOf(pages){
 const out=[[0]];
 for(let i=1;i<pages.length-1;i+=2)out.push(i+1<pages.length-1?[i,i+1]:[i]);
 if(pages.length>1)out.push([pages.length-1]);
 return out;
}
