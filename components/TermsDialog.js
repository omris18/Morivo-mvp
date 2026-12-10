"use client";
// Accepting the terms of use and privacy policy: a required checkbox - the confirm button stays
// off until it is ticked - and the checkbox itself stays off until both documents were opened
// here, read to the end and confirmed there (the reader closes by itself on that confirmation).
// askTerms() resolves true only after the person ticked and confirmed; closing, Escape and
// "Cancel" resolve false. Recording the acceptance is lib/terms.js.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { tx } from "../lib/i18n";
import { LegalDocBody } from "./LegalPage";
import termsVersion from "../functions/termsVersion";

// Which documents were read to the end on this device, for the current version.
const readKey = kind => `morivo_read_${kind}_${termsVersion.TERMS_VERSION}`;
export function hasRead(kind) { try { return localStorage.getItem(readKey(kind)) === "1"; } catch { return false; } }
function markRead(kind) { try { localStorage.setItem(readKey(kind), "1"); } catch {} }
export const readBoth = () => hasRead("terms") && hasRead("privacy");

// The document, full screen, with its confirm button at the very end: reaching it means scrolling
// through the whole text. Confirming closes the reader and marks the document read; closing with
// × or Escape does not.
function LegalReader({ kind, lang, onClose }) {
  const he = lang === "he";
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(false); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return createPortal(<div className="legalReaderOverlay" dir={he ? "rtl" : "ltr"} lang={he ? "he" : "en"} role="dialog" aria-modal="true" aria-label={kind === "terms" ? tx(lang, "תנאי השימוש", "Terms of use") : tx(lang, "מדיניות הפרטיות", "Privacy policy")}>
    <div className="legalReaderBar">
      <span>{tx(lang, "קראו עד הסוף ואשרו בתחתית העמוד", "Read to the end and confirm at the bottom")}</span>
      <button type="button" ref={closeRef} className="legalReaderClose" aria-label={tx(lang, "סגירה", "Close")} onClick={() => onClose(false)}>×</button>
    </div>
    <div className="legalReaderScroll">
      <article className="legalDoc">
        {!he && lang !== "en" && <p className="legalNote">This document is available in English and Hebrew.</p>}
        <LegalDocBody kind={kind} he={he}/>
        <div className="legalReaderConfirm">
          <button type="button" className="primary" onClick={() => onClose(true)}>{kind === "terms" ? tx(lang, "קראתי את תנאי השימוש · אישור", "I have read the terms of use · Confirm") : tx(lang, "קראתי את מדיניות הפרטיות · אישור", "I have read the privacy policy · Confirm")}</button>
        </div>
      </article>
    </div>
  </div>, document.body);
}

export function TermsCheckbox({ lang, checked, onChange, id = "terms-accept" }) {
  const [read, setRead] = useState(() => ({ terms: false, privacy: false }));
  const [reading, setReading] = useState(null);
  useEffect(() => { setRead({ terms: hasRead("terms"), privacy: hasRead("privacy") }); }, []);
  const both = read.terms && read.privacy;
  useEffect(() => { if (!both && checked) onChange(false); }, [both, checked, onChange]);
  const doc = (kind, label) => <button type="button" className={"termsDocBtn" + (read[kind] ? " read" : "")} onClick={() => setReading(kind)} data-doc={kind}>
    <span aria-hidden="true">{read[kind] ? "✓" : "📄"}</span>{label}<small>{read[kind] ? tx(lang, "נקרא ואושר", "Read and confirmed") : tx(lang, "לקריאה", "Read")}</small>
  </button>;
  return <div className="termsCheckWrap">
    <div className="termsDocs">
      {doc("terms", tx(lang, "תנאי השימוש", "Terms of use"))}
      {doc("privacy", tx(lang, "מדיניות הפרטיות", "Privacy policy"))}
    </div>
    {!both && <p className="termsReadHint">{tx(lang, "כדי לאשר, פתחו את שני המסמכים, קראו אותם עד הסוף ולחצו \"אישור\" בתחתית כל אחד.", "To accept, open both documents, read each to the end and tap \"Confirm\" at its bottom.")}</p>}
    <label className={"termsCheck" + (both ? "" : " locked")} htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} disabled={!both} onChange={e => onChange(e.target.checked)} required/>
      <span>{tx(lang, "קראתי ואני מאשר/ת את תנאי השימוש ואת מדיניות הפרטיות", "I have read and agree to the terms of use and the privacy policy")}</span>
    </label>
    {reading && <LegalReader kind={reading} lang={lang} onClose={ok => { if (ok) { markRead(reading); setRead(r => ({ ...r, [reading]: true })); } setReading(null); }}/>}
  </div>;
}

export function TermsPoints({ lang }) {
  return <ul className="termsPoints">
    <li>{tx(lang, "תמונות, סרטונים ומילים שמעלים לחוויה נשמרים, מוצגים למארגן ולמשתתפי החוויה ומשמשים לבניית ספר הזיכרונות.", "Photos, videos and words added to an experience are stored, shown to its organizer and participants, and used to build the memory book.")}</li>
    <li>{tx(lang, "חלק מהתכונות נעזרות בשירותי בינה מלאכותית של ספקים חיצוניים, כמפורט במדיניות הפרטיות.", "Some features use AI services from outside providers, as described in the privacy policy.")}</li>
    <li>{tx(lang, "מעלים רק תוכן שמותר לכם לשתף. אנשים אחרים, ובמיוחד ילדים, רק בהסכמתם או בהסכמת ההורים.", "Only add content you are allowed to share - other people, especially children, only with their or their parents' consent.")}</li>
  </ul>;
}

function Dialog({ lang, dir, onDone }) {
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onDone(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);
  return <div className="consentOverlay" dir={dir} role="presentation">
    <div className="consentCard termsDialog" role="dialog" aria-modal="true" aria-labelledby="terms-title">
      <h3 id="terms-title">{tx(lang, "לפני שממשיכים", "Before you continue")}</h3>
      <p>{tx(lang, "כדי להשתמש ב-Morivo יש לקרוא ולאשר את תנאי השימוש ואת מדיניות הפרטיות. בקצרה:", "To use Morivo, please read and accept the terms of use and the privacy policy. In short:")}</p>
      <TermsPoints lang={lang}/>
      <TermsCheckbox lang={lang} checked={checked} onChange={setChecked} id="terms-dialog-accept"/>
      <div className="consentActions">
        <button type="button" onClick={() => onDone(false)}>{tx(lang, "ביטול", "Cancel")}</button>
        <button type="button" className="primary" disabled={!checked} onClick={() => onDone(true)}>{tx(lang, "אישור והמשך", "Accept and continue")}</button>
      </div>
    </div>
  </div>;
}

let open = null;
export function askTerms({ lang = "he", dir = "rtl" } = {}) {
  if (typeof document === "undefined") return Promise.resolve(false);
  if (open) return open;
  open = new Promise(resolve => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = answer => { root.unmount(); host.remove(); open = null; resolve(answer); };
    root.render(<Dialog lang={lang} dir={dir} onDone={done}/>);
  });
  return open;
}
