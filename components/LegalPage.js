"use client";
import {useEffect,useState} from "react";
import {PRIVACY,TERMS,DELETION,ACCESSIBILITY,LEGAL_UPDATED} from "../lib/legalText";
import AccessibilityMenu from "./AccessibilityMenu";

const DOCS={privacy:PRIVACY,terms:TERMS,"account-deletion":DELETION,accessibility:ACCESSIBILITY};

// The contact address is configured per deployment (Vercel env var), not hard-coded here.
const CONTACT=process.env.NEXT_PUBLIC_CONTACT_EMAIL||"";

function pickLang(){
 try{
  const q=new URLSearchParams(window.location.search).get("lang");
  const lang=q||window.localStorage?.getItem("morivo_lang")||navigator.language||"en";
  return String(lang).toLowerCase().startsWith("he")?"he":String(lang).slice(0,2).toLowerCase();
 }catch{return "en"}
}

// The document itself - also shown inside the app, in the terms reader (components/TermsDialog.js).
export function LegalDocBody({kind,he}){
 const doc=(DOCS[kind]||PRIVACY)[he?"he":"en"];
 const updated=doc.updated||LEGAL_UPDATED;const date=(()=>{const [y,m,d]=updated.split("-").map(Number);try{return new Date(y,m-1,d).toLocaleDateString(he?"he-IL":"en-GB",{day:"numeric",month:"long",year:"numeric"})}catch{return updated}})();
 return <>
   <h1>{doc.title}</h1>
   <p className="legalUpdated">{he?"עודכן לאחרונה: ":"Last updated: "}{date}</p>
   <p className="legalIntro">{doc.intro}</p>
   {doc.sections.map(([heading,body],i)=><section key={i}>
    <h2>{heading}</h2>
    {body.map((part,k)=>Array.isArray(part)?<ul key={k}>{part.map((li,j)=><li key={j}>{li}</li>)}</ul>:<p key={k}>{part}</p>)}
   </section>)}
   <section className="legalContact">
    <p>{CONTACT?<>{doc.contact} <a href={`mailto:${CONTACT}`} dir="ltr">{CONTACT}</a></>:doc.contactFallback}</p>
   </section>
 </>;
}

export default function LegalPage({kind}){
 const [lang,setLang]=useState(null);
 useEffect(()=>{setLang(pickLang())},[]);
 if(!lang)return <main className="legalPage"/>;
 const he=lang==="he";
 const others=Object.keys(DOCS).filter(k=>k!==kind);
 const switchTo=l=>{setLang(l);try{const u=new URL(window.location.href);u.searchParams.set("lang",l);window.history.replaceState(null,"",u)}catch{}};
 // The accessibility menu is on these pages too - the accessibility statement promises it on every screen.
 return <><main className="legalPage" dir={he?"rtl":"ltr"} lang={he?"he":"en"}>
  <article className="legalDoc">
   <header>
    <a className="legalBrand" href="/"><img src="/morivo-icon.svg" alt="" width="28" height="28"/>Morivo</a>
    <div className="legalLangs" role="group" aria-label="Language">
     <button type="button" aria-pressed={he} onClick={()=>switchTo("he")}>עברית</button>
     <button type="button" aria-pressed={!he} onClick={()=>switchTo("en")}>English</button>
    </div>
   </header>
   {!he&&lang!=="en"&&<p className="legalNote">This page is available in English and Hebrew.</p>}
   <LegalDocBody kind={kind} he={he}/>
   <footer>{others.map(k=><a key={k} href={`/${k}`}>{DOCS[k][he?"he":"en"].title}</a>)}<a href="/">{he?"חזרה ל-Morivo":"Back to Morivo"}</a></footer>
  </article>
 </main><AccessibilityMenu lang={lang} dir={he?"rtl":"ltr"}/></>;
}
