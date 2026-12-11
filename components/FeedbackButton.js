"use client";
// The report button: a small warning-triangle sign fixed to the bottom corner (left in Hebrew,
// right in left-to-right languages) of every
// screen. It opens a short form - a bug or an idea, what happened, optionally a screenshot - and
// sends it with the screen, app version and device (functions/feedback.js), so a problem can be
// found without a back-and-forth.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { tx, txf } from "../lib/i18n";
import { auth } from "../lib/firebase";
import { APP_VERSION, reportContext, shrinkImage, submitFeedbackRemote } from "../lib/feedback";

export function WarningTriangle({ size = 30 }) {
  return <svg width={size} height={size} viewBox="0 0 64 58" aria-hidden="true" focusable="false">
    <path d="M27.2 4.6a5.5 5.5 0 0 1 9.6 0l25.4 44.2A5.5 5.5 0 0 1 57.4 57H6.6a5.5 5.5 0 0 1-4.8-8.2z" fill="#fff"/>
    <path d="M28.9 9.2a3.5 3.5 0 0 1 6.2 0l22.2 38.6a3.5 3.5 0 0 1-3.1 5.2H9.8a3.5 3.5 0 0 1-3.1-5.2z" fill="#ff9f1a"/>
    <path d="M32 20c2 0 3.4 1.6 3.3 3.6l-.9 14.2a2.4 2.4 0 0 1-4.8 0l-.9-14.2C28.6 21.6 30 20 32 20z" fill="#1d2433"/>
    <circle cx="32" cy="45.5" r="3.3" fill="#1d2433"/>
  </svg>;
}

function FeedbackDialog({ lang, dir, context, onClose }) {
  const [kind, setKind] = useState("bug");
  const [text, setText] = useState("");
  const [image, setImage] = useState(null);
  const [wantsReply, setWantsReply] = useState(false);
  const [contact, setContact] = useState(() => (auth?.currentUser && !auth.currentUser.isAnonymous && auth.currentUser.email) || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const textRef = useRef(null);
  useEffect(() => {
    textRef.current?.focus();
    const onKey = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try { setImage(await shrinkImage(file)); } catch { setError(tx(lang, "לא הצלחנו לקרוא את התמונה.", "Could not read the picture.")); }
  }

  async function send() {
    if (busy) return;
    if (text.trim().length < 3) { setError(tx(lang, "כתבו בכמה מילים מה קרה.", "Describe in a few words what happened.")); textRef.current?.focus(); return; }
    setBusy(true); setError("");
    try {
      await submitFeedbackRemote({ kind, text: text.trim(), wantsReply, contact: contact.trim(), image, context });
      setSent(true);
    } catch (e) {
      setError(e?.code === "functions/resource-exhausted"
        ? tx(lang, "שלחתם היום הרבה דיווחים. נשמח לשמוע מכם שוב מחר.", "You sent many reports today. Please try again tomorrow.")
        : tx(lang, "השליחה נכשלה. בדקו את החיבור ונסו שוב.", "Sending failed. Check your connection and try again."));
    } finally { setBusy(false); }
  }

  return createPortal(<div className="consentOverlay feedbackOverlay" dir={dir} role="presentation" onClick={onClose}>
    <div className="consentCard feedbackCard" role="dialog" aria-modal="true" aria-labelledby="feedback-title" onClick={e => e.stopPropagation()}>
      <div className="feedbackHead"><WarningTriangle size={34}/><h3 id="feedback-title">{tx(lang, "דיווח על תקלה", "Report a problem")}</h3>
        <button type="button" className="feedbackClose" aria-label={tx(lang, "סגירה", "Close")} onClick={onClose}>×</button></div>
      {sent ? <>
        <p className="feedbackThanks">✓ {tx(lang, "תודה! הדיווח התקבל ונבדוק אותו.", "Thank you! We got your report and will look into it.")}</p>
        <div className="consentActions"><button type="button" className="primary" onClick={onClose}>{tx(lang, "סגירה", "Close")}</button></div>
      </> : <>
        <div className="feedbackKinds" role="radiogroup" aria-label={tx(lang, "סוג הדיווח", "Report type")}>
          {[["bug", tx(lang, "תקלה או באג", "A problem or bug")], ["idea", tx(lang, "הצעה לשיפור", "An idea")]].map(([k, label]) =>
            <button key={k} type="button" role="radio" aria-checked={kind === k} className={"chip " + (kind === k ? "selected" : "")} onClick={() => setKind(k)}>{label}</button>)}
        </div>
        <label className="feedbackLabel" htmlFor="feedback-text">{kind === "bug" ? tx(lang, "מה קרה? מה ניסיתם לעשות?", "What happened? What were you trying to do?") : tx(lang, "מה היה עוזר לכם?", "What would help you?")}</label>
        <textarea id="feedback-text" ref={textRef} maxLength={2000} rows={4} value={text} onChange={e => setText(e.target.value)} dir="auto"/>
        <div className="feedbackImage">
          {image ? <><img src={image} alt=""/><button type="button" onClick={() => setImage(null)}>{tx(lang, "הסרת התמונה", "Remove picture")}</button></>
            : <label className="feedbackAttach">📎 {tx(lang, "צירוף צילום מסך (לא חובה)", "Attach a screenshot (optional)")}<input type="file" accept="image/*" onChange={pick}/></label>}
        </div>
        <label className="feedbackReply"><input type="checkbox" checked={wantsReply} onChange={e => setWantsReply(e.target.checked)}/>{tx(lang, "אפשר לחזור אליי בנושא", "You may contact me about this")}</label>
        {wantsReply && <input className="feedbackContact" type="email" inputMode="email" maxLength={120} value={contact} placeholder={tx(lang, "כתובת מייל", "Email address")} onChange={e => setContact(e.target.value)}/>}
        <small className="feedbackMeta">{txf(lang, "יצורפו אוטומטית: המסך הנוכחי, גרסה {0} וסוג המכשיר.", "Added automatically: the current screen, version {0} and device type.", APP_VERSION)}</small>
        {error && <p className="guidanceError" role="alert">⚠ {error}</p>}
        <div className="consentActions">
          <button type="button" onClick={onClose}>{tx(lang, "ביטול", "Cancel")}</button>
          <button type="button" className="primary" disabled={busy} onClick={send}>{busy ? tx(lang, "שולחים...", "Sending...") : tx(lang, "שליחה", "Send")}</button>
        </div>
      </>}
    </div>
  </div>, document.body);
}

export default function FeedbackButton({ lang, dir, view, experienceId, aboveNav = false }) {
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState(null);
  const label = tx(lang, "דיווח על תקלה", "Report a problem");
  return <>
    <button type="button" className={"feedbackFab" + (aboveNav ? " aboveNav" : "") + (dir === "ltr" ? " ltrSide" : "")} aria-label={label} title={label}
      onClick={() => { setContext(reportContext({ view, experienceId, lang })); setOpen(true); }}>
      <WarningTriangle/>
    </button>
    {open && <FeedbackDialog lang={lang} dir={dir} context={context} onClose={() => setOpen(false)}/>}
  </>;
}
