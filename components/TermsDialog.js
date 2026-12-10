"use client";
// Accepting the terms of use and privacy policy: a required checkbox - the confirm button stays
// off until it is ticked - with links to both documents and the points that matter most about
// photos and AI. askTerms() resolves true only after the person ticked and confirmed; closing,
// Escape and "Cancel" resolve false. Recording the acceptance is lib/terms.js.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { tx } from "../lib/i18n";

export function TermsCheckbox({ lang, checked, onChange, id = "terms-accept" }) {
  return <div className="termsCheckWrap">
    <label className="termsCheck" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} required/>
      <span>{tx(lang, "קראתי ואני מאשר/ת את תנאי השימוש ואת מדיניות הפרטיות", "I have read and agree to the terms of use and the privacy policy")}</span>
    </label>
    <div className="termsLinks"><a href={`/terms?lang=${lang}`} target="_blank" rel="noopener">{tx(lang, "תנאי השימוש", "Terms of use")}</a> · <a href={`/privacy?lang=${lang}`} target="_blank" rel="noopener">{tx(lang, "מדיניות הפרטיות", "Privacy policy")}</a></div>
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
